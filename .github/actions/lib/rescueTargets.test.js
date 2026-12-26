"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { selectRescueTargets, shouldRunCanary } = require("./rescueTargets.js");

const target = {
  number: 1,
  labels: ["needs-human"],
  needsHumanAddedBy: "github-actions[bot]",
  lastFailureKind: "infrastructure",
  rescueCount: 0,
};

test("selectRescueTargets: 条件を満たすものだけを選ぶ", () => {
  const issues = [
    target,
    { ...target, number: 2, needsHumanAddedBy: "owner" },
    { ...target, number: 3, lastFailureKind: "test" },
    { ...target, number: 4, rescueCount: 3 },
    { ...target, number: 5, labels: [] },
  ];
  assert.deepEqual(selectRescueTargets(issues).map((issue) => issue.number), [1]);
});

test("shouldRunCanary: 対象か停止記録があるときだけ回す", () => {
  assert.equal(shouldRunCanary({ targets: [target], autoPaused: false }), true);
  assert.equal(shouldRunCanary({ targets: [], autoPaused: true }), true);
  assert.equal(shouldRunCanary({ targets: [], autoPaused: false }), false);
});
