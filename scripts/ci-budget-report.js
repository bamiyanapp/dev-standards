#!/usr/bin/env node
"use strict";

// CIの所要時間の予算と、フレークの件数を集計する（dev-standards#2264）。
// 予算の初期値は、集約ゲートの中央値300秒・最大450秒である。
// 実測（ci.yml成功40件）では、中央値164秒・最大205秒だった。
// 予算を超えたら、まず警告に留める。
// 3回続けて超えたら、イシューを立てる（通知の設計）。
// 実行は、定期ワークフローが担う。
//
// 使い方:
//   node scripts/ci-budget-report.js --repo <owner/repo> [--workflow ci.yml]
//   node scripts/ci-budget-report.js --input runs.json

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

const BUDGET = { medianSeconds: 300, maxSeconds: 450, consecutiveLimit: 3 };

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// runs: [{ durationSeconds, conclusion, runAttempt, jobs: [{ name, durationSeconds }] }]
// 新しい順に並んでいるものとする
function summarize(runs, budget = BUDGET) {
  const durations = runs.map((run) => run.durationSeconds).filter((value) => value > 0);
  const jobDurations = new Map();
  for (const run of runs) {
    for (const job of run.jobs || []) {
      if (!jobDurations.has(job.name)) jobDurations.set(job.name, []);
      jobDurations.get(job.name).push(job.durationSeconds);
    }
  }
  const jobs = [...jobDurations]
    .map(([name, values]) => ({ name, medianSeconds: median(values), maxSeconds: Math.max(...values) }))
    .sort((a, b) => b.medianSeconds - a.medianSeconds);
  const reruns = runs.filter((run) => (run.runAttempt || 1) > 1).length;
  const overBudget = (run) => run.durationSeconds > budget.maxSeconds;
  let consecutive = 0;
  for (const run of runs) {
    if (!overBudget(run)) break;
    consecutive++;
  }
  return {
    count: runs.length,
    medianSeconds: durations.length ? median(durations) : 0,
    maxSeconds: durations.length ? Math.max(...durations) : 0,
    jobs,
    reruns,
    flakyRate: runs.length ? reruns / runs.length : 0,
    medianOverBudget: durations.length > 0 && median(durations) > budget.medianSeconds,
    consecutiveOverBudget: consecutive,
    shouldFileIssue: consecutive >= budget.consecutiveLimit,
  };
}

// 実行100件分の全項目は、既定の1MBの上限を超える（ENOBUFS）。使う項目だけに絞り、上限も広げる。
const RUN_FIELDS = "{updated_at,run_started_at,created_at,conclusion,run_attempt}";
const MAX_BUFFER = 64 * 1024 * 1024;

function fetchRuns(repo, workflow, exec = execFileSync) {
  const out = exec(
    "gh",
    ["api", `repos/${repo}/actions/workflows/${workflow}/runs?per_page=100`, "--jq", `[.workflow_runs[] | ${RUN_FIELDS}]`],
    { encoding: "utf8", maxBuffer: MAX_BUFFER, stdio: ["ignore", "pipe", "pipe"] },
  );
  return JSON.parse(out).map((run) => ({
    durationSeconds: Math.round((Date.parse(run.updated_at) - Date.parse(run.run_started_at || run.created_at)) / 1000),
    conclusion: run.conclusion,
    runAttempt: run.run_attempt,
    jobs: [],
  }));
}

function main(argv) {
  const inputIndex = argv.indexOf("--input");
  const repoIndex = argv.indexOf("--repo");
  const workflowIndex = argv.indexOf("--workflow");
  const workflow = workflowIndex >= 0 ? argv[workflowIndex + 1] : "ci.yml";
  const runs =
    inputIndex >= 0
      ? JSON.parse(fs.readFileSync(argv[inputIndex + 1], "utf8"))
      : fetchRuns(argv[repoIndex + 1] || "bamiyanapp/dev-standards", workflow);
  const summary = summarize(runs);
  console.log(`直近${summary.count}件: 中央値${summary.medianSeconds}秒、最大${summary.maxSeconds}秒`);
  console.log(`予算: 中央値${BUDGET.medianSeconds}秒、最大${BUDGET.maxSeconds}秒`);
  console.log(`再実行は${summary.reruns}件（フレーク率${(summary.flakyRate * 100).toFixed(1)}%）`);
  for (const job of summary.jobs.slice(0, 10)) {
    console.log(`- ${job.name}: 中央値${job.medianSeconds}秒、最大${job.maxSeconds}秒`);
  }
  if (summary.shouldFileIssue) {
    console.log(`警告: 予算超過が${summary.consecutiveOverBudget}回続いています。イシューを立ててください`);
    process.exitCode = 1;
  } else if (summary.medianOverBudget || summary.consecutiveOverBudget > 0) {
    console.log("警告: 予算を超えています");
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { BUDGET, MAX_BUFFER, median, summarize, fetchRuns };
