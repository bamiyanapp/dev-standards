#!/usr/bin/env node
"use strict";

// 状況の要約を、固定の1イシュー（ラベル status-digest）の本文へ、1日1回まとめる（#2542・#2540の案F）。
// 参照側は、.github/actions/status-digest から使う（#2586）。対象は、呼び出し元のリポジトリである。
// 新しいセッションが、状態を調べ直さずに済む。利用者がスマホで全体を見るときにも使う。AIは使わない。
// 載せる内容: 開いているPR・止まっているもの・利用者の返事待ち・自動着手の候補の数・直近24時間のバッチの結果。
// 軽量LLMへ回せる候補の一覧（#2680）は、本文ではなく、実行の記録（Job Summary）へ出す。
// この一覧は dev-standards 向けで、環境変数 DIGEST_LOCAL_LLM_REPORT=false で外せる。
// 書き換えるのは本文だけ（コメントは足さない）。更新時刻の行を除いて前回と同じなら、書き換えない。
// 本文に @ から始まる語を書かない（メンションと、@claude の起動を避ける）。一覧は30件で切る。

const { execFileSync } = require("node:child_process");

const DIGEST_LABEL = "status-digest";
const DIGEST_TITLE = "状況の要約（自動更新）";
const LABEL_COLOR = "5319e7";
const LABEL_DESCRIPTION = "状況の要約（1日1回、自動で書き換わる固定のイシュー）";
const MAX_ROWS = 30;
const TITLE_MAX = 70;
const MANUAL_MERGE_MARK = "auto-merge-manual-review";
const STAMP_PREFIX = "更新: ";
const WORKFLOWS = ["claude-pickup", "claude-pr-watch", "local-llm-on-label"];
const PRIORITIES = ["high", "medium", "low", "なし"];
const CI_TEXT = { success: "成功", failure: "失敗", pending: "実行中", none: "なし" };

const jst = (date) => new Date(date.getTime() + 9 * 3600_000).toISOString();
const stampOf = (date) => `${jst(date).slice(0, 10)} ${jst(date).slice(11, 16)}`;

// 表と一覧を壊さず、メンションにもならないように、題名を整える
function cleanTitle(title) {
  const text = String(title ?? "").replace(/@/g, "").replace(/[\r\n]+/g, " ").replace(/\|/g, "/").trim();
  return text.length > TITLE_MAX ? `${text.slice(0, TITLE_MAX)}…` : text;
}

const has = (issue, label) => issue.labels.includes(label);

function section(heading, lines, total = lines.length) {
  const shown = lines.slice(0, MAX_ROWS);
  const more = total > shown.length ? [`- 他 ${total - shown.length} 件`] : [];
  return [heading, "", ...(shown.length ? [...shown, ...more] : ["なし"]), ""];
}

const issueLine = (issue, labels) => `- #${issue.number} ${cleanTitle(issue.title)}（${labels.filter((name) => has(issue, name)).join("・")}）`;
const byNumber = (a, b) => a.number - b.number;

function prTable(prs) {
  const rows = [...prs].sort(byNumber).map((pr) => {
    const updated = new Date(pr.updatedAt);
    const when = Number.isNaN(updated.getTime()) ? "-" : `${jst(updated).slice(5, 10)} ${jst(updated).slice(11, 16)}`;
    return `| #${pr.number} | ${cleanTitle(pr.title)} | ${CI_TEXT[pr.ci] ?? "なし"} | ${pr.manualMerge ? "手動マージ待ち" : "-"} | ${when} |`;
  });
  const shown = rows.slice(0, MAX_ROWS);
  if (shown.length === 0) return ["なし"];
  const more = rows.length > shown.length ? [``, `他 ${rows.length - shown.length} 件`] : [];
  return ["| PR | 題名 | CI | マージ | 更新（JST） |", "|---|---|---|---|---|", ...shown, ...more];
}

