"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { classifyResult, formatJst, isOpen, isInfraSignature, nextMonthStartJst, parseState, reduce, renderBody } = require("./claude-breaker.js");

// 実際の失敗（run 51708646182）の結果。1ターン・費用0・モデルの利用が空
const INFRA = { type: "result", subtype: "success", is_error: true, duration_ms: 477, num_turns: 1, total_cost_usd: 0, modelUsage: {} };
const WORK_FAILED = { ...INFRA, num_turns: 31, total_cost_usd: 1.2, modelUsage: { "claude-opus-5-6": { inputTokens: 10 } } };
const MAX_TURNS = { ...WORK_FAILED, subtype: "error_max_turns" };

const at = (iso) => new Date(iso);
const NOW = at("2026-12-25T02:00:00Z");

test("基盤の失敗の特徴: エラー・1ターン以下・費用0・モデルの利用が空。すべてそろうときだけ", () => {
  assert.equal(isInfraSignature(INFRA), true);
  assert.equal(isInfraSignature({ ...INFRA, num_turns: 0 }), true);
  for (const broken of [
    { ...INFRA, is_error: false },
    { ...INFRA, num_turns: 2 },
    { ...INFRA, total_cost_usd: 0.01 },
    { ...INFRA, modelUsage: { m: {} } },
  ]) assert.equal(isInfraSignature(broken), false, JSON.stringify(broken));
});

test("値が欠けているとき・型が違うときは、基盤の失敗と言い切らない", () => {
  for (const value of [null, undefined, "x", [], 1]) assert.equal(isInfraSignature(value), false);
  const without = (key) => Object.fromEntries(Object.entries(INFRA).filter(([name]) => name !== key));
  const [noTurns, noCost, noUsage] = ["num_turns", "total_cost_usd", "modelUsage"].map(without);
  for (const broken of [noTurns, noCost, noUsage, { ...INFRA, modelUsage: [] }, { ...INFRA, modelUsage: null }, { ...INFRA, num_turns: "1" }, { ...INFRA, total_cost_usd: "0" }, { ...INFRA, is_error: "true" }]) {
    assert.equal(isInfraSignature(broken), false, JSON.stringify(broken));
  }
});

test("結果の分類: 成功は ok、基盤の失敗は infra、作業の失敗は ok（APIは通った）、判断できないものは unknown", () => {
  assert.equal(classifyResult({ outcome: "success", entries: [] }), "ok");
  assert.equal(classifyResult({ outcome: "failure", entries: [{ type: "system" }, INFRA] }), "infra");
  assert.equal(classifyResult({ outcome: "failure", entries: [WORK_FAILED] }), "ok");
  assert.equal(classifyResult({ outcome: "failure", entries: [MAX_TURNS] }), "ok");
  // 最後の結果だけを見る
  assert.equal(classifyResult({ outcome: "failure", entries: [INFRA, WORK_FAILED] }), "ok");
  assert.equal(classifyResult({ outcome: "failure", entries: [WORK_FAILED, INFRA] }), "infra");
  for (const outcome of ["cancelled", "skipped", "", undefined]) assert.equal(classifyResult({ outcome, entries: [INFRA] }), "unknown", String(outcome));
  assert.equal(classifyResult({ outcome: "failure", entries: null }), "unknown", "記録が読めない");
  assert.equal(classifyResult({ outcome: "failure", entries: [] }), "unknown", "結果が無い");
  assert.equal(classifyResult({ outcome: "failure", entries: [{ type: "system" }] }), "unknown");
  assert.equal(classifyResult({ outcome: "failure", entries: { type: "result" } }), "unknown", "配列ではない");
  assert.equal(classifyResult({ outcome: "failure", entries: [{ ...INFRA, num_turns: undefined }] }), "unknown", "値の欠け");
});

test("翌月1日0時（日本時間）: 月の途中・月末・日本時間で月が変わる境目・年末", () => {
  assert.equal(nextMonthStartJst(NOW).toISOString(), "2026-12-31T15:00:00.000Z", "12/25 → 1/1 0時（日本時間）");
  assert.equal(nextMonthStartJst(at("2026-01-31T14:59:00Z")).toISOString(), "2026-01-31T15:00:00.000Z", "1/31 23:59（日本時間）→ 2/1 0時");
  assert.equal(nextMonthStartJst(at("2026-01-31T15:00:00Z")).toISOString(), "2026-02-28T15:00:00.000Z", "日本時間で2/1 0時ちょうど → 3/1 0時");
  assert.equal(nextMonthStartJst(at("2026-12-31T16:00:00Z")).toISOString(), "2027-01-31T15:00:00.000Z", "UTCでは12月、日本時間では1/1 → 2/1");
  assert.equal(nextMonthStartJst(at("2028-02-10T00:00:00Z")).toISOString(), "2028-02-29T15:00:00.000Z", "うるう年");
  assert.equal(formatJst("2026-12-31T15:00:00.000Z"), "2027-01-01 00:00");
});

