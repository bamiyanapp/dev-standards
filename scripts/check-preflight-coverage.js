"use strict";

// reusable-ci.ymlのジョブと、preflightの検査項目の対応表を照合する（dev-standards#2269）。
// 対応の無いジョブ、対応表に残った余分なジョブ、実在しないpreflight項目を落とす。
// 覆えないジョブは、理由つきで対応表に書く。

const fs = require("node:fs");
const path = require("node:path");

// workflow本文から、jobs配下のジョブ名を取り出す
function jobNames(workflowText) {
  const start = workflowText.search(/^jobs:\s*$/m);
  if (start < 0) return [];
  const rest = workflowText.slice(start);
  return [...rest.matchAll(/^ {2}([a-z0-9][a-z0-9-]*):\s*$/gm)].map((match) => match[1]);
}

// coverage: { job: { preflight: [項目名] } | { uncovered: 理由 } }
// preflightItems: preflightが実行しうる項目名の一覧
function entryIssues(job, entry, preflightItems) {
  if (!entry) return [`${job}: 対応表にありません（preflight項目か、覆えない理由を書いてください）`];
  if (entry.preflight) {
    return entry.preflight
      .filter((item) => !preflightItems.includes(item))
      .map((item) => `${job}: preflight項目「${item}」が実在しません`);
  }
  return entry.uncovered ? [] : [`${job}: preflight項目か、覆えない理由のどちらかが必要です`];
}

function findCoverageIssues(jobs, coverage, preflightItems) {
  const issues = jobs.flatMap((job) => entryIssues(job, coverage[job], preflightItems));
  for (const job of Object.keys(coverage)) {
    if (!jobs.includes(job)) issues.push(`${job}: 対応表にありますが、ジョブが実在しません`);
  }
  return issues;
}

function uncoveredJobs(coverage) {
  return Object.entries(coverage)
    .filter(([, entry]) => entry.uncovered)
    .map(([job, entry]) => ({ job, reason: entry.uncovered }));
}

function loadCoverage(root = path.resolve(__dirname, "..")) {
  const coverage = JSON.parse(fs.readFileSync(path.join(root, "scripts/preflight-coverage.json"), "utf8"));
  const workflow = fs.readFileSync(path.join(root, ".github/workflows/reusable-ci.yml"), "utf8");
  return { coverage, jobs: jobNames(workflow) };
}

module.exports = { jobNames, findCoverageIssues, uncoveredJobs, loadCoverage };
