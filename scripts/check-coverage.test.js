"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { checkThresholds, parseCoverage } = require("./check-coverage.js");

test("parseCoverage: 集計行を取り出す", () => {
  const output = "ℹ all files                 |  99.66 |    98.25 |   97.87 | ";
  assert.deepEqual(parseCoverage(output), { lines: 99.66, branches: 98.25, functions: 97.87 });
  assert.equal(parseCoverage("なし"), null);
});

test("checkThresholds: 下回ったら落とす", () => {
  const thresholds = { lines: 97, branches: 96, functions: 95 };
  assert.deepEqual(checkThresholds({ lines: 99, branches: 98, functions: 97 }, thresholds), []);
  assert.equal(checkThresholds({ lines: 90, branches: 98, functions: 97 }, thresholds).length, 1);
});
