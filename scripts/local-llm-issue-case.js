#!/usr/bin/env node
"use strict";

// ラベル local-llm-ok を付けたイシューを、シャドーモードのケースへ変える（#2481 段階2）。
// 付ける条件と本文の書き方は docs/ai-ops/cost-model/local-llm-issues.md にある。
//   node scripts/local-llm-issue-case.js [--strict] [--repo OWNER/REPO] [--out FILE] <イシュー番号>...
// --strict: 1件でも変換できなければ、失敗にする（workflowは、指定したイシュー全部を動かすため）
// 変換できないイシューは、理由を出して、ケースにしない。
// 本物のイシュー2件（#2204・#2073）が、試した時点で解決済みだったため、
// 完了の目印が基準のコミットにすでにあるイシューは、ここで除く。

const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { git, isSafeRelativePath, materializeCase } = require("./local-llm-cases.js");
const { classifyTask } = require("./local-llm-shadow.js");
const { parseTestCommand } = require("./local-llm-run.js");

const LABEL = "local-llm-ok";
const SECTION = /^#{1,6}\s*ローカルLLMへの依頼\s*$/;
const KEYS = ["対象ファイル", "確認コマンド", "完了の目印", "種別"];
const ITEM = /^([^:：]{1,10})[:：](.*)$/;
const MAX_MARKS = 3;
const MAX_MARK_LENGTH = 200;

// 「`a`、`b`」の形から、値を取り出す。バッククォートが無ければ、全体を1つの値にする
function values(text) {
  const quoted = [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1].trim());
  if (quoted.length > 0) return quoted;
  return text.trim() === "" ? [] : [text.trim()];
}

// 「- 対象ファイル: 値」の1行を読む。項目名が違えば null
function readItem(line) {
  const match = ITEM.exec(line.trim().replace(/^[-*]\s+/, ""));
  const key = match && match[1].trim();
  return key && KEYS.includes(key) ? { key, items: values(match[2]) } : null;
}

// 「### ローカルLLMへの依頼」の欄から、4項目を読む。欄が無ければ null
function readSection(body) {
  const lines = String(body ?? "").split("\n");
  const start = lines.findIndex((line) => SECTION.test(line.trim()));
  if (start < 0) return null;
  const found = {};
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/.test(line)) break;
    const item = readItem(line);
    if (item) found[item.key] = item.items;
  }
  return found;
}

function requestReasons({ files, marks, testCommand, kind }) {
  const reasons = [];
  if (files.length < 1 || files.length > 2) reasons.push(`対象ファイルは1〜2個にする（${files.length}個）`);
  for (const file of files) if (!isSafeRelativePath(file)) reasons.push(`対象ファイルのパスが安全ではない: ${file}`);
  if (!parseTestCommand(testCommand)) reasons.push(`確認コマンドが、許可した形ではない: ${testCommand || "（なし）"}`);
  if (marks.length < 1 || marks.length > MAX_MARKS) reasons.push(`完了の目印は1〜${MAX_MARKS}個にする（${marks.length}個）`);
  if (marks.some((mark) => mark.length > MAX_MARK_LENGTH || mark.includes("\n"))) {
    reasons.push(`完了の目印は、1行で${MAX_MARK_LENGTH}文字までにする`);
  }
  if (kind === "") reasons.push("種別が無い");
  return reasons;
}

// イシュー本文の「ローカルLLMへの依頼」欄を読む。読めなければ、理由を返す
function parseRequest(body) {
  const found = readSection(body);
  if (!found) return { reasons: ["本文に「### ローカルLLMへの依頼」の欄が無い"] };
  const request = {
    files: found["対象ファイル"] ?? [],
    testCommand: (found["確認コマンド"] ?? [])[0] ?? "",
    marks: found["完了の目印"] ?? [],
    kind: (found["種別"] ?? [])[0] ?? "",
  };
  const reasons = requestReasons(request);
  return reasons.length > 0 ? { reasons } : request;
}

// 基準のコミットのリポジトリ全体で、文字列を含むファイルを探す。無ければ空
function filesContaining(workdir, ref, text) {
  try {
    return git(workdir, ["grep", "-F", "-l", "-e", text, ref, "--"]).split("\n").filter(Boolean);
  } catch (error) {
    if (error.status === 1) return [];
    throw error;
  }
}

