"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { compareSummaries, formatDuration, renderLine, renderSummary, summarizeEntries } = require("./claude-usage.js");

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

// 実行の記録の、assistantの記録（ツールの呼び出し）。同じ message.id で、複数の記録に分かれることがある
const assistant = (id, ...tools) => ({
  type: "assistant",
  message: { id, role: "assistant", content: [{ type: "text", text: "..." }, ...tools.map((name, i) => ({ type: "tool_use", id: `${id}-${i}`, name, input: {} }))] },
});

test("ツールの呼び出しを、探索・編集・実行・その他に分け、ターンごとの割合を出す（#2700）", () => {
  const summary = summarizeEntries([
    assistant("m1", "Read", "Grep"), // 探索のターン
    assistant("m2", "Glob"), // 探索のターン
    assistant("m3", "Read", "Edit"), // 編集のターン（編集を含む）
    assistant("m4", "Bash"), // 実行のターン
    assistant("m5", "ToolSearch"), // その他のターン
    assistant("m6"), // ツールなし（文章だけ）。数えない
    result(),
  ]);
  assert.deepEqual(summary.tools.turns, { total: 5, explore: 2, edit: 1, run: 1, other: 1 });
  assert.deepEqual(summary.tools.calls, { explore: 4, edit: 1, run: 1, other: 1 });
  assert.equal(summary.tools.exploreShare, 0.4);
});

test("同じ message.id の記録と、同じツール呼び出しのidは、1回と数える", () => {
  const dup = assistant("m1", "Read");
  const summary = summarizeEntries([dup, dup, assistant("m1", "Read", "Grep"), result()]);
  assert.equal(summary.tools.turns.total, 1);
  assert.deepEqual(summary.tools.calls, { explore: 2, edit: 0, run: 0, other: 0 });
});

test("ツールの記録が無い・壊れているときは、0で、割合は0にする", () => {
  for (const entries of [null, [result()], [{ type: "assistant" }, { type: "assistant", message: { content: "x" } }]]) {
    const summary = summarizeEntries(entries);
    assert.equal(summary.tools.turns.total, 0);
    assert.equal(summary.tools.exploreShare, 0);
  }
});

test("Job Summaryに、ツールの内訳を1行で出す。ツールが無ければ出さない", () => {
  const withTools = renderSummary(summarizeEntries([assistant("m1", "Read"), assistant("m2", "Edit"), result()], "着手"));
  assert.match(withTools, /ツール内訳（ターン）: 探索 1 \/ 編集 1 \/ 実行 0 \/ その他 0（探索の割合 50%）/);
  assert.doesNotMatch(renderSummary(summarizeEntries([result()])), /ツール内訳/);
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

test("formatDuration: 分と秒にする。1分未満は秒だけ。数でない・負の値は0秒", () => {
  assert.equal(formatDuration(200000), "3分20秒");
  assert.equal(formatDuration(45000), "45秒");
  assert.equal(formatDuration(60000), "1分0秒");
  for (const bad of [undefined, null, "x", -5, NaN]) assert.equal(formatDuration(bad), "0秒");
});

test("renderLine: ターン数・所要時間・費用の目安・モデルを、1行で出す（#2445）", () => {
  const line = renderLine(summarizeEntries([result({ num_turns: 12, total_cost_usd: 0.451, duration_ms: 200000 })], "着手"));
  assert.equal(line, "利用状況（着手）: 12ターン / 3分20秒 / 約 $0.45 / claude-sonnet-5-6");
  assert.ok(!line.includes("\n"));
});

test("renderLine: ターンの超過・基盤の失敗（費用0）・結果が無いとき", () => {
  const over = renderLine(summarizeEntries([result({ num_turns: 130, is_error: true, subtype: "error_max_turns" })]));
  assert.match(over, /^利用状況: 130ターン /);
  const infra = renderLine(summarizeEntries([{ type: "result", is_error: true, num_turns: 1, total_cost_usd: 0, duration_ms: 800 }]));
  assert.equal(infra, "利用状況: 1ターン / 1秒 / 約 $0.00 / モデルの利用なし");
  for (const entries of [null, [], "x", [{ type: "system" }]]) assert.equal(renderLine(summarizeEntries(entries)), "");
});

test("renderSummary: 表の前に、1行を出す。結果が無ければ、1行は出さない", () => {
  const text = renderSummary(summarizeEntries([result()], "着手"));
  const at = text.indexOf("利用状況（着手）:");
  assert.ok(at > text.indexOf("### Claude利用量") && at < text.indexOf("| 呼び出し回数"));
  assert.doesNotMatch(renderSummary(summarizeEntries(null)), /利用状況/);
});
