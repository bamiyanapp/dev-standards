"use strict";

// 利用者に返すエラー文言（error: / message: の文字列リテラル）に、
// 日本語を含まない英語のままの文言が残っていないかを検査する
// （issue #1724、docs/error-message-catalog-pattern.md）。
// 文言は日本語で書き、何が失敗したかと次にすることを添えるのが標準である。
//
// 誤検知を避けるため、次のものは対象外にする。
// - 技術的なコード（1語・snake_case・ALL_CAPS等、空白を含まないもの）
// - URL
// - テスト（*.test.*・*.spec.*）と、e2e・node_modules・dist等のディレクトリ
// 意図して英語のままにする行は、該当の行、または直前の行に
// `dev-standards-allow-english-error`（理由を添える）と書く。
//
// 使い方: node check-english-error-messages.js <warn|fail> <パス>...

const fs = require("node:fs");
const path = require("node:path");

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".next", "out", ".dev-standards-actions", "dev-standards", "e2e", "test-results", "playwright-report"]);
const EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
const ALLOW = "dev-standards-allow-english-error";
// error: "..." / message: '...' / "error": `...` の文字列リテラル
const MESSAGE_LITERAL = /["']?(?:error|message)["']?\s*:\s*(["'`])((?:(?!\1).)*)\1/g;
const JAPANESE = /[぀-ヿ㐀-鿿]/;

function isTarget(file) {
  if (!EXTENSIONS.has(path.extname(file))) return false;
  return !/\.(?:test|spec)\.[^.]+$/.test(path.basename(file));
}

function* walk(target) {
  if (!fs.existsSync(target)) return;
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) {
    // 壊れたsymlink（submodule未取得）や、ディレクトリへのsymlinkは読まない
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return;
  }
  if (stat.isFile() || stat.isSymbolicLink()) {
    if (isTarget(target)) yield target;
    return;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(path.join(target, entry.name));
    } else if (isTarget(entry.name)) {
      const file = path.join(target, entry.name);
      if (fs.existsSync(file) && fs.statSync(file).isFile()) yield file;
    }
  }
}

// 英語のままの文言かどうか。空白を含む英文で、日本語を含まないものだけを返す
function isEnglishMessage(text) {
  const trimmed = text.trim();
  if (!/[A-Za-z]/.test(trimmed)) return false;
  if (JAPANESE.test(trimmed)) return false;
  if (!/\s/.test(trimmed)) return false; // コード・識別子は対象外
  if (/^https?:\/\//.test(trimmed)) return false;
  if (trimmed.includes("${")) return false; // 実行時に組み立てる文言は静的に判定しない
  return true;
}

// 1ファイルの本文から、英語のままの文言がある行（1始まり）と文言を返す
function findEnglishErrorLines(text) {
  const lines = text.split("\n");
  const found = [];
  lines.forEach((line, i) => {
    if (line.includes(ALLOW) || (i > 0 && lines[i - 1].includes(ALLOW))) return;
    for (const match of line.matchAll(MESSAGE_LITERAL)) {
      if (isEnglishMessage(match[2])) {
        found.push({ line: i + 1, message: match[2] });
      }
    }
  });
  return found;
}

function check(targets) {
  const violations = [];
  let scanned = 0;
  for (const target of targets) {
    for (const file of walk(target)) {
      scanned++;
      for (const found of findEnglishErrorLines(fs.readFileSync(file, "utf8"))) {
        violations.push({ file, ...found });
      }
    }
  }
  return { violations, scanned };
}

function main() {
  const [mode, ...targets] = process.argv.slice(2);
  if (!["warn", "fail"].includes(mode) || targets.length === 0) {
    console.error("使い方: check-english-error-messages.js <warn|fail> <パス>...");
    process.exit(2);
  }
  const { violations, scanned } = check(targets);
  console.log(`検査したファイル: ${scanned}件`);
  if (violations.length === 0) {
    console.log("英語のままのエラー文言は、見つかりませんでした。");
    return;
  }
  for (const v of violations) {
    const message = `エラー文言が英語のままです: "${v.message}"。日本語に直してください（docs/error-message-catalog-pattern.md）`;
    console.log(`- ${v.file}:${v.line}: ${message}`);
    if (mode === "warn") console.log(`::warning file=${v.file},line=${v.line}::${message}`);
  }
  if (mode === "fail") process.exit(1);
  console.log("警告のみ（失敗にはしません）。誤検知が無いことを確かめてから、modeをfailへ切り替えてください。");
}

if (require.main === module) main();

module.exports = { check, findEnglishErrorLines, isEnglishMessage, isTarget };
