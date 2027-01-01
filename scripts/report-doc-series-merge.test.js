"use strict";

// 分割系列（-NN）の統合の候補を出す報告スクリプトの、判定部分のテスト（#2573）。
// 固定のデータで、重みの合計と、統合できる隣り合う部を確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeSeries, MERGE_LIMIT } = require("./report-doc-series-merge.js");
const { DOC_PART_WEIGHT } = require("../site/scripts/generate.js");

const lines = (n) => Array.from({ length: n }, (_, i) => `- 項目${i + 1}`).join("\n");

test("統合の上限は、1ページの重みに、許容の5を足した値である", () => {
  assert.equal(MERGE_LIMIT, DOC_PART_WEIGHT + 5);
});

test("小さい部が隣り合っていれば、統合の候補として出る", () => {
  const result = analyzeSeries([lines(10), lines(10), lines(120)]);
  assert.equal(result.files, 3);
  assert.deepEqual(
    result.candidates.map((c) => c.at),
    [1]
  );
});

test("どの隣り合う2部も、上限を超えるなら、候補は無い", () => {
  const result = analyzeSeries([lines(70), lines(70), lines(70)]);
  assert.equal(result.files, 3);
  assert.deepEqual(result.candidates, []);
});

test("連結すると、ページ数が減る系列は、減ると報告する", () => {
  const result = analyzeSeries([lines(10), lines(10), lines(10)]);
  assert.ok(result.mergedPages < result.files);
});
