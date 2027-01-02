"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { compareLabels, formatReport } = require("./check-labels.js");
const definition = require("../.github/labels.json");

const EXPECTED = [
  { name: "ready-for-auto", color: "0e8a16", description: "自動着手の対象" },
  { name: "needs-human", color: "d73a4a", description: "人の判断が要る" },
];
const [READY, NEEDS_HUMAN] = EXPECTED;

test("compareLabels: 一致すれば、ずれも余分もない", () => {
  assert.deepEqual(compareLabels(EXPECTED, EXPECTED), { issues: [], extras: [] });
});

test("compareLabels: 正に無い名前のラベルを、余分として出す", () => {
  const actual = [...EXPECTED, { name: "needs_human", color: "d73a4a", description: "人の判断が要る" }];
  assert.deepEqual(compareLabels(EXPECTED, actual), { issues: [], extras: ["needs_human"] });
});

test("compareLabels: 欠落を出す", () => {
  assert.deepEqual(compareLabels(EXPECTED, [READY]), { issues: ["needs-human: ありません"], extras: [] });
});

test("compareLabels: 色違いを出す", () => {
  const actual = [{ ...READY, color: "ffffff" }, NEEDS_HUMAN];
  assert.deepEqual(compareLabels(EXPECTED, actual), {
    issues: ["ready-for-auto: 色が違います（正: 0e8a16、実際: ffffff）"],
    extras: [],
  });
});

test("compareLabels: 説明違いを出す", () => {
  const actual = [{ ...READY, description: null }, NEEDS_HUMAN];
  assert.deepEqual(compareLabels(EXPECTED, actual), {
    issues: ["ready-for-auto: 説明が違います（正: 自動着手の対象、実際: なし）"],
    extras: [],
  });
});

test("formatReport: ずれと余分の件数を出し、余分は欠落と分けて並べる", () => {
  const lines = formatReport("o/r", { issues: ["needs-human: ありません"], extras: ["needs_human"] });
  assert.deepEqual(lines, [
    "o/r: 1件のずれ、余分1件",
    "- needs-human: ありません",
    "余分（正に無い名前。名前違いの疑い）:",
    "- needs_human",
  ]);
});

test("formatReport: ずれも余分もなければ、0件と出す", () => {
  assert.deepEqual(formatReport("o/r", { issues: [], extras: [] }), ["o/r: ずれはありません、余分0件"]);
});

test("正の定義に、運用に効くラベルが揃っている", () => {
  const names = definition.labels.map((label) => label.name);
  for (const name of [
    "ready-for-auto",
    "auto-running",
    "needs-human",
    "provisional",
    "auto-breaker",
    "verify-only",
    "non-dev",
    "blocked",
    "scope-approved",
    "priority: high",
    "risk: high",
  ]) {
    assert.ok(names.includes(name), name);
  }
});
