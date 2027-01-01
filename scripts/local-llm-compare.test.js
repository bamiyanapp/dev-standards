"use strict";

// モデル・量子化・生成設定の比較（issue #2683）。
// 比較条件の記録形式・結果の表・採用条件の機械判定を固定する。実測値は作らない。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  changedKeys,
  judgeAdoption,
  main,
  renderComparisonTable,
  summarizeRun,
  validateCondition,
} = require("./local-llm-compare.js");

// 現行条件は local-llm-shadow.config.json と local-llm-run.js の既定（温度0・出力上限2048・種なし）に合わせる
const baselineCondition = {
  model: "Qwen3.5-9B",
  quantization: "Q4_K_M",
  temperature: 0,
  seed: null,
  maxTokens: 2048,
  engine: "llama.cpp b13735",
};
const record = (id, passed, extra = {}) => ({
  id,
  eligible: true,
  testPassed: passed,
  stage: passed ? "passed" : "test",
  durationMs: 1000,
  ...extra,
});

test("validateCondition: 現行条件は通り、欠け・不正は理由を返す", () => {
  assert.deepEqual(validateCondition(baselineCondition), []);
  assert.deepEqual(validateCondition({ ...baselineCondition, seed: 42, sha256: "a".repeat(64) }), []);
  assert.match(validateCondition(null).join(), /比較条件が無い/);
  assert.match(validateCondition({ ...baselineCondition, model: "" }).join(), /model/);
  assert.match(validateCondition({ ...baselineCondition, temperature: -1 }).join(), /temperature/);
  assert.match(validateCondition({ ...baselineCondition, seed: undefined }).join(), /seed/);
  assert.match(validateCondition({ ...baselineCondition, maxTokens: 0 }).join(), /maxTokens/);
  assert.match(validateCondition({ ...baselineCondition, sha256: "xyz" }).join(), /sha256/);
});

test("changedKeys: 変わっている条件だけを返す（1つずつ変える確認用）", () => {
  assert.deepEqual(changedKeys(baselineCondition, baselineCondition), []);
  assert.deepEqual(changedKeys(baselineCondition, { ...baselineCondition, temperature: 0.2 }), ["temperature"]);
  assert.deepEqual(
    changedKeys(baselineCondition, { ...baselineCondition, model: "Qwen2.5-Coder-7B-Instruct", quantization: "Q5_K_M" }),
    ["model", "quantization"],
  );
});

test("summarizeRun: 成功率・失敗段階・中央値を集計し、記録の無いメモリ・打ち切りは未計測にする", () => {
  const summary = summarizeRun(baselineCondition, [
    record("a", true, { durationMs: 100 }),
    record("b", false, { durationMs: 300 }),
    record("c", false, { durationMs: 200, stage: "validate" }),
    { id: "d", eligible: false, testPassed: false, stage: "classify", durationMs: 1 },
  ]);
  assert.deepEqual([summary.eligible, summary.succeeded, summary.successRate], [3, 1, 1 / 3]);
  assert.deepEqual(summary.stageBreakdown, { test: 1, validate: 1 });
  assert.equal(summary.medianDurationMs, 200);
  assert.equal(summary.peakMemoryBytes, null);
  assert.equal(summary.truncatedCount, null);
});

test("summarizeRun: メモリと打ち切りが記録されていれば、最大値と件数を出す", () => {
  const summary = summarizeRun(baselineCondition, [
    record("a", true, { peakMemoryBytes: 10, truncated: false }),
    record("b", false, { peakMemoryBytes: 30, finishReason: "length" }),
  ]);
  assert.equal(summary.peakMemoryBytes, 30);
  assert.equal(summary.truncatedCount, 1);
});

test("judgeAdoption: 成功率が現行以上で中央値が悪化しなければ採用、どちらか欠ければ不採用", () => {
  const baseline = summarizeRun(baselineCondition, [record("a", true), record("b", false)]);
  const better = summarizeRun(baselineCondition, [
    record("a", true, { durationMs: 900 }),
    record("b", true, { durationMs: 900 }),
  ]);
  assert.deepEqual(judgeAdoption(baseline, better), { decision: "adopt", reasons: [] });

  const slower = summarizeRun(baselineCondition, [
    record("a", true, { durationMs: 2000 }),
    record("b", true, { durationMs: 2000 }),
  ]);
  assert.equal(judgeAdoption(baseline, slower).decision, "reject");

  const worseRate = summarizeRun(baselineCondition, [record("a", false), record("b", false)]);
  assert.equal(judgeAdoption(baseline, worseRate).decision, "reject");
});

test("judgeAdoption: 同じケースで比べていない・標本が無ければ判定しない", () => {
  const baseline = summarizeRun(baselineCondition, [record("a", true)]);
  const otherCases = summarizeRun(baselineCondition, [record("z", true)]);
  assert.equal(judgeAdoption(baseline, otherCases).decision, "inconclusive");
  assert.equal(judgeAdoption(baseline, summarizeRun(baselineCondition, [])).decision, "inconclusive");
});

test("renderComparisonTable: 条件と結果を表にし、未計測は未計測と書く", () => {
  const table = renderComparisonTable([
    summarizeRun(baselineCondition, [record("a", true), record("b", false)]),
  ]);
  assert.match(table, /Qwen3\.5-9B \/ Q4_K_M \/ 温度0 \/ 種なし \/ 出力上限2048 \/ llama\.cpp b13735/);
  assert.match(table, /1\/2（50\.0%）/);
  assert.match(table, /test: 1/);
  assert.match(table, /未計測/);
});

test("main: 入力JSONから比較表と採用判定を出す。不正な条件は失敗にする", (context) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-compare-"));
  const file = path.join(dir, "input.json");
  const input = {
    baseline: { condition: baselineCondition, records: [record("a", true), record("b", false)] },
    candidate: {
      condition: { ...baselineCondition, model: "Qwen2.5-Coder-7B-Instruct" },
      records: [record("a", true), record("b", true)],
    },
  };
  fs.writeFileSync(file, JSON.stringify(input));
  const logged = [];
  context.mock.method(console, "log", (text) => logged.push(text));
  assert.equal(main([file]), 0);
  assert.match(logged.join("\n"), /変わっている条件: model/);
  assert.match(logged.join("\n"), /採用判定: adopt/);

  input.candidate.condition = { ...baselineCondition, temperature: "high" };
  fs.writeFileSync(file, JSON.stringify(input));
  const errors = [];
  context.mock.method(console, "error", (text) => errors.push(text));
  assert.equal(main([file]), 1);
  assert.match(errors.join("\n"), /candidate の比較条件が不正/);
  assert.equal(main([]), 1);
});
