"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { judge, marker, main } = require("./pr-watch-judge.js");

const SHA = "abc1234def5678";
const run = (name, status, conclusion) => ({ name, status, conclusion: conclusion || null });
const done = (name, conclusion = "success") => run(name, "completed", conclusion);
const base = { comments: [], headSha: SHA, maxAttempts: 3 };

test("チェックが1件も無いあいだは、待つ（pending）", () => {
  assert.equal(judge({ ...base, checkRuns: [] }).state, "pending");
});

test("実行中のチェックが残るあいだは、失敗があっても待つ（全部そろってから直す）", () => {
  const r = judge({ ...base, checkRuns: [done("a", "failure"), run("b", "in_progress"), run("c", "queued")] });
  assert.equal(r.state, "pending");
  assert.deepEqual(r.failed, ["a"]);
});

test("全部成功・スキップ・neutralなら、success", () => {
  assert.equal(judge({ ...base, checkRuns: [done("a"), done("b", "skipped"), done("c", "neutral")] }).state, "success");
});

test("失敗があり、回数に余りがあれば、fix（失敗の名前を返す）", () => {
  const r = judge({ ...base, checkRuns: [done("a"), done("b", "failure"), done("c", "timed_out")] });
  assert.equal(r.state, "fix");
  assert.deepEqual(r.failed, ["b", "c"]);
});

test("失敗があり、直す回数を使い切っていれば、giveup", () => {
  const comments = ["1111111", "2222222", "3333333"].map((s) => marker("attempt", s));
  const r = judge({ ...base, comments, checkRuns: [done("a", "failure")] });
  assert.equal(r.state, "giveup");
  assert.equal(r.attempts, 3);
});

test("直した回数は、コミットごとに数える（同じコミットの目印は、1回）", () => {
  const comments = [marker("attempt", "1111111"), marker("attempt", "1111111"), marker("attempt", "2222222")];
  assert.equal(judge({ ...base, comments, checkRuns: [done("a", "failure")] }).attempts, 2);
});

test("取り消し・承認待ちだけが残るときは、直さず、hold", () => {
  assert.equal(judge({ ...base, checkRuns: [done("a"), done("b", "cancelled")] }).state, "hold");
  assert.equal(judge({ ...base, checkRuns: [done("a"), done("b", "action_required")] }).state, "hold");
});

test("取り消しと失敗が混ざるときは、失敗を優先して直す", () => {
  assert.equal(judge({ ...base, checkRuns: [done("a", "cancelled"), done("b", "failure")] }).state, "fix");
});

test("そのコミットを処理済み（直し・成功・諦め）なら、skip（二重に処理しない）", () => {
  for (const kind of ["attempt", "success", "giveup"]) {
    const r = judge({ ...base, comments: [{ body: `x ${marker(kind, SHA)} y` }], checkRuns: [done("a", "failure")] });
    assert.equal(r.state, "skip", kind);
  }
});

test("別のコミットの目印では、skipにならない", () => {
  const r = judge({ ...base, comments: [marker("success", "ffffffff")], checkRuns: [done("a")] });
  assert.equal(r.state, "success");
});

test("再実行の目印は、判定を変えず、rerunで返す（再実行のあとの失敗も、直せる）", () => {
  const checkRuns = [done("a", "failure")];
  const r = judge({ ...base, comments: [marker("rerun", SHA)], checkRuns });
  assert.deepEqual([r.state, r.attempts, r.rerun], ["fix", 0, true]);
  assert.equal(judge({ ...base, comments: [marker("rerun", "ffffffff")], checkRuns }).rerun, false);
});

test("main: ファイルから読み、GITHUB_OUTPUTへ書く", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prwatch-"));
  const f = (name, v) => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, JSON.stringify(v));
    return p;
  };
  const out = path.join(dir, "out");
  const r = main({
    CHECK_RUNS_FILE: f("c.json", [done("lint", "failure")]),
    COMMENTS_FILE: f("m.json", []),
    HEAD_SHA: SHA,
    MAX_ATTEMPTS: "2",
    GITHUB_OUTPUT: out,
  });
  assert.equal(r.state, "fix");
  assert.equal(fs.readFileSync(out, "utf8"), "state=fix\nattempts=0\nfailed=lint\n");
});
