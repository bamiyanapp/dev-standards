"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { summarize } = require("./ci-budget-report.js");

function run(durationSeconds, extra = {}) {
  return { durationSeconds, conclusion: "success", runAttempt: 1, jobs: [], ...extra };
}

test("summarize: 予算内なら警告なし", () => {
  const summary = summarize([run(164), run(205), run(112)]);
  assert.equal(summary.medianSeconds, 164);
  assert.equal(summary.maxSeconds, 205);
  assert.equal(summary.medianOverBudget, false);
  assert.equal(summary.shouldFileIssue, false);
});

test("summarize: 超過が3回続いたらイシュー対象になる", () => {
  const summary = summarize([run(500), run(480), run(460), run(200)]);
  assert.equal(summary.consecutiveOverBudget, 3);
  assert.equal(summary.shouldFileIssue, true);
  const two = summarize([run(500), run(480), run(200)]);
  assert.equal(two.shouldFileIssue, false);
});

test("summarize: ジョブ別の集計とフレーク率", () => {
  const summary = summarize([
    run(200, { runAttempt: 2, jobs: [{ name: "単体", durationSeconds: 100 }] }),
    run(180, { jobs: [{ name: "単体", durationSeconds: 80 }, { name: "E2E", durationSeconds: 150 }] }),
  ]);
  assert.equal(summary.reruns, 1);
  assert.equal(summary.flakyRate, 0.5);
  assert.equal(summary.jobs[0].name, "E2E");
});
