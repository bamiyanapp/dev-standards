"use strict";

// 確認コマンドを複数動かす（extraTestCommands）。CI失敗の修復のケースが、失敗したテストを足すために使う（#2531）。

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { runCase } = require("./local-llm-run.js");

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" });

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-run-extra-"));
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "t@example.com");
  git(dir, "config", "user.name", "t");
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "docs/example.md"), "長い文。\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "init");
  return dir;
}

function diffFor(dir, content) {
  fs.writeFileSync(path.join(dir, "docs/example.md"), content);
  const text = git(dir, "diff");
  git(dir, "checkout", "--", "docs/example.md");
  return text;
}

const task = {
  kind: "textlint-fix",
  title: "文を短くする",
  body: "docs/example.md の文を「短い文。」にする。",
  labels: ["documentation"],
  files: [{ path: "docs/example.md", content: "長い文。\n" }],
  tests: [],
  testCommand: "npm run lint:text",
};

test("runCase: extraTestCommands も、順に動かす。1つでも赤なら、失敗にする（CI失敗の修復のケース・#2531）", async () => {
  const good = (dir) => diffFor(dir, "短い文。\n");
  const ran = [];
  const runTest = (command) => {
    ran.push(command);
    return { passed: command !== "node --test red.test.js", output: `出力: ${command}` };
  };
  const dir = makeRepo();
  const green = await runCase({ task: { ...task, extraTestCommands: ["node --test green.test.js"] }, workdir: dir, generate: async () => good(dir), runTest });
  assert.equal(green.record.stage, "passed");
  assert.deepEqual(ran, [task.testCommand, "node --test green.test.js"]);

  ran.length = 0;
  const redDir = makeRepo();
  const red = await runCase({ task: { ...task, extraTestCommands: ["node --test red.test.js", "node --test never.test.js"] }, workdir: redDir, generate: async () => good(redDir), runTest });
  assert.equal(red.record.stage, "test");
  assert.equal(red.record.testPassed, false);
  assert.deepEqual(ran, [task.testCommand, "node --test red.test.js"], "赤の後は、動かさない");
  assert.match(red.handoff.testOutputTail, /red\.test\.js/);
  assert.equal(fs.readFileSync(path.join(redDir, "docs/example.md"), "utf8"), "長い文。\n");
});

test("runCase: extraTestCommands は、許可した形だけを動かす（許可外は、テストが通らない扱い）", async () => {
  const dir = makeRepo();
  const { record } = await runCase({ task: { ...task, extraTestCommands: ["echo not-allowed"] }, workdir: dir, generate: async () => diffFor(dir, "短い文。\n") });
  assert.equal(record.stage, "test");
  assert.equal(record.testPassed, false);
});
