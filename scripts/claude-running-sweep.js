#!/usr/bin/env node
"use strict";

// 作業中の印（auto-running）の、外し忘れを直す（#2704）。
// 印を外す処理は、自動着手の finish job にしかなく、別のエージェントが付けた印は、外されずに残る。
// 残ると、自動着手は、他のイシューを拾わない（同時に動かすのは1件）。
//
// 外すのは、次のすべてに当たる印だけである。
//   - 自動着手・CI失敗修正の実行が、動いていない（repick自身は、数えない）
//   - 開いているPRの題名・本文に、そのイシューの番号が無い
//   - 最後の更新から、IDLE_HOURS（既定2）時間以上たっている
// 外したら、イシューにコメントを残す（あとから、経緯を追えるように）。
//
// 使い方（reusable-claude-repick.yml から）:
//   REPO=o/r GH_TOKEN=... WRITE_TOKEN=... RUN_ID=... node claude-running-sweep.js
// WRITE_TOKEN（PAT）が無いときは、外さず、対象を出すだけにする。失敗しても、終了コードは 0 にする（付け直しを止めない）。

const { execFileSync } = require("node:child_process");

const BOT = "github-actions[bot]";
const LABEL = "auto-running";
const DEFAULT_IDLE_HOURS = 2;
const ACTIVE_STATUSES = ["in_progress", "queued", "waiting", "pending"];

// 1日の件数は、自動着手のworkflow（github-actions[bot]）が付けたものだけを数える。
// 手で付けた印は、費用のかかる着手ではないため、上限の件数に入れない
function countStarted(events, since, actor = BOT) {
  return events.filter(
    (event) => event.event === "labeled" && event.label?.name === LABEL && event.created_at >= since && event.actor?.login === actor,
  ).length;
}

const isClaudeRun = (run) => /claude/i.test(run.path ?? run.name ?? "") && !/repick/i.test(run.path ?? run.name ?? "");

function hasActiveRun(runs, { excludeRunId } = {}) {
  return runs.some((run) => ACTIVE_STATUSES.includes(run.status) && String(run.id) !== String(excludeRunId ?? "") && isClaudeRun(run));
}

// 開いているPRの題名・本文に出てくる番号。広く拾う（迷うときは、外さない側に倒す）
function referencedIssues(prs) {
  const numbers = new Set();
  for (const pr of prs) {
    for (const match of `${pr.title ?? ""}\n${pr.body ?? ""}`.matchAll(/#(\d+)/g)) numbers.add(Number(match[1]));
  }
  return numbers;
}

function findStale({ issues, prs, runs, now, idleHours = DEFAULT_IDLE_HOURS, excludeRunId }) {
  if (hasActiveRun(runs, { excludeRunId })) return [];
  const mentioned = referencedIssues(prs);
  const cutoff = now.getTime() - idleHours * 3600 * 1000;
  return issues
    .filter((issue) => !issue.pull_request && issue.labels.some((label) => label.name === LABEL))
    .filter((issue) => !mentioned.has(issue.number) && new Date(issue.updated_at).getTime() <= cutoff)
    .map((issue) => issue.number);
}

const defaultGh = (args, token) =>
  execFileSync("gh", args, { encoding: "utf8", env: token ? { ...process.env, GH_TOKEN: token } : process.env });

function release({ repo, number, gh, token, idleHours }) {
  gh(["api", "-X", "DELETE", `repos/${repo}/issues/${number}/labels/${LABEL}`, "--silent"], token);
  const body =
    `作業中の印（${LABEL}）が、${idleHours}時間以上、残っていました。` +
    "自動着手の実行も、開いているPRも無いため、外しました（外し忘れの自動修正。#2704）。" +
    "作業が続いているときは、付け直してください。";
  try {
    gh(["api", "-X", "POST", `repos/${repo}/issues/${number}/comments`, "--silent", "-f", `body=${body}`], token);
  } catch (error) {
    console.log(`::warning::コメントに失敗しました（印は、外しました）: ${String(error.message).split("\n")[0]}`);
  }
}

function sweep({ repo, gh = defaultGh, now = new Date(), writeToken = "", runId = "", idleHours = DEFAULT_IDLE_HOURS }) {
  const read = (path) => JSON.parse(gh(["api", `repos/${repo}/${path}`]));
  const runs = ACTIVE_STATUSES.flatMap((status) => read(`actions/runs?status=${status}&per_page=50`).workflow_runs ?? []);
  const issues = read(`issues?state=open&labels=${LABEL}&per_page=30`);
  const prs = read("pulls?state=open&per_page=50");
  const stale = findStale({ issues, prs, runs, now, idleHours, excludeRunId: runId });
  if (writeToken) for (const number of stale) release({ repo, number, gh, token: writeToken, idleHours });
  return stale;
}

function main(env = process.env) {
  try {
    const idle = Number(env.IDLE_HOURS);
    const idleHours = Number.isFinite(idle) && idle > 0 ? idle : DEFAULT_IDLE_HOURS;
    const stale = sweep({ repo: env.REPO, writeToken: env.WRITE_TOKEN ?? "", runId: env.RUN_ID ?? "", idleHours });
    const verb = env.WRITE_TOKEN ? "外しました" : "外す対象です（書き込み用のトークンが無いため、外していません）";
    const names = stale.map((n) => "#" + n).join("・");
    const line = stale.length ? `作業中の印の外し忘れ: ${names} を${verb}` : "作業中の印の外し忘れは、ありません";
    console.log(line);
    if (env.GITHUB_STEP_SUMMARY) require("node:fs").appendFileSync(env.GITHUB_STEP_SUMMARY, `${line}\n`);
  } catch (error) {
    console.log(`::warning::作業中の印の確認に失敗しました（付け直しは続けます）: ${String(error.message).split("\n")[0]}`);
  }
}

if (require.main === module) main();

module.exports = { BOT, countStarted, findStale, hasActiveRun, referencedIssues, release, sweep };
