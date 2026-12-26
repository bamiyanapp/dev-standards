"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { classify, issueNumberOf, renderMarkdown } = require("./pending-patches.js");

test("issueNumberOf: ファイル名から番号を取り出す", () => {
  assert.equal(issueNumberOf("2278.patch"), 2278);
  assert.equal(issueNumberOf("memo.patch"), null);
});

test("classify: 当たる・当たらない・イシューが閉じている、の3通り", () => {
  const rows = classify(
    [
      { file: "1.patch", issue: 1, applies: true },
      { file: "2.patch", issue: 2, applies: false },
      { file: "3.patch", issue: 3, applies: true },
    ],
    { 1: "open", 2: "open", 3: "closed" },
  );
  assert.deepEqual(rows[0].warnings, []);
  assert.match(rows[1].warnings[0], /当たらない/);
  assert.match(rows[2].warnings[0], /閉じている/);
  assert.match(renderMarkdown(rows), /\| 1\.patch \| #1（open） \| 当たる \| なし \|/);
});
