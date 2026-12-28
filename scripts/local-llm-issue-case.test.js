"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { buildCase, convertIssues, exitCode, filesContaining, parseRequest } = require("./local-llm-issue-case.js");

const REQUEST = [
  "## 内容",
  "",
  "### ローカルLLMへの依頼",
  "- 対象ファイル: `docs/example.md`",
  "- 確認コマンド: `npm run lint:text`",
  "- 完了の目印: `新しい決まり`",
  "- 種別: small-fix",
  "",
  "### 次の見出し",
  "- 対象ファイル: `docs/ignored.md`",
].join("\n");

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-issue-case-"));
  const run = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe", encoding: "utf8" });
  run("init", "-q");
  run("config", "user.email", "test@example.com");
  run("config", "user.name", "test");
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "docs/example.md"), "# 例\n\n短い文である。\n");
  fs.writeFileSync(path.join(dir, "docs/other.md"), "別の文書である。\n既にある決まり。\n-- option の説明。\n");
  run("add", ".");
  run("commit", "-q", "-m", "init");
  return { dir, baseRef: run("rev-parse", "HEAD").trim() };
}

function issue(overrides = {}) {
  return { number: 9001, title: "文言を直す", state: "open", labels: [{ name: "local-llm-ok" }, { name: "documentation" }], body: REQUEST, ...overrides };
}

test("parseRequest: 「ローカルLLMへの依頼」欄の4項目を読み、次の見出しで止める", () => {
  assert.deepEqual(parseRequest(REQUEST), {
    files: ["docs/example.md"],
    testCommand: "npm run lint:text",
    marks: ["新しい決まり"],
    kind: "small-fix",
  });
  const many = REQUEST.replace("`docs/example.md`", "`docs/a.md`、`docs/b.md`").replace("`新しい決まり`", "`甲`、`乙`、`丙`");
  const parsed = parseRequest(many);
  assert.deepEqual(parsed.files, ["docs/a.md", "docs/b.md"]);
  assert.deepEqual(parsed.marks, ["甲", "乙", "丙"]);
  // バッククォートが無い値は、全体を1つの値にする
  assert.deepEqual(parseRequest(REQUEST.replace("`docs/example.md`", "docs/example.md")).files, ["docs/example.md"]);
});

test("parseRequest: 欄が無い・個数が違う・許可外のコマンド・安全でないパスは、理由を返す", () => {
  assert.match(parseRequest("本文だけ").reasons[0], /欄が無い/);
  assert.match(parseRequest(REQUEST.replace("`docs/example.md`", "`a.md`、`b.md`、`c.md`")).reasons[0], /1〜2個/);
  assert.match(parseRequest(REQUEST.replace("npm run lint:text", "npm run lint:js")).reasons[0], /許可した形ではない/);
  assert.match(parseRequest(REQUEST.replace("`docs/example.md`", "`../secret.md`")).reasons[0], /安全ではない/);
  assert.match(parseRequest(REQUEST.replace("- 完了の目印: `新しい決まり`\n", "")).reasons[0], /完了の目印は1〜3個/);
  assert.match(parseRequest(REQUEST.replace("`新しい決まり`", "`甲`、`乙`、`丙`、`丁`")).reasons[0], /完了の目印は1〜3個/);
  assert.match(parseRequest(REQUEST.replace("- 種別: small-fix\n", "")).reasons[0], /種別が無い/);
});

test("filesContaining: 基準のコミット全体から探す。無ければ空で、ハイフンで始まる文字列も扱える", () => {
  const { dir, baseRef } = makeRepo();
  assert.deepEqual(filesContaining(dir, baseRef, "既にある決まり"), [`${baseRef}:docs/other.md`]);
  assert.deepEqual(filesContaining(dir, baseRef, "どこにも無い文字列"), []);
  assert.deepEqual(filesContaining(dir, baseRef, "-- option"), [`${baseRef}:docs/other.md`]);
});

