"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeBaseline, quartileRange, summarizeRows } = require("./local-llm-ledger-stats.js");

test("quartileRange: 標本2件未満では範囲を出さず、四分位範囲を返す（#2681）", () => {
  assert.equal(quartileRange([]), null);
  assert.equal(quartileRange([0.5]), null);
  assert.deepEqual(quartileRange([0.8, 0.2, 0.6, 0.4]), [0.2, 0.6]);
});

test("summarizeRows: 未測定だけなら実測も推定も未測定（null）で、0にならない（#2681）", () => {
  const rows = [
    { outcome: "引き継ぎ", handoff: true, prNumber: null, merged: null, durationMs: null, claude: null, refinementTokens: null, kind: "small-fix" },
  ];
  const stats = summarizeRows(rows, normalizeBaseline([]));
  assert.equal(stats.handoffCostUsd, null);
  assert.equal(stats.refinementTokens, null);
  assert.equal(stats.meanDurationMs, null);
  assert.equal(stats.netRangeUsd, null);
});
