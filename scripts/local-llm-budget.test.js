"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const {
  anchorTerms,
  generationBudget,
  trimContent,
  trimTaskContext,
} = require("./local-llm-budget.js");
const { buildPrompt, summarizeResults } = require("./local-llm-shadow.js");
const { runCase } = require("./local-llm-run.js");

function taskWith(kind, chars, testChars = 0) {
  return {
    kind,
    title: "直す",
    body: "`targetFunction` を直す",
    files: [{ path: "src/example.js", content: "x".repeat(chars) }],
    tests: testChars
      ? [{ path: "src/example.test.js", content: "y".repeat(testChars) }]
      : [],
  };
}

test("generationBudget: 小さい文言修正は、出力上限も時間上限も小さくする", () => {
  const budget = generationBudget(taskWith("doc-wording", 300));
  assert.equal(budget.maxOutputTokens, 512);
  assert.equal(budget.contextTokenLimit, 6000);
  assert.equal(budget.timeoutMs, 5 * 60 * 1000);
  assert.equal(budget.trimmed, false);
});

test("generationBudget: 対象が大きいほど出力上限が増え、種別の上限で止まる", () => {
  const small = generationBudget(taskWith("small-fix", 3000));
  const large = generationBudget(taskWith("small-fix", 36000));
  assert.ok(large.maxOutputTokens > small.maxOutputTokens);
  assert.equal(large.maxOutputTokens, 3072);
  // 文言修正は、対象が大きくても1024で止める（時間切れまで生成し続けない）
  assert.equal(generationBudget(taskWith("doc-wording", 36000)).maxOutputTokens, 1024);
  assert.equal(generationBudget(taskWith("lint-fix", 36000)).maxOutputTokens, 2048);
});

test("generationBudget: 時間上限は文脈と出力から見積もり、20分を超えない", () => {
  const budget = generationBudget(taskWith("small-fix", 36000, 12000));
  assert.equal(budget.trimmed, true);
  assert.ok(budget.timeoutMs > 15 * 60 * 1000);
  assert.ok(budget.timeoutMs <= 20 * 60 * 1000);
  const mid = generationBudget(taskWith("small-fix", 9000));
  assert.ok(mid.timeoutMs < budget.timeoutMs);
});

test("anchorTerms: 引用と識別子と目印を、出現順に集める", () => {
  const terms = anchorTerms({
    title: "targetFunction の修正",
    body: "`helperName` と「古い文言」を直す。targetFunction も見る",
    marks: ["新しい文言"],
  });
  assert.deepEqual(terms.slice(0, 3), ["helperName", "古い文言", "新しい文言"]);
  assert.ok(terms.includes("targetFunction"));
});

test("trimContent: 予算内はそのまま、手がかりの前後を残して切り取る", () => {
  const lines = Array.from({ length: 200 }, (_, index) => `行${index} ${"あ".repeat(20)}`);
  lines[150] = "targetFunction の行";
  const content = lines.join("\n");
  assert.deepEqual(trimContent(content, content.length, []), { text: content, trimmed: false });
  const trimmed = trimContent(content, 1200, ["targetFunction"]);
  assert.equal(trimmed.trimmed, true);
  assert.ok(trimmed.text.length <= 1200);
  assert.match(trimmed.text, /targetFunction の行/);
  assert.match(trimmed.text, /中略/);
  assert.doesNotMatch(trimmed.text, /行100 /);
});

test("trimContent: 手がかりが無ければ先頭と末尾を残す", () => {
  const lines = Array.from({ length: 200 }, (_, index) => `行${index} ${"あ".repeat(20)}`);
  const trimmed = trimContent(lines.join("\n"), 1200, ["無い語"]);
  assert.ok(trimmed.text.length <= 1200);
  assert.match(trimmed.text, /^行0 /);
  assert.match(trimmed.text, /行199 /);
});

test("trimTaskContextとbuildPrompt: 文脈を予算へ絞り、中略の注意を付ける", () => {
  const lines = Array.from({ length: 2000 }, (_, index) => `const v${index} = ${index};`);
  lines[1500] = "function targetFunction() { return 1; }";
  const task = {
    kind: "small-fix",
    title: "直す",
    body: "`targetFunction` を直す",
    files: [{ path: "src/example.js", content: lines.join("\n") }],
    tests: [{ path: "src/example.test.js", content: "y".repeat(3000) }],
  };
  const budget = generationBudget(task);
  const context = trimTaskContext(task, budget);
  assert.equal(context.trimmed, true);
  assert.match(context.files[0].content, /targetFunction/);
  const built = buildPrompt(task, { shadow: true });
  assert.equal(built.ok, true);
  assert.equal(built.trimmed, true);
  assert.match(built.prompt, /中略/);
  assert.match(built.prompt, /説明文は書かないでください/);
  assert.ok(built.prompt.length < lines.join("\n").length);
});

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-budget-"));
  const run = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  run("init", "-q");
  run("config", "user.email", "test@example.com");
  run("config", "user.name", "test");
  fs.writeFileSync(path.join(dir, "example.md"), "長い文。\n");
  run("add", ".");
  run("commit", "-q", "-m", "init");
  return dir;
}

const caseTask = {
  id: "t",
  kind: "small-fix",
  title: "文を短くする",
  body: "長い文を短くする",
  files: [{ path: "example.md", content: "長い文。\n" }],
  tests: [],
  testCommand: "npm test",
};

test("runCase: 閉じていないブロックは打ち切りとして記録し、再試行しない", async () => {
  let calls = 0;
  const { record } = await runCase({
    task: caseTask,
    workdir: makeRepo(),
    generate: async (prompt, task, budget) => {
      calls += 1;
      assert.ok(budget.maxOutputTokens >= 512);
      return {
        text: "FILE: example.md\n<<<<<<< SEARCH\n長い文。\n=======\n短い",
        finishReason: "length",
      };
    },
  });
  assert.equal(calls, 1);
  assert.equal(record.stage, "generate-truncated");
  assert.equal(record.truncated, true);
  assert.ok(record.budget.maxOutputTokens >= 512);
});

test("runCase: 時間切れは打ち切りと別の段階として記録する", async () => {
  const timeout = new Error("生成が時間上限を超えた");
  timeout.stage = "generate-timeout";
  const { record } = await runCase({
    task: caseTask,
    workdir: makeRepo(),
    generate: async () => {
      throw timeout;
    },
  });
  assert.equal(record.stage, "generate-timeout");
});

test("summarizeResults: 打ち切りと時間切れを分けて数える", () => {
  const rows = [
    { eligible: true, testPassed: false, stage: "generate-truncated", durationMs: 1 },
    { eligible: true, testPassed: false, stage: "generate-timeout", durationMs: 2 },
    { eligible: true, testPassed: false, stage: "test", durationMs: 3 },
  ];
  const { metrics } = summarizeResults(rows);
  assert.equal(metrics.truncated, 1);
  assert.equal(metrics.timedOut, 1);
});
