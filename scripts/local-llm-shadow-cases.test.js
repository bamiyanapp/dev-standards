"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { assertGitRef, isSafeRelativePath, materializeCase } = require("./local-llm-cases.js");
const { parseTestCommand } = require("./local-llm-run.js");
const { ALLOWED_KINDS, SHADOW_ONLY_KINDS, classifyTask } = require("./local-llm-shadow.js");

const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), "utf8"));
const runnable = read("local-llm-shadow-cases.json");
const pending = read("local-llm-shadow-cases-pending.json");
const root = path.join(__dirname, "..");

const hasCommit = (sha) => {
  try {
    execFileSync("git", ["cat-file", "-e", `${sha}^{commit}`], { cwd: root, stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

test("ケース定義: 1回の上限（20件）に収まり、idが重ならない", () => {
  const all = [...runnable, ...pending];
  assert.ok(runnable.length > 0 && runnable.length <= 20, `実行できる定義: ${runnable.length}件`);
  assert.equal(new Set(all.map((item) => item.id)).size, all.length);
  assert.ok(all.length <= 20, `全体: ${all.length}件`);
});

test("ケース定義: 種別・ファイル・コミットの形が正しく、中身は書いていない", () => {
  for (const item of [...runnable, ...pending]) {
    const label = item.id;
    assert.ok(ALLOWED_KINDS.has(item.kind) || SHADOW_ONLY_KINDS.has(item.kind), `${label}: 種別 ${item.kind}`);
    assert.ok(item.files.length >= 1 && item.files.length <= 2, `${label}: 対象ファイルは1〜2件`);
    for (const entry of [...item.files, ...item.tests]) {
      assert.equal(isSafeRelativePath(entry.path), true, `${label}: ${entry.path}`);
      assert.equal("content" in entry, false, `${label}: 中身は、gitから読む（書かない）`);
    }
    assertGitRef(item.baseRef);
    assertGitRef(item.reference.mergeCommit);
    assert.ok(Number.isInteger(item.reference.pr), `${label}: reference.pr`);
    assert.ok(typeof item.title === "string" && item.title !== "", `${label}: title`);
  }
});

test("ケース定義: 実行できるものは、許可したテストコマンドと変更後のテストを持つ", () => {
  for (const item of runnable) {
    assert.notEqual(parseTestCommand(item.testCommand), null, `${item.id}: ${item.testCommand}`);
    assert.ok(item.tests.length >= 1, `${item.id}: 変更後のテストが無い`);
  }
});

test("ケース定義: まだ動かせないものは、理由を持ち、テストコマンドを持たない", () => {
  for (const item of pending) {
    assert.ok(typeof item.blocked === "string" && item.blocked !== "", `${item.id}: blocked`);
    assert.equal(item.testCommand, null, `${item.id}: 動かせないものに、コマンドは置かない`);
  }
});

test("ケース定義: 履歴が取れる環境では、全ケースの中身をgitから読めて、シャドーモードの対象になる", (t) => {
  const missing = runnable.filter((item) => !hasCommit(item.reference.mergeCommit));
  if (missing.length > 0) {
    t.skip(`履歴が足りない（${missing.length}件）。全履歴を取得した環境でだけ確かめる`);
    return;
  }
  for (const item of runnable) {
    const task = materializeCase(item, root);
    assert.equal(classifyTask(task, { shadow: true }).eligible, true, `${item.id}: ${classifyTask(task, { shadow: true }).reasons}`);
  }
});
