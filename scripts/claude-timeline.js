#!/usr/bin/env node
"use strict";

// 自動着手の、着手・PR作成・2回目以降のコミットの日時を、イシューの着手のコメントに書き足す（#2185）。
// reusable-claude-pr-watch.yml が、CIの完了のたびに使う。着手の行は、reusable-claude-pickup.yml が、目印と一緒に書く。
// 毎回、GitHubの記録から全部を作り直す。何度動いても、同じ結果になり、コメントは増えない。詳細は docs/ai-ops/auto-pickup/claude-timeline.md。

const { execFileSync } = require("node:child_process");

// reusable-claude-pickup.yml の、着手のコメントの目印と同じにする
const MARKER = "<!-- claude-timeline -->";

// 例: 2026-12-25 01:56（日本時間）
function formatJst(iso) {
  return new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
}

function renderTimeline({ startedAt, pr, commits }) {
  const events = [
    { at: startedAt, label: "着手" },
    { at: pr.created_at, label: "PR作成", note: `（#${pr.number}）` },
    ...commits.map((c, i) => ({ at: c.commit.committer.date, label: `${i + 1}回目のコミット`, note: `（${c.sha.slice(0, 7)}）` })).slice(1),
  ];
  events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const lines = events.map(({ at, label, note = "" }) => `- ${label}: ${formatJst(at)}${note}`);
  return `${MARKER}\n**作業の日時（日本時間）**\n\n${lines.join("\n")}`;
}

// 着手をやり直すと、着手のコメントは増える。PRより前の、最後のものが、そのPRの着手である。
// 他人が目印を書いても使わないよう、workflowが書いたコメントだけを見る
function findStartComment(comments, prCreatedAt) {
  return comments
    .filter((c) => c.user?.login === "github-actions[bot]" && c.body.includes(MARKER))
    .filter((c) => Date.parse(c.created_at) <= Date.parse(prCreatedAt))
    .at(-1);
}

function defaultGh(args) {
  return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function updateTimeline(env, gh = defaultGh) {
  const { REPO: repo, HEAD_BRANCH: branch, BRANCH_PREFIX: prefix } = env;
  const issue = branch.startsWith(prefix) ? /^(\d+)-/.exec(branch.slice(prefix.length))?.[1] : undefined;
  if (!issue) return `自動着手のブランチではありません（${branch}）。日時は書きません`;

  const head = encodeURIComponent(`${repo.split("/")[0]}:${branch}`);
  const [pr] = JSON.parse(gh(["api", `repos/${repo}/pulls?state=all&head=${head}&sort=created&direction=desc&per_page=1`]));
  if (!pr) return `PRがありません（${branch}）。日時は書きません`;

  // ページごとの配列が、1つの配列に入って返る
  const getAll = (path) => JSON.parse(gh(["api", `repos/${repo}/${path}?per_page=100`, "--paginate", "--slurp"])).flat();
  const comment = findStartComment(getAll(`issues/${issue}/comments`), pr.created_at);
  if (!comment) return `イシュー #${issue} に、日時の目印が付いた着手のコメントがありません。日時は書きません`;

  const commits = getAll(`pulls/${pr.number}/commits`);
  const text = comment.body.slice(0, comment.body.indexOf(MARKER));
  const body = text + renderTimeline({ startedAt: comment.created_at, pr, commits });
  if (body === comment.body) return `イシュー #${issue} の日時は、最新です`;
  gh(["api", "-X", "PATCH", `repos/${repo}/issues/comments/${comment.id}`, "--silent", "-f", `body=${body}`]);
  return `イシュー #${issue} の着手のコメントに、日時を書きました（PR #${pr.number}）`;
}

if (require.main === module) console.log(updateTimeline(process.env));

module.exports = { MARKER, findStartComment, formatJst, renderTimeline, updateTimeline };