test("連続3回で開く。1回目・2回目は、開かない", () => {
  let state = { fails: 0, resumeAt: null };
  let result = reduce(state, "infra", NOW);
  assert.deepEqual([result.state.fails, result.state.resumeAt, result.opened], [1, null, false]);
  result = reduce(result.state, "infra", NOW);
  assert.deepEqual([result.state.fails, result.state.resumeAt, result.opened], [2, null, false]);
  result = reduce(result.state, "infra", NOW);
  assert.equal(result.state.fails, 3);
  assert.equal(result.state.resumeAt, "2026-12-31T15:00:00.000Z");
  assert.equal(result.opened, true);
  assert.equal(result.state.firstFailAt, NOW.toISOString());
  state = result.state;
  // 開いている間の失敗は、延長しない（再開の時刻は、そのまま）。新しく開いたとも、数えない
  result = reduce(state, "infra", at("2026-12-26T00:00:00Z"));
  assert.deepEqual([result.state.fails, result.state.resumeAt, result.opened], [4, state.resumeAt, false]);
});

test("回数の閾値は、変えられる", () => {
  assert.equal(reduce({ fails: 1 }, "infra", NOW, 2).opened, true);
  assert.equal(reduce({ fails: 0 }, "infra", NOW, 1).opened, true);
  assert.equal(reduce({ fails: 1 }, "infra", NOW, 5).opened, false);
});

test("成功で、連続が0に戻る。開いている間でも、成功なら、閉じる（実行中だった作業が、成功したとき）", () => {
  assert.deepEqual(reduce({ fails: 2, resumeAt: null }, "ok", NOW).state, { fails: 0, resumeAt: null, hold: false, firstFailAt: null, lastFailAt: null });
  assert.equal(reduce({ fails: 3, resumeAt: "2026-12-31T15:00:00.000Z" }, "ok", NOW).state.resumeAt, null);
  assert.equal(reduce({ fails: 2 }, "ok", NOW).opened, false);
});

test("判断できない結果（unknown）は、数えない。連続も、戻さない", () => {
  const state = { fails: 2, resumeAt: null, firstFailAt: "x", lastFailAt: "y" };
  const result = reduce(state, "unknown", NOW);
  assert.equal(result.state.fails, 2);
  assert.equal(result.opened, false);
});

test("再開の時刻を過ぎたら、数え直す。再開後の最初の失敗では、開かない", () => {
  const stale = { fails: 5, resumeAt: "2026-12-31T15:00:00.000Z", firstFailAt: "a", lastFailAt: "b" };
  const after = at("2027-01-01T01:00:00Z");
  const result = reduce(stale, "infra", after);
  assert.equal(result.state.fails, 1);
  assert.equal(result.state.resumeAt, null);
  assert.equal(result.opened, false);
  assert.equal(reduce(stale, "unknown", after).state.fails, 0);
  // ちょうど再開の時刻
  assert.equal(reduce(stale, "infra", at("2026-12-31T15:00:00.000Z")).state.fails, 1);
  // 再開の時刻の直前は、まだ開いている
  assert.equal(reduce(stale, "infra", at("2026-12-31T14:59:59Z")).state.fails, 6);
});

test("本文の目印: 書いたものを読み戻せる。壊れた目印・欠けた値は、読まない", () => {
  const state = { fails: 3, resumeAt: "2026-12-31T15:00:00.000Z", hold: false, firstFailAt: "2026-12-25T02:00:00.000Z", lastFailAt: "2026-12-25T02:05:00.000Z" };
  const body = renderBody(state, NOW, 3);
  assert.deepEqual(parseState(body), state);
  assert.match(body, /状態: 止まっています/);
  assert.match(body, /2027-01-01 00:00/);
  assert.match(body, /このイシューを閉じる/);
  assert.match(renderBody({ ...state, resumeAt: null }, NOW, 3), /失敗を記録中/);
  assert.match(renderBody({ ...state, resumeAt: null }, NOW, 3), /3 回に達すると/);
  for (const bad of [null, "", "<!-- claude-breaker:{ -->", "<!-- claude-breaker:{\"fails\":\"3\"} -->", "<!-- claude-breaker:{\"fails\":-1} -->", "<!-- claude-breaker:{\"fails\":1,\"resumeAt\":\"abc\"} -->", "<!-- claude-breaker:{\"fails\":1,\"resumeAt\":5} -->", "<!-- claude-breaker:[1] -->"]) {
    assert.equal(parseState(bad), null, String(bad));
  }
  assert.equal(parseState("<!-- claude-breaker:{\"fails\":1} -->").resumeAt, null, "欠けた値は、既定で補う");
});

test("手動停止（hold）は、月を跨いでも解けず、成功でも自動では解かない", () => {
  const held = { fails: 3, resumeAt: "2026-12-31T15:00:00.000Z", hold: true, firstFailAt: null, lastFailAt: null };
  const after = at("2027-02-01T00:00:00Z");
  assert.equal(isOpen(held, after), true);
  assert.equal(reduce(held, "ok", after).state.hold, true);
  assert.equal(reduce(held, "infra", after).state.fails, 3);
  const body = renderBody(held, after, 3);
  assert.match(body, /手動停止/);
  assert.match(body, /自動では再開しません/);
  assert.deepEqual(parseState(body), held);
  assert.equal(parseState('<!-- claude-breaker:{"fails":1,"hold":"yes"} -->'), null);
});
