"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { compareLabels } = require("./check-labels.js");
const definition = require("../.github/labels.json");

const EXPECTED = [
  { name: "ready-for-auto", color: "0e8a16", description: "自動着手の対象" },
  { name: "needs-human", color: "d73a4a", description: "人の判断が要る" },
];

test("compareLabels: 一致すればずれなし", () => {
  assert.deepEqual(compareLabels(EXPECTED, EXPECTED), []);
});

test("compareLabels: 欠落・色違い・説明違いを出す", () => {
  const actual = [{ name: "ready-for-auto", color: "ffffff", description: "違う説明" }];
  const issues = compareLabels(EXPECTED, actual);
  assert.equal(issues.length, 3);
  assert.match(issues.join("\n"), /色が違います/);
  assert.match(issues.join("\n"), /needs-human: ありません/);
});

test("正の定義に、運用に効くラベルが揃っている", () => {
  const names = definition.labels.map((label) => label.name);
  for (const name of ["ready-for-auto", "auto-running", "needs-human", "auto-breaker", "priority: high", "risk: high"]) {
    assert.ok(names.includes(name), name);
  }
});