function fileExists(workdir, ref, file) {
  try {
    git(workdir, ["cat-file", "-e", `${ref}:${file}`]);
    return true;
  } catch {
    return false;
  }
}

function issueReasons(issue) {
  const labels = (issue.labels ?? []).map((label) => label.name ?? label);
  const reasons = [];
  if (issue.state !== "open") reasons.push("イシューが閉じている");
  if (!labels.includes(LABEL)) reasons.push(`ラベル ${LABEL} が付いていない`);
  return { labels, reasons };
}

// イシュー1件を、ケースへ変える。{ ok: true, task } か { ok: false, reasons }
function buildCase(issue, workdir, baseRef) {
  const { labels, reasons } = issueReasons(issue);
  const request = parseRequest(issue.body);
  if (request.reasons) reasons.push(...request.reasons);
  if (reasons.length > 0) return { ok: false, reasons };
  for (const file of request.files) {
    if (!fileExists(workdir, baseRef, file)) reasons.push(`対象ファイルが、基準のコミットに無い: ${file}`);
  }
  for (const mark of request.marks) {
    const hits = filesContaining(workdir, baseRef, mark);
    const where = hits.length > 0 ? hits[0].slice(baseRef.length + 1) : "";
    if (hits.length > 0) reasons.push(`解決済み: 完了の目印「${mark}」が、基準のコミットに、すでにある（${where}）`);
  }
  if (reasons.length > 0) return { ok: false, reasons };
  const task = {
    id: `issue-${issue.number}`,
    kind: request.kind,
    title: issue.title,
    body: issue.body,
    labels: labels.filter((name) => name !== LABEL),
    files: request.files.map((path) => ({ path })),
    tests: [],
    testCommand: request.testCommand,
    baseRef,
    marks: request.marks,
    reference: { source: `イシュー #${issue.number}（ラベル ${LABEL}。成功は検査と完了の目印の両方。内容は人が読んで判断する）` },
  };
  const verdict = classifyTask(materializeCase(task, workdir), { shadow: true });
  return verdict.eligible ? { ok: true, task } : { ok: false, reasons: verdict.reasons };
}

function convertIssues(issues, workdir, baseRef) {
  const cases = [];
  const rejected = [];
  for (const issue of issues) {
    const built = buildCase(issue, workdir, baseRef);
    if (built.ok) cases.push(built.task);
    else rejected.push({ issue: issue.number, reasons: built.reasons });
  }
  return { cases, rejected };
}

function fetchIssue(repo, number) {
  const out = execFileSync("gh", ["api", `repos/${repo}/issues/${number}`], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return JSON.parse(out);
}

function parseArgs(argv) {
  const args = { repo: process.env.GITHUB_REPOSITORY || "bamiyanapp/dev-standards", out: null, strict: false, numbers: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--repo") args.repo = argv[++i];
    else if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--strict") args.strict = true;
    else if (/^\d+$/.test(argv[i])) args.numbers.push(Number(argv[i]));
    else return { error: `読めない引数: ${argv[i]}` };
  }
  return args;
}

// 0: 全部変換できた（--strict でなければ、1件でも変換できれば）。2: 変換できないものがある
function exitCode(result, strict) {
  if (result.cases.length === 0) return 2;
  return strict && result.rejected.length > 0 ? 2 : 0;
}

function main(argv) {
  const args = parseArgs(argv);
  if (args.error || args.numbers.length === 0 || args.numbers.length > 20) {
    console.error(args.error ?? "使い方: node scripts/local-llm-issue-case.js [--strict] [--repo OWNER/REPO] [--out FILE] <イシュー番号>...（1〜20件）");
    return 1;
  }
  const baseRef = git(process.cwd(), ["rev-parse", "HEAD"]).trim();
  const result = convertIssues(args.numbers.map((n) => fetchIssue(args.repo, n)), process.cwd(), baseRef);
  if (args.out) fs.writeFileSync(args.out, `${JSON.stringify(result.cases, null, 2)}\n`);
  console.log(JSON.stringify({ baseRef, cases: result.cases.map((task) => task.id), rejected: result.rejected }, null, 2));
  return exitCode(result, args.strict);
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { buildCase, convertIssues, exitCode, filesContaining, parseRequest, readSection };