function candidateTable(issues) {
  const priorityOf = (issue) => PRIORITIES.find((name) => has(issue, `priority: ${name}`)) ?? "なし";
  const count = (priority, label) => issues.filter((issue) => has(issue, label) && priorityOf(issue) === priority).length;
  return [
    "| 重要度 | ready-for-auto | local-llm-ok |",
    "|---|---|---|",
    ...PRIORITIES.map((priority) => `| ${priority} | ${count(priority, "ready-for-auto")} | ${count(priority, "local-llm-ok")} |`),
  ];
}

function runTable(runs) {
  const row = (name) => {
    const r = runs[name] ?? { success: 0, failure: 0, running: 0, other: 0 };
    return `| ${name} | ${r.success} | ${r.failure} | ${r.running} | ${r.other} |`;
  };
  const names = Object.keys(runs);
  if (names.length === 0) return ["なし"];
  return ["| workflow | 成功 | 失敗 | 実行中 | その他 |", "|---|---|---|---|---|", ...names.map(row)];
}

function buildDigest({ now, prs, issues, runs }) {
  const stopped = issues.filter((issue) => has(issue, "auto-breaker") || has(issue, "auto-running")).sort(byNumber);
  const waiting = issues.filter((issue) => has(issue, "needs-human") || has(issue, "provisional")).sort(byNumber);
  return [
    `# ${DIGEST_TITLE.replace("（自動更新）", "")}（自動更新）`,
    "",
    `${STAMP_PREFIX}${stampOf(now)} JST。このイシューは自動で書き換わる。直接編集しない。`,
    "",
    `## 開いているPR（${prs.length}件）`,
    "",
    ...prTable(prs),
    "",
    ...section("## 止まっているもの", stopped.map((issue) => issueLine(issue, ["auto-breaker", "auto-running"])), stopped.length),
    ...section("## 利用者の返事待ち", waiting.map((issue) => issueLine(issue, ["needs-human", "provisional"])), waiting.length),
    "## 自動着手の候補の数",
    "",
    ...candidateTable(issues),
    "",
    "## 直近24時間のバッチの結果",
    "",
    ...runTable(runs),
    "",
  ].join("\n");
}

// 更新時刻の行だけが違うときは、変わっていないとみなす（履歴と通知を増やさない）
const withoutStamp = (body) =>
  String(body ?? "")
    .split("\n")
    .filter((line) => !line.startsWith(STAMP_PREFIX))
    .join("\n");
const digestChanged = (before, after) => withoutStamp(before) !== withoutStamp(after);

const defaultGh = (args) => execFileSync("gh", ["api", ...args], { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });
const parse = (text, fallback) => {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
};

function ciState(checkRuns) {
  if (checkRuns.length === 0) return "none";
  if (checkRuns.some((run) => run.status !== "completed")) return "pending";
  return checkRuns.some((run) => ["failure", "timed_out"].includes(run.conclusion)) ? "failure" : "success";
}

function countRuns(workflowRuns) {
  const counts = { success: 0, failure: 0, running: 0, other: 0 };
  for (const run of workflowRuns) {
    if (run.status !== "completed") counts.running += 1;
    else if (run.conclusion === "success") counts.success += 1;
    else if (["failure", "timed_out"].includes(run.conclusion)) counts.failure += 1;
    else counts.other += 1;
  }
  return counts;
}

// 呼び出し元に無いworkflow（404）は null にする。権限の不足などは、そのまま失敗にする
function fetchRuns(gh, path) {
  try {
    return parse(gh([path]), {}).workflow_runs ?? [];
  } catch (error) {
    if (/HTTP 404/.test(`${error.stderr ?? ""}${error.message}`)) return null;
    throw error;
  }
}

