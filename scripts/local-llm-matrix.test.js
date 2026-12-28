"use strict";

// 1件ずつ別ジョブ（matrix）で動かすための部品（issue #2468）。
// ケースのid検査・1件の選択・結果の合算が、1ジョブ版と同じ集計になることを固定する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { LOST_DURATION_MS, caseIds, mergeResults, readResultFiles, selectOne } = require("./local-llm-matrix.js");
const { main } = require("./local-llm-run.js");
const { summarizeResults } = require("./local-llm-shadow.js");

const source = (id, kind = "small-fix") => ({ id, kind });
const record = (id, passed, durationMs = 1000) => ({
  id,
  kind: "small-fix",
  eligible: true,
  patchAccepted: passed,
  testPassed: passed,
  escalated: !passed,
  ciPassed: null,
  claudeCostAvoidedUsd: 0,
  stage: passed ? "passed" : "test",
  durationMs,
});
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "llm-matrix-"));

test("caseIds: idの配列を、一覧の順に返す", () => {
  assert.deepEqual(caseIds([source("pr-2151"), source("a.b_c-1")]), ["pr-2151", "a.b_c-1"]);
});

test("caseIds: 配列でない・idが無い・不正な文字・重複・20件超は、動かす前に止める", () => {
  assert.throws(() => caseIds({}), /JSON配列/);
  assert.throws(() => caseIds([{ kind: "small-fix" }]), /idは、英数字/);
  assert.throws(() => caseIds([source("../x")]), /idは、英数字/);
  assert.throws(() => caseIds([source("a b")]), /idは、英数字/);
  assert.throws(() => caseIds([source("a"), source("b"), source("a")]), /重複しています: a/);
  assert.throws(() => caseIds(Array.from({ length: 21 }, (_, at) => source(`c${at}`))), /20件まで/);
});

test("selectOne: 指定したidの1件と、元の一覧での位置を返す。無いidは失敗にする", () => {
  const cases = [source("a"), source("b"), source("c")];
  assert.deepEqual(selectOne(cases, "c"), { cases: [cases[2]], index: 2 });
  assert.throws(() => selectOne(cases, "z"), /idが見つかりません: z/);
});

test("mergeResults: 元の一覧の順に並べ、記録が無い件は、失敗（lost）として数える", () => {
  const cases = [source("a"), source("b"), source("c")];
  const merged = mergeResults(cases, [record("c", true), record("a", false), record("zzz", true)]);
  assert.deepEqual(merged.map((row) => row.id), ["a", "b", "c"]);
  const lost = merged[1];
  assert.deepEqual(
    [lost.lost, lost.eligible, lost.testPassed, lost.escalated, lost.stage, lost.durationMs],
    [true, true, false, true, "job", LOST_DURATION_MS],
  );
  assert.equal(merged[0].lost, undefined);
});

test("mergeResults: 合算の集計は、1ジョブで通しで動かした集計と一致する", () => {
  const cases = ["a", "b", "c", "d"].map((id) => source(id));
  const all = [record("a", true, 100), record("b", false, 300), record("c", true, 200), record("d", false, 400)];
  // ジョブごとに別々の記録として届く（順番は、バラバラでもよい）
  const parts = [[all[3]], [all[0]], [all[2]], [all[1]]].flat();
  assert.deepEqual(summarizeResults(mergeResults(cases, parts)), summarizeResults(all));
});

test("readResultFiles: 下のディレクトリまで探し、results.json の配列だけを集める", () => {
  const dir = tempDir();
  fs.mkdirSync(path.join(dir, "shadow-case-a"));
  fs.mkdirSync(path.join(dir, "shadow-case-b/nested"), { recursive: true });
  fs.writeFileSync(path.join(dir, "shadow-case-a/results.json"), JSON.stringify([record("a", true)]));
  fs.writeFileSync(path.join(dir, "shadow-case-b/nested/results.json"), JSON.stringify([record("b", false)]));
  fs.writeFileSync(path.join(dir, "shadow-case-b/other.json"), JSON.stringify([record("x", true)]));
  fs.writeFileSync(path.join(dir, "results.json"), JSON.stringify({ not: "array" }));
  assert.deepEqual(readResultFiles(dir).map((row) => row.id).sort(), ["a", "b"]);
  assert.deepEqual(readResultFiles(path.join(dir, "none")), []);
});

test("ids・merge コマンド: idを出し、欠けた件を失敗として合算して、集計（lost の件数つき）を出す", async (context) => {
  const dir = tempDir();
  const casesFile = path.join(dir, "cases.json");
  fs.writeFileSync(casesFile, JSON.stringify([source("a"), source("b"), source("c")]));
  fs.mkdirSync(path.join(dir, "parts/p1"), { recursive: true });
  fs.writeFileSync(path.join(dir, "parts/p1/results.json"), JSON.stringify([record("a", true), record("c", false)]));
  const logged = [];
  context.mock.method(console, "log", (text) => logged.push(text));
  assert.equal(await main(["ids", casesFile]), 0);
  assert.deepEqual(JSON.parse(logged.pop()), ["a", "b", "c"]);
  const out = path.join(dir, "merged.json");
  assert.equal(await main(["merge", casesFile, "--results-dir", path.join(dir, "parts"), "--out", out]), 0);
  const summary = JSON.parse(logged.pop());
  assert.deepEqual([summary.metrics.total, summary.metrics.succeeded, summary.lost], [3, 1, 1]);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")).map((row) => row.id), ["a", "b", "c"]);
});

test("merge コマンド: --results-dir が無ければ、使い方を出して失敗にする", async (context) => {
  const errors = [];
  context.mock.method(console, "error", (text) => errors.push(text));
  assert.equal(await main(["merge", "cases.json"]), 1);
  assert.match(errors.join("\n"), /--results-dir/);
});
