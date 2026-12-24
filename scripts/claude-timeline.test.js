"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { MARKER, findStartComment, formatJst, renderTimeline, updateTimeline } = require("./claude-timeline.js");

const BRANCH = "claude/issue-12-20261224-1656";
const ENV = { REPO: "o/r", HEAD_BRANCH: BRANCH, BRANCH_PREFIX: "claude/issue-" };
const PR = { number: 34, created_at: "2026-12-24T17:10:00Z" };
const commit = (sha, date) => ({ sha, commit: { committer: { date } } });
const FIRST = commit("1111111aaaa", "2026-12-24T17:08:00Z");
const SECOND = commit("2222222bbbb", "2026-12-24T17:30:00Z");
const THIRD = commit("3333333cccc", "2026-12-24T18:05:00Z");
const startComment = (overrides = {}) => ({
  id: 1,
  user: { login: "github-actions[bot]" },
  created_at: "2026-12-24T16:56:10Z",
  body: `自動で着手しました（実行: https://example.com/1）。\n\n${MARKER}\n**作業の日時（日本時間）**\n\n- 着手: 2026-12-25 01:56`,
  ...overrides,
});

// ghの代わり。書き込みは、記録するだけにする
function run({ prs = [PR], comments = [startComment()], commits = [FIRST], env = ENV } = {}) {
  const writes = [];
  const reads = [];
  const gh = (args) => {
    const path = args.find((arg) => arg.startsWith("repos/"));
    if (args.includes("PATCH")) {
      writes.push({ path, body: args.at(-1).replace(/^body=/, "") });
      return "";
    }
    reads.push(path);
    if (path.includes("/pulls?")) return JSON.stringify(prs);
    // --slurp は、ページごとの配列を、1つの配列に入れて返す
    if (path.includes("/comments?")) return JSON.stringify([comments]);
    if (path.includes("/commits?")) return JSON.stringify([commits]);
    throw new Error(`想定していない呼び出し: ${args.join(" ")}`);
  };
  const message = updateTimeline(env, gh);
  return { writes, reads, message };
}

test("日時は、日本時間で、日付をまたいで表す", () => {
  assert.equal(formatJst("2026-12-24T14:59:59Z"), "2026-12-24 23:59");
  assert.equal(formatJst("2026-12-24T15:00:00Z"), "2026-12-25 00:00");
});

test("着手とPR作成の日時を、着手のコメントに書き足す。元の文は残す", () => {
  const { writes } = run();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, "repos/o/r/issues/comments/1");
  assert.equal(
    writes[0].body,
    `自動で着手しました（実行: https://example.com/1）。\n\n${MARKER}\n**作業の日時（日本時間）**\n\n- 着手: 2026-12-25 01:56\n- PR作成: 2026-12-25 02:10（#34）`,
  );
});

test("2回目以降のコミットは、1件ずつ書く。1回目は書かない", () => {
  const { writes } = run({ commits: [FIRST, SECOND, THIRD] });
  assert.match(writes[0].body, /- 2回目のコミット: 2026-12-25 02:30（2222222）\n- 3回目のコミット: 2026-12-25 03:05（3333333）$/);
  assert.doesNotMatch(writes[0].body, /1111111/);
});

test("PRを作る前の2回目のコミットは、PR作成より前に並べる", () => {
  const early = commit("2222222bbbb", "2026-12-24T17:09:00Z");
  const lines = renderTimeline({ startedAt: "2026-12-24T16:56:10Z", pr: PR, commits: [FIRST, early] }).split("\n").slice(-3);
  assert.deepEqual(lines.map((line) => line.split(":")[0]), ["- 着手", "- 2回目のコミット", "- PR作成"]);
});

test("内容が同じなら、書き込まない（CIのworkflowごとに起動するため）", () => {
  const [{ body }] = run({ commits: [FIRST, SECOND] }).writes;
  assert.equal(run({ comments: [startComment({ body })], commits: [FIRST, SECOND] }).writes.length, 0);
});

test("やり直したイシューでは、そのPRより前の、最後の着手のコメントを選ぶ", () => {
  const comments = [
    startComment({ id: 1, created_at: "2026-12-24T10:00:00Z" }),
    startComment({ id: 2, created_at: "2026-12-24T16:56:10Z" }),
    startComment({ id: 3, created_at: "2026-12-24T20:00:00Z" }),
  ];
  assert.equal(findStartComment(comments, PR.created_at).id, 2);
});

test("他人が書いた目印と、目印の無いコメントは、使わない", () => {
  const comments = [startComment({ user: { login: "someone" } }), startComment({ body: "他のイシューを自動で作業中のため、待機します" })];
  const { writes, message } = run({ comments });
  assert.equal(writes.length, 0);
  assert.match(message, /着手のコメントがありません/);
});

test("PRが無いとき、自動着手のブランチでないときは、何もしない", () => {
  assert.match(run({ prs: [] }).message, /PRがありません/);
  for (const branch of ["renovate/x", "claude/issue-abc-1", "claude/issue-12"]) {
    const { reads, writes, message } = run({ env: { ...ENV, HEAD_BRANCH: branch } });
    assert.match(message, /自動着手のブランチではありません/);
    assert.deepEqual([reads, writes], [[], []]);
  }
});

test("コメントは、イシューの番号で、PRは、ブランチで探す", () => {
  const { reads } = run();
  assert.ok(reads.some((path) => path.startsWith("repos/o/r/issues/12/comments?")));
  const head = encodeURIComponent(`o:${BRANCH}`);
  assert.ok(reads.some((path) => path.includes(`head=${head}`)));
});
