"use strict";

// 作業中の印（auto-running）の、外し忘れを直す処理の検査（#2704）。GitHubの代わりに、メモリ上のデータを使う。

const test = require("node:test");
const assert = require("node:assert/strict");
const { countStarted, findStale, hasActiveRun, referencedIssues, release, sweep } = require("./claude-running-sweep.js");

const NOW = new Date("2027-01-01T06:00:00Z");
const ago = (hours) => new Date(NOW.getTime() - hours * 3600 * 1000).toISOString();
const issue = (number, hours, extra = {}) => ({ number, updated_at: ago(hours), labels: [{ name: "auto-running" }], ...extra });
const BOT = "github-actions[bot]";
const labeled = (actor, at, extra = {}) => ({ event: "labeled", label: { name: "auto-running" }, created_at: at, actor: { login: actor }, ...extra });

test("countStarted: 自動着手のworkflow（github-actions[bot]）が付けた件数だけを、数える", () => {
  const since = "2026-12-31T15:00:00Z";
  const events = [
    labeled(BOT, "2027-01-01T01:00:00Z"),
    labeled("bamiyanapp", "2027-01-01T01:35:00Z"),
    labeled(BOT, "2026-12-31T14:59:59Z"),
    { ...labeled(BOT, "2027-01-01T02:00:00Z"), label: { name: "ready-for-auto" } },
    { ...labeled(BOT, "2027-01-01T03:00:00Z"), event: "unlabeled" },
  ];
  assert.equal(countStarted(events, since), 1);
  assert.equal(countStarted(events, since, "bamiyanapp"), 1, "数える相手は、指定できる");
});

test("hasActiveRun: 動いている着手・修正の実行があれば、真。repick自身と、完了した実行は、数えない", () => {
  const run = (path, status, id = 1) => ({ id, path, status });
  assert.equal(hasActiveRun([run(".github/workflows/claude-pickup.yml", "in_progress")]), true);
  assert.equal(hasActiveRun([run(".github/workflows/claude-pr-watch.yml", "queued")]), true);
  assert.equal(hasActiveRun([run(".github/workflows/claude-pickup.yml", "completed")]), false);
  assert.equal(hasActiveRun([run(".github/workflows/claude-repick.yml", "in_progress")]), false, "repick自身は、数えない");
  assert.equal(hasActiveRun([run(".github/workflows/ci.yml", "in_progress")]), false, "claude以外は、数えない");
  assert.equal(hasActiveRun([run(".github/workflows/claude-pickup.yml", "in_progress", 77)], { excludeRunId: "77" }), false);
});

test("referencedIssues: 開いているPRの、題名と本文に出てくる番号を集める", () => {
  const set = referencedIssues([{ title: "fix: a (#12)", body: "Refs #34\nCloses #56" }, { title: "x", body: null }]);
  assert.deepEqual([...set].sort(), [12, 34, 56]);
});

test("findStale: 実行も、開いているPRも無く、2時間以上更新が無いものだけを、返す", () => {
  const issues = [issue(1, 3), issue(2, 1.9), issue(3, 5), issue(4, 9, { labels: [{ name: "bug" }] }), issue(5, 9, { pull_request: {} })];
  const prs = [{ title: "feat: x", body: "Refs #3" }];
  assert.deepEqual(findStale({ issues, prs, runs: [], now: NOW }), [1], "#2は2時間未満、#3はPRあり、#4は印なし、#5はPR");
});

test("findStale: 動いている実行があれば、何も外さない（作業の途中かもしれない）", () => {
  const runs = [{ id: 9, path: ".github/workflows/claude-pickup.yml", status: "in_progress" }];
  assert.deepEqual(findStale({ issues: [issue(1, 9)], prs: [], runs, now: NOW }), []);
});

test("findStale: 2時間ちょうどは、外す。時間は、指定できる", () => {
  assert.deepEqual(findStale({ issues: [issue(1, 2)], prs: [], runs: [], now: NOW }), [1]);
  assert.deepEqual(findStale({ issues: [issue(1, 2)], prs: [], runs: [], now: NOW, idleHours: 3 }), []);
});

function fakeGh({ issues = [], prs = [], runs = [], failOn = "" } = {}) {
  const calls = [];
  const gh = (args, token) => {
    calls.push({ args, token });
    const joined = args.join(" ");
    if (failOn && joined.includes(failOn)) throw new Error("gh failed");
    if (joined.includes("issues?state=open&labels=auto-running")) return JSON.stringify(issues);
    if (joined.includes("pulls?state=open")) return JSON.stringify(prs);
    if (joined.includes("actions/runs?status=")) return JSON.stringify({ workflow_runs: runs.filter((r) => joined.includes(`status=${r.status}`)) });
    return "";
  };
  return { gh, calls };
}

test("sweep: 外したら、理由をコメントする。書き込みには、書き込み用のトークンを使う", () => {
  const { gh, calls } = fakeGh({ issues: [issue(7, 5)] });
  const released = sweep({ repo: "o/r", gh, now: NOW, writeToken: "WRITE", runId: "1" });
  assert.deepEqual(released, [7]);
  const writes = calls.filter((c) => c.args.includes("DELETE") || c.args.includes("POST"));
  assert.equal(writes.length, 2);
  assert.ok(writes.every((c) => c.token === "WRITE"), "書き込みは、書き込み用のトークン");
  assert.match(writes[0].args.join(" "), /issues\/7\/labels\/auto-running/);
  assert.match(writes[1].args.join(" "), /body=.*2時間以上/);
  assert.ok(calls.filter((c) => !writes.includes(c)).every((c) => c.token === undefined), "読み取りは、既定のトークン");
});

test("sweep: 書き込み用のトークンが無いときは、外さない（対象だけを返す）", () => {
  const { gh, calls } = fakeGh({ issues: [issue(7, 5)] });
  assert.deepEqual(sweep({ repo: "o/r", gh, now: NOW, writeToken: "" }), [7]);
  assert.equal(calls.filter((c) => c.args.includes("DELETE")).length, 0);
});

test("sweep: 動いている実行があれば、何も外さない", () => {
  const runs = [{ id: 2, path: ".github/workflows/claude-pickup.yml", status: "in_progress" }];
  const { gh, calls } = fakeGh({ issues: [issue(7, 5)], runs });
  assert.deepEqual(sweep({ repo: "o/r", gh, now: NOW, writeToken: "WRITE", runId: "1" }), []);
  assert.equal(calls.filter((c) => c.args.includes("DELETE")).length, 0);
});

test("release: コメントに失敗しても、印は外れたままにする。印の削除に失敗したら、コメントしない", () => {
  const noComment = fakeGh({ failOn: "/comments" });
  assert.doesNotThrow(() => release({ repo: "o/r", number: 3, gh: noComment.gh, token: "W", idleHours: 2 }));
  const noDelete = fakeGh({ failOn: "DELETE" });
  assert.throws(() => release({ repo: "o/r", number: 3, gh: noDelete.gh, token: "W", idleHours: 2 }));
  assert.equal(noDelete.calls.filter((c) => c.args.join(" ").includes("/comments")).length, 0);
});
