"use strict";

// 完了の目印の確認（#2481 段階3）。検査が通っても、目印が変更後の対象ファイルに無ければ、成功にしない。

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { runCase } = require("./local-llm-run.js");

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
const passingTest = () => ({ passed: true, output: "" });

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-run-marks-"));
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

test("runCase: 検査が緑でも、完了の目印が、変更後の対象ファイルに無ければ、失敗にする（#2481 段階3）", async () => {
  const dir = makeRepo();
  const good = diffFor(dir, "短い文。\n");
  const marked = (marks) => ({ ...task, marks });
  const missing = await runCase({ task: marked(["別の語句"]), workdir: dir, generate: async () => good, runTest: passingTest });
  assert.equal(missing.record.stage, "mark");
  assert.equal(missing.record.testPassed, false);
  assert.equal(missing.record.patchAccepted, true);
  assert.equal(missing.record.escalated, true);
  assert.match(missing.record.reasons[0], /完了の目印が、変更後の対象ファイルに無い: 別の語句/);
  assert.equal(missing.handoff.stage, "mark");
  // 失敗でも、作業ツリーは元に戻る
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), "長い文。\n");
  // 目印がすべて入っていれば、成功になる。目印の無いケース（従来の13件）は、これまでどおり成功する
  assert.equal((await runCase({ task: marked(["短い文。"]), workdir: dir, generate: async () => good, runTest: passingTest })).record.stage, "passed");
  assert.equal((await runCase({ task, workdir: dir, generate: async () => good, runTest: passingTest })).record.stage, "passed");
});

test("runCase: 完了の目印は、すべてが要る。1つでも無ければ、無いものを全て挙げて失敗にする", async () => {
  const dir = makeRepo();
  const good = diffFor(dir, "短い文。\n");
  const { record } = await runCase({ task: { ...task, marks: ["短い文。", "甲", "乙"] }, workdir: dir, generate: async () => good, runTest: passingTest });
  assert.equal(record.stage, "mark");
  assert.deepEqual(record.reasons.map((reason) => reason.replace(/^.*: /, "")), ["甲", "乙"]);
});