test("buildCase: 条件を満たすイシューは、基準のコミットつきのケースになる", () => {
  const { dir, baseRef } = makeRepo();
  const built = buildCase(issue(), dir, baseRef);
  assert.equal(built.ok, true);
  assert.equal(built.task.id, "issue-9001");
  assert.equal(built.task.baseRef, baseRef);
  assert.deepEqual(built.task.files, [{ path: "docs/example.md" }]);
  assert.deepEqual(built.task.marks, ["新しい決まり"]);
  assert.equal(built.task.testCommand, "npm run lint:text");
  // ラベル local-llm-ok は、ケースのラベルに入れない（対象判定が見るのは、risk と needs-human）
  assert.deepEqual(built.task.labels, ["documentation"]);
});

test("buildCase: 解決済み（完了の目印が、基準のコミットのどこかに、すでにある）は、ケースにしない", () => {
  const { dir, baseRef } = makeRepo();
  // 対象ファイルとは別のファイルにある（#2204 と同じ形）
  const elsewhere = buildCase(issue({ body: REQUEST.replace("新しい決まり", "既にある決まり") }), dir, baseRef);
  assert.equal(elsewhere.ok, false);
  assert.match(elsewhere.reasons[0], /^解決済み: 完了の目印「既にある決まり」.*docs\/other\.md/);
  // 対象ファイル自身にある
  const inTarget = buildCase(issue({ body: REQUEST.replace("新しい決まり", "短い文である") }), dir, baseRef);
  assert.match(inTarget.reasons[0], /解決済み.*docs\/example\.md/);
});

test("buildCase: 閉じている・ラベルが無い・対象ファイルが基準に無い・risk: high は、ケースにしない", () => {
  const { dir, baseRef } = makeRepo();
  assert.match(buildCase(issue({ state: "closed" }), dir, baseRef).reasons[0], /閉じている/);
  assert.match(buildCase(issue({ labels: [{ name: "documentation" }] }), dir, baseRef).reasons[0], /ラベル local-llm-ok/);
  assert.match(buildCase(issue({ body: REQUEST.replace("docs/example.md", "docs/missing.md") }), dir, baseRef).reasons[0], /基準のコミットに無い: docs\/missing\.md/);
  const risky = buildCase(issue({ labels: [{ name: "local-llm-ok" }, { name: "risk: high" }] }), dir, baseRef);
  assert.equal(risky.ok, false);
  assert.match(risky.reasons[0], /risk: high/);
});

test("convertIssues: 変換できたケースと、除いた理由を、分けて返す", () => {
  const { dir, baseRef } = makeRepo();
  const result = convertIssues([issue(), issue({ number: 9002, state: "closed" })], dir, baseRef);
  assert.deepEqual(result.cases.map((task) => task.id), ["issue-9001"]);
  assert.deepEqual(result.rejected, [{ issue: 9002, reasons: ["イシューが閉じている"] }]);
});

test("コマンドライン: 番号が無い・読めない引数・21件以上は、使い方を出して失敗にする", () => {
  const script = path.join(__dirname, "local-llm-issue-case.js");
  for (const args of [[], ["abc"], Array.from({ length: 21 }, (_, i) => String(i + 1))]) {
    const result = spawnSync("node", [script, ...args], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /使い方|読めない引数/);
  }
});

test("exitCode: --strict は、1件でも変換できなければ失敗にする。変換できたものが無ければ、常に失敗にする", () => {
  const some = { cases: [{ id: "a" }], rejected: [{ issue: 2, reasons: ["理由"] }] };
  assert.equal(exitCode(some, false), 0);
  assert.equal(exitCode(some, true), 2);
  assert.equal(exitCode({ cases: [{ id: "a" }], rejected: [] }, true), 0);
  assert.equal(exitCode({ cases: [], rejected: [{ issue: 2, reasons: ["理由"] }] }, false), 2);
});
