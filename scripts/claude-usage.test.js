"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { compareSummaries, renderSummary, summarizeEntries } = require("./claude-usage.js");

const result = (over = {}) => ({
  type: "result",
  is_error: false,
  num_turns: 10,
  total_cost_usd: 0.5,
  duration_ms: 60000,
  modelUsage: { "claude-sonnet-5-6": { inputTokens: 100, outputTokens: 50, cacheReadInputTokens: 900, cacheCreationInputTokens: 10, costUSD: 0.5 } },
  ...over,
});

test("呼び出し回数・ターン・利用費・トークンを集計する", () => {
  const summary = summarizeEntries([{ type: "system" }, result(), result({ num_turns: 30, total_cost_usd: 1.5, is_error: true })], "実験");
  assert.equal(summary.label, "実験");
  assert.equal(summary.calls, 2);
  assert.equal(summary.turns, 40);
  assert.equal(summary.costUsd, 2);
  assert.equal(summary.costPerCallUsd, 1);
  assert.equal(summary.turnsPerCall, 20);
  assert.equal(summary.errors, 1);
  assert.equal(summary.models["claude-sonnet-5-6"].cacheReadInputTokens, 1800);
});

test("記録が無い・壊れているときは0で集計する", () => {
  for (const entries of [null, [], "x", [{ type: "result" }]]) {
    const summary = summarizeEntries(entries);
    assert.equal(summary.costUsd, 0);
    assert.equal(summary.costPerCallUsd, 0);
  }
  assert.equal(summarizeEntries(null).calls, 0);
});

test("表と目印を出す", () => {
  const text = renderSummary(summarizeEntries([result()], "着手"));
  assert.match(text, /Claude利用量（着手）/);
  assert.match(text, /claude-sonnet-5-6/);
  assert.match(text, /<!-- claude-usage:/);
});

test("前後を比べ、増減と増減率を出す", () => {
  const before = summarizeEntries([result({ total_cost_usd: 2 })]);
  const after = summarizeEntries([result({ total_cost_usd: 1 })]);
  const text = compareSummaries(before, after);
  assert.match(text, /利用費 \(USD\) \| 2\.0000 \| 1\.0000 \| -1\.0000 \| -50\.0%/);
});
