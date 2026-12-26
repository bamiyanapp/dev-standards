"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { findCoverageIssues, jobNames, loadCoverage, uncoveredJobs } = require("./check-preflight-coverage.js");
const { checksFor } = require("./preflight.js");

test("jobNames: jobs配下のジョブ名を取り出す", () => {
  const text = "name: CI\njobs:\n  build:\n    runs-on: ubuntu-latest\n  test:\n    needs: build\n";
  assert.deepEqual(jobNames(text), ["build", "test"]);
});

test("findCoverageIssues: 対応漏れ・余分・実在しない項目を落とす", () => {
  const coverage = {
    build: { preflight: ["validate"] },
    gone: { uncovered: "理由" },
    broken: { preflight: ["無い項目"] },
  };
  const issues = findCoverageIssues(["build", "broken", "missing"], coverage, ["validate"]);
  assert.equal(issues.length, 3);
});

test("実際の対応表が、reusable-ci.ymlの全ジョブを覆っている", () => {
  const { coverage, jobs } = loadCoverage();
  assert.equal(jobs.length, 32);
  const items = checksFor([]).map(([name]) => name);
  assert.deepEqual(findCoverageIssues(jobs, coverage, items), []);
  assert.ok(uncoveredJobs(coverage).length > 0);
});
