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
  assert.equal(jobs.length, 33);
  const items = checksFor([]).map(([name]) => name);
  assert.deepEqual(findCoverageIssues(jobs, coverage, items), []);
  assert.ok(uncoveredJobs(coverage).length > 0);
});

test("uncoveredJobs: 一部だけ覆うジョブは、覆っていない範囲も表示する（#2269）", () => {
  const coverage = {
    full: { preflight: ["validate"] },
    partial: { preflight: ["mermaid図の画像リンク"], uncovered: "描画はCIで確認する" },
    none: { uncovered: "CIで確認する" },
  };
  assert.deepEqual(uncoveredJobs(coverage).map(({ job }) => job), ["partial", "none"]);
  assert.deepEqual(findCoverageIssues(["full", "partial", "none"], coverage, ["validate", "mermaid図の画像リンク"]), []);
});

test("実際の対応表で、render-mermaid-diagramsは、画像リンクだけを覆い、描画は覆っていない（#2269）", () => {
  const { coverage } = loadCoverage();
  assert.deepEqual(coverage["render-mermaid-diagrams"].preflight, ["mermaid図の画像リンク"]);
  assert.ok(uncoveredJobs(coverage).some(({ job }) => job === "render-mermaid-diagrams"));
});