function collect({ gh = defaultGh, repo, now, workflows = WORKFLOWS }) {
  const issues = [];
  for (let page = 1; page <= 5; page += 1) {
    const items = parse(gh([`repos/${repo}/issues?state=open&per_page=100&page=${page}`]), []);
    issues.push(...items.filter((item) => !item.pull_request).map((item) => ({ number: item.number, title: item.title, body: item.body ?? "", labels: item.labels.map((l) => l.name) })));
    if (items.length < 100) break;
  }
  const pulls = parse(gh([`repos/${repo}/pulls?state=open&per_page=50`]), []);
  const prs = pulls.map((pull) => {
    const comments = parse(gh([`repos/${repo}/issues/${pull.number}/comments?per_page=100`]), []);
    const checks = parse(gh([`repos/${repo}/commits/${pull.head.sha}/check-runs?per_page=100`]), {}).check_runs ?? [];
    return {
      number: pull.number,
      title: pull.title,
      updatedAt: pull.updated_at,
      ci: ciState(checks),
      manualMerge: comments.some((comment) => String(comment.body).includes(MANUAL_MERGE_MARK)),
    };
  });
  const since = new Date(now.getTime() - 24 * 3600_000).toISOString().replace(/\.\d+Z$/, "Z");
  const runs = {};
  for (const name of workflows) {
    const found = fetchRuns(gh, `repos/${repo}/actions/workflows/${name}.yml/runs?per_page=100&created=%3E%3D${since}`);
    if (found) runs[name] = countRuns(found);
  }
  return { issues, prs, runs };
}

// 固定のイシューを探して、本文だけを書き換える。無ければ、ラベルと一緒に作る。戻り値: created / updated / unchanged
function syncDigest(body, { gh = defaultGh, repo, label = DIGEST_LABEL }) {
  const found = parse(gh([`repos/${repo}/issues?labels=${encodeURIComponent(label)}&state=open&per_page=5`]), []).filter((item) => !item.pull_request);
  if (found.length > 0) {
    const current = found[0];
    if (!digestChanged(current.body, body)) return "unchanged";
    gh(["-X", "PATCH", `repos/${repo}/issues/${current.number}`, "-f", `body=${body}`]);
    return "updated";
  }
  try {
    gh(["-X", "POST", `repos/${repo}/labels`, "-f", `name=${label}`, "-f", `color=${LABEL_COLOR}`, "-f", `description=${LABEL_DESCRIPTION}`]);
  } catch {
    // すでにあるときは、作れなくてよい
  }
  gh(["-X", "POST", `repos/${repo}/issues`, "-f", `title=${DIGEST_TITLE}`, "-f", `body=${body}`, "-f", `labels[]=${label}`]);
  return "created";
}

// 環境変数を読む。指定が無い（空の）項目は、既定の値にする
function readOptions(env) {
  const repo = env.REPO || env.GITHUB_REPOSITORY;
  if (!repo) throw new Error("REPO（owner/name）が必要です");
  const workflows = String(env.DIGEST_WORKFLOWS ?? "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((name) => name.replace(/\.yml$/, ""));
  return {
    repo,
    label: env.DIGEST_LABEL || DIGEST_LABEL,
    workflows: workflows.length > 0 ? workflows : WORKFLOWS,
    localLlmReport: env.DIGEST_LOCAL_LLM_REPORT !== "false",
  };
}

function main(env = process.env) {
  const { repo, label, workflows, localLlmReport } = readOptions(env);
  const now = new Date();
  const data = collect({ repo, now, workflows });
  const body = buildDigest({ now, ...data });
  const result = syncDigest(body, { repo, label });
  console.log(`状況の要約: ${{ created: "作成した", updated: "更新した", unchanged: "変更なし（書き換えない）" }[result]}`);
  // 候補の判定は、作業ツリー（checkout）を読む。出すときだけ読み込む
  if (localLlmReport) console.log(`\n${require("./local-llm-candidates.js").buildReport(data.issues, process.cwd())}`);
}

if (require.main === module) main();

module.exports = { DIGEST_LABEL, buildDigest, collect, digestChanged, readOptions, syncDigest };
