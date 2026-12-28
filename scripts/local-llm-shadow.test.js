"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
  buildPrompt,
  classifyTask,
  isForbiddenPath,
  summarizeResults,
  validatePatch,
} = require("./local-llm-shadow.js");

const task = {
  kind: "textlint-fix",
  title: "文を短くする",
  body: "1文が長すぎる。",
  labels: ["documentation"],
  files: [{ path: "docs/example.md", content: "長い文。\n" }],
  tests: [{ path: "scripts/example.test.js", content: "// test\n" }],
};

test("定型タスクは対象になる", () => {
  const verdict = classifyTask(task);
  assert.equal(verdict.eligible, true);
  assert.deepEqual(verdict.reasons, []);
});

test("対象外の種別・ラベル・ファイル数は対象にしない", () => {
  assert.equal(classifyTask({ ...task, kind: "design" }).eligible, false);
  assert.equal(classifyTask({ ...task, labels: ["risk: high"] }).eligible, false);
  assert.equal(classifyTask({ ...task, labels: ["needs-human"] }).eligible, false);
  const many = { ...task, files: [task.files[0], task.files[0], task.files[0]] };
  assert.equal(classifyTask(many).eligible, false);
});

test("変更禁止パスを判定する", () => {
  assert.equal(isForbiddenPath(".github/workflows/ci.yml"), true);
  assert.equal(isForbiddenPath("src/auth/session.js"), true);
  assert.equal(isForbiddenPath("infra/main.tf"), true);
  assert.equal(isForbiddenPath(".env"), true);
  assert.equal(isForbiddenPath("../outside.md"), true);
  assert.equal(isForbiddenPath("docs/example.md"), false);
  assert.equal(isForbiddenPath("scripts/claude-usage.js"), false);
});

test("文脈が上限を超えたら対象にしない", () => {
  const big = { ...task, files: [{ path: "docs/example.md", content: "あ".repeat(60000) }] };
  assert.equal(classifyTask(big).eligible, false);
  assert.equal(buildPrompt(big).ok, false);
});

test("プロンプトは対象ファイルと関連テストだけを含む", () => {
  const built = buildPrompt(task);
  assert.equal(built.ok, true);
  assert.match(built.prompt, /docs\/example\.md/);
  assert.match(built.prompt, /<<<<<<< SEARCH/);
  assert.match(built.prompt, />>>>>>> REPLACE/);
});

const goodPatch = [
  "diff --git a/docs/example.md b/docs/example.md",
  "--- a/docs/example.md",
  "+++ b/docs/example.md",
  "@@ -1 +1 @@",
  "-長い文。",
  "+短い文。",
  "",
].join("\n");

test("対象ファイルだけのパッチを受け入れる", () => {
  const verdict = validatePatch(goodPatch, task);
  assert.equal(verdict.accepted, true);
  assert.deepEqual(verdict.files, ["docs/example.md"]);
});

test("対象外・禁止・削除・バイナリのパッチを拒否する", () => {
  const other = goodPatch.replaceAll("docs/example.md", "docs/other.md");
  assert.equal(validatePatch(other, task).accepted, false);
  const workflow = goodPatch.replaceAll("docs/example.md", ".github/workflows/ci.yml");
  assert.equal(validatePatch(workflow, task).accepted, false);
  assert.equal(validatePatch(`deleted file mode 100644\n${goodPatch}`, task).accepted, false);
  assert.equal(validatePatch("GIT binary patch\nliteral 0\n", task).accepted, false);
  assert.equal(validatePatch("", task).accepted, false);
});

test("秘密情報らしき追加行を拒否し、値を理由に出さない", () => {
  const value = `ghp_${"a".repeat(24)}`;
  const patch = goodPatch.replace("+短い文。", `+token = "${value}"`);
  const verdict = validatePatch(patch, task);
  assert.equal(verdict.accepted, false);
  assert.equal(JSON.stringify(verdict).includes(value), false);
});

function records(count, passed, durationMs) {
  return Array.from({ length: count }, (_, index) => ({
    eligible: true,
    testPassed: index < passed,
    durationMs,
    escalated: index >= passed,
    ciPassed: index < passed ? true : null,
    claudeCostAvoidedUsd: 1,
  }));
}

test("成功率50%以上・中央値15分以内で本投入候補になる", () => {
  const { metrics, decision } = summarizeResults(records(20, 12, 10 * 60 * 1000));
  assert.equal(decision, "go");
  assert.equal(metrics.successRate, 0.6);
  assert.equal(metrics.avoidedCalls, 12);
  assert.equal(metrics.avoidedCostUsd, 12);
});

test("成功率30%未満は見送り、標本不足では判断しない", () => {
  assert.equal(summarizeResults(records(20, 4, 60 * 1000)).decision, "no-go");
  assert.equal(summarizeResults(records(5, 5, 60 * 1000)).decision, "insufficient-sample");
  assert.equal(summarizeResults(records(20, 8, 60 * 1000)).decision, "inconclusive");
});
