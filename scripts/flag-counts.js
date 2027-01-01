#!/usr/bin/env node
"use strict";

// 協業の完了報告に付ける、着手フラグ別の件数表を、Markdownで出す（#2601）。
// 使い方: node scripts/flag-counts.js <owner/repo> [<owner/repo>]
// 最初のリポジトリが「プロダクト」（作業しているリポジトリ）、2番目が「開発共通」。1つだけなら、その列だけを出す。
// 開いているイシュー（PRは除く）のラベルを数える。ghが使えないときは、GITHUB_TOKENでRESTを呼ぶ。

const { execFileSync } = require("node:child_process");

const COMMON_REPO = "bamiyanapp/dev-standards";
const USAGE = "使い方: node scripts/flag-counts.js <owner/repo> [<owner/repo>]";

// 表の行の順。category: イシューを分ける区分のラベル（どれも無いイシューが「ラベルなし」）
const FLAGS = [
  { label: "ready-for-auto", note: "着手フラグ", category: true },
  { label: "auto-running", note: "着手中", category: true },
  { label: "local-llm-ok", note: "ローカルLLM可", category: true },
  { label: "verify-only", note: "確認待ち", category: true },
  { label: "non-dev", note: "開発以外", category: true },
  { label: "blocked", note: "依存待ち", category: true },
  { label: "needs-human", note: "要判断", category: true },
  { label: "provisional", note: "仮決定", category: false },
  { label: "auto-breaker", note: "ブレーカー記録", category: false },
];
const CATEGORY_LABELS = FLAGS.filter((flag) => flag.category).map((flag) => flag.label);

const labelsOf = (issue) => issue.labels.map((label) => label.name);

// 自動で管理されるイシューは、区分に分けないため、「ラベルなし」に数えない
const isManaged = (issue) => labelsOf(issue).includes("auto-breaker") || issue.title === "Dependency Dashboard";

function countIssues(items) {
  const issues = items.filter((item) => !item.pull_request);
  const byLabel = Object.fromEntries(FLAGS.map(({ label }) => [label, issues.filter((issue) => labelsOf(issue).includes(label)).length]));
  const unlabeled = issues.filter((issue) => !isManaged(issue) && !labelsOf(issue).some((name) => CATEGORY_LABELS.includes(name))).length;
  return { byLabel, unlabeled, total: issues.length };
}

// columns: [{ heading, counts }]。最初の列が、作業しているリポジトリ
function buildReport(columns) {
  const withSum = columns.length > 1;
  const row = (head, pick, mark = "") => {
    const values = columns.map(({ counts }) => pick(counts));
    if (withSum) values.push(values.reduce((sum, value) => sum + value, 0));
    const cells = [head, ...values].map((cell) => mark + cell + mark);
    return `| ${cells.join(" | ")} |`;
  };
  const headings = ["フラグ", ...columns.map((column) => column.heading), ...(withSum ? ["合計"] : [])];
  const { byLabel, unlabeled } = columns[0].counts;
  const judge = byLabel["needs-human"] === 0 && unlabeled === 0 ? "達成" : "未達";
  return [
    `| ${headings.join(" | ")} |`,
    `|${headings.map(() => "---").join("|")}|`,
    ...FLAGS.map(({ label, note }) => row(`\`${label}\`（${note}）`, (counts) => counts.byLabel[label])),
    row("ラベルなし（除外を除く）", (counts) => counts.unlabeled),
    row("フラグ合計", (counts) => Object.values(counts.byLabel).reduce((sum, value) => sum + value, 0), "**"),
    row("オープン総数", (counts) => counts.total),
    "",
    `ゴール: 要判断 ${byLabel["needs-human"]}件（目標0）／ラベルなし ${unlabeled}件（目標0）→ ${judge}`,
  ].join("\n");
}

const defaultGh = (args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });

// 全ページを、1行1件で受け取る（ghの版による、ページの結合のしかたの違いを避ける）
function fetchWithGh(path, gh) {
  const jq = ".[] | {title, labels: [.labels[] | {name}], pull_request}";
  const output = gh(["api", path, "--paginate", "--jq", jq]);
  return output.split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

// Linkヘッダーから、次のページのURLを取り出す。無ければ、undefined
function nextPageUrl(link) {
  const next = (link ?? "").split(",").find((part) => part.includes('rel="next"'));
  return next?.slice(next.indexOf("<") + 1, next.indexOf(">"));
}

async function fetchWithToken(path, token, fetchImpl) {
  const items = [];
  let url = `https://api.github.com/${path}`;
  while (url) {
    const response = await fetchImpl(url, { headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`イシューの取得に失敗しました（HTTP ${response.status}）: ${path}`);
    items.push(...(await response.json()));
    url = nextPageUrl(response.headers.get("link"));
  }
  return items;
}

async function fetchIssues(repo, { gh = defaultGh, env = process.env, fetchImpl = fetch } = {}) {
  const path = `repos/${repo}/issues?state=open&per_page=100`;
  try {
    return fetchWithGh(path, gh);
  } catch (error) {
    if (!env.GITHUB_TOKEN) throw error;
    return fetchWithToken(path, env.GITHUB_TOKEN, fetchImpl);
  }
}

// deps.fetchIssues: 取得の部分（テストで差し替える）
async function run(repos, deps = {}) {
  const fetcher = deps.fetchIssues ?? fetchIssues;
  if (repos.length < 1 || repos.length > 2 || !repos.every((repo) => /^[\w.-]+\/[\w.-]+$/.test(repo))) throw new Error(USAGE);
  const columns = [];
  for (const [index, repo] of repos.entries()) {
    // dev-standards自身で作業しているときは、1列だけでも「開発共通」と出す
    const heading = index === 1 || repo === COMMON_REPO ? "開発共通" : "プロダクト";
    columns.push({ heading, counts: countIssues(await fetcher(repo)) });
  }
  return buildReport(columns);
}

if (require.main === module) {
  run(process.argv.slice(2)).then(
    (report) => console.log(report),
    (error) => {
      console.error(error.message);
      process.exitCode = 1;
    },
  );
}

module.exports = { FLAGS, countIssues, fetchIssues, run };
