"use strict";

// DynamoDBのキー接頭辞（`XXX#`）のうち、保持期間の一覧（docs/retention.json）に無いものを検知する
// （issue #1958）。機能を足したときの、一覧への追記漏れ・期限の決め忘れを防ぐ。
// 一覧の書き方と、検査の限界は、docs/backend/api-data/dynamodb-key-retention-check.md を参照する。
//
// - 一覧が無い参照側は、対象外（終了コード0）
// - 一覧に無い接頭辞・一覧の不備は、失敗（終了コード1）
// - 一覧にあって、コードに無い接頭辞は、警告だけ（過去のデータが残っていることがあるため）
//
// 使い方: node check-key-retention.js   （参照側のリポジトリのルートで実行）

const fs = require("node:fs");
const { listSources, readSource } = require("./check-iam-actions.js");

const CONFIG_FILE = "docs/retention.json";
const DEFAULT_SOURCE_DIRS = ["backend/src"];
const PREFIX = "[A-Z][A-Z0-9_-]*#";
const PREFIX_ONLY = new RegExp(`^${PREFIX}$`);
// 行全体がコメントの行。`/* 注 */ code`のように、後ろにコードが続く行は含めない
const COMMENT_LINE = /^\s*(?:\/\/|\*|\/\*(?!.*\*\/\s*\S))/;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isText = (v) => typeof v === "string" && v.trim() !== "";

// 引用符の直後にある接頭辞を集める。戻り値: [{ prefix, line }]
function findPrefixes(source) {
  const found = [];
  source.split("\n").forEach((text, index) => {
    if (COMMENT_LINE.test(text)) return;
    for (const m of text.matchAll(new RegExp(`["'\`](${PREFIX})`, "g"))) found.push({ prefix: m[1], line: index + 1 });
  });
  return found;
}

function validateEntry(prefix, entry) {
  if (!PREFIX_ONLY.test(prefix)) return `${prefix}: 接頭辞は、英大文字で始め、#で終える（例: XXX#）`;
  if (!isObject(entry) || typeof entry.personal !== "boolean") return `${prefix}: personalに、個人に結びつくか（true・false）を書く`;
  const hasTtl = entry.ttlSeconds !== undefined;
  if (hasTtl === (entry.noTtlReason !== undefined)) return `${prefix}: ttlSeconds（期限の秒数）と、noTtlReason（期限なしの理由）の、どちらか1つを書く`;
  if (hasTtl && !(Number.isInteger(entry.ttlSeconds) && entry.ttlSeconds > 0)) return `${prefix}: ttlSecondsは、1以上の整数にする`;
  if (!hasTtl && !isText(entry.noTtlReason)) return `${prefix}: noTtlReasonに、理由（空でない文字列）を書く`;
  return null;
}

// 戻り値: 不備の説明の配列（空なら問題なし）
function validateConfig(config) {
  if (!isObject(config) || !isObject(config.prefixes)) return ["prefixes（接頭辞をキーにしたオブジェクト）が必要"];
  const problems = Object.entries(config.prefixes).map(([prefix, entry]) => validateEntry(prefix, entry));
  const { sourceDirs, ignore } = config;
  if (sourceDirs !== undefined && !(Array.isArray(sourceDirs) && sourceDirs.length > 0 && sourceDirs.every(isText))) {
    problems.push("sourceDirsは、ディレクトリの配列（1件以上）にする");
  }
  if (ignore !== undefined && !(isObject(ignore) && Object.values(ignore).every(isText))) {
    problems.push("ignoreは、除外する文字列をキー、理由（空でない文字列）を値にする");
  }
  return problems.filter(Boolean);
}

// found: [{ prefix, file, line }]。unlistedは、接頭辞ごとに最初の1か所だけを返す
function compare(config, found) {
  const first = new Map();
  for (const f of found) if (!first.has(f.prefix)) first.set(f.prefix, f);
  const known = new Set([...Object.keys(config.prefixes), ...Object.keys(config.ignore || {})]);
  return {
    unlisted: [...first.values()].filter((f) => !known.has(f.prefix)),
    unused: Object.keys(config.prefixes).filter((prefix) => !first.has(prefix)),
  };
}

function failConfig(problems) {
  for (const p of problems) console.log(`::error file=${CONFIG_FILE}::${p}`);
  process.exitCode = 1;
}

function main() {
  if (!fs.existsSync(CONFIG_FILE)) {
    console.log(`${CONFIG_FILE}が無いため、対象外です。`);
    return;
  }
  let config;
  try {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch (error) {
    failConfig([`JSONとして読めません（${error.message}）`]);
    return;
  }
  const problems = validateConfig(config);
  if (problems.length > 0) {
    failConfig(problems);
    return;
  }
  const sources = (config.sourceDirs || DEFAULT_SOURCE_DIRS).map((dir) => ({ dir, files: listSources(dir) }));
  // パスの書き間違いで、何も検査せずに成功するのを防ぐ
  const empty = sources.filter(({ files }) => files.length === 0);
  if (empty.length > 0) {
    failConfig(empty.map(({ dir }) => `${dir}に、検査するソースがありません。sourceDirsを確認してください`));
    return;
  }
  const found = [];
  for (const file of sources.flatMap(({ files }) => files)) {
    const source = readSource(file);
    if (source !== null) found.push(...findPrefixes(source).map((f) => ({ ...f, file })));
  }
  const { unlisted, unused } = compare(config, found);
  console.log(`コードにある接頭辞: ${new Set(found.map((f) => f.prefix)).size}種類、一覧の接頭辞: ${Object.keys(config.prefixes).length}種類`);
  for (const prefix of unused) console.log(`::warning file=${CONFIG_FILE}::${prefix}は、コードに見つかりません。データも残っていなければ、一覧から消してください`);
  if (unlisted.length === 0) {
    console.log("一覧に無い接頭辞は、見つかりませんでした。");
    return;
  }
  for (const { prefix, file, line } of unlisted) {
    console.log(`::error file=${file},line=${line}::${prefix}が、${CONFIG_FILE}にありません。個人に結びつくかと、期限（または期限なしの理由）を書いてください。項目の種別でないもの（GSIのキー等）は、ignoreに理由を書いてください`);
  }
  process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { findPrefixes, validateConfig, compare };
