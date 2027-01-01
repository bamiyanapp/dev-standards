"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { marker } = require("./pr-watch-judge.js");
const { createSteps, isInfraFailure, selectTarget, startOfDayJst, tailLog } = require("./pr-watch-steps.js");

const SHA = "abc1234def5678";
const NOW = new Date("2026-12-24T03:00:00Z");
const bot = (body) => ({ user: { login: "github-actions[bot]" }, body });
const openPr = (over) => ({ number: 7, state: "open", head: { sha: SHA }, user: { login: "claude[bot]" }, labels: [], ...over });

// 記録のイシュー（サーキットブレーカー）。無指定なら、記録なし
const breakerIssues = (issues) => JSON.stringify(issues ?? []);

// 読み取りの呼び出し（チェック・コメント・記録のイシュー）に、偽の答えを返す。当てはまらなければ null
function readRoute(line, { checks, comments, breaker, files = [] }) {
  // PRのコミットに、ファイルがあるかの確認（ログに出たパスの候補）
  if (line.includes("/contents/")) {
    if (files.some((file) => line.includes(`/contents/${file}?ref=${SHA}`))) return "file\n";
    throw new Error("HTTP 404");
  }
  if (line.includes("labels=auto-breaker")) return breakerIssues(breaker);
  if (line.includes("/check-runs?")) {
    return JSON.stringify([{ check_runs: checks ?? [{ name: "lint", status: "completed", conclusion: "failure" }] }]);
  }
  if (line.includes("/comments?")) return JSON.stringify([comments]);
  return null;
}

// ghを偽物に差し替えて、1つの工程を動かす。書き込みの呼び出しと、出力を返す
function runStep(name, { env = {}, pr = openPr(), checks, comments = [], runs, log = "AssertionError", events = [], fail = [], breaker, files = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pr-watch-steps-"));
  const outputFile = path.join(dir, "output");
  fs.writeFileSync(outputFile, "");
  const writes = [];
  const gh = (args) => {
    const line = args.join(" ");
    if (fail.some((part) => line.includes(part))) throw new Error(`HTTP 403: ${line}`);
    if (args[0] === "run") return log;
    if (args.includes("-X")) {
      writes.push(line);
      return "";
    }
    const read = readRoute(line, { checks, comments, breaker, files });
    if (read !== null) return read;
    if (line.includes("/actions/runs?")) {
      return JSON.stringify({ workflow_runs: runs ?? [{ id: 11, name: "CI", conclusion: "failure" }, { id: 12, name: "OK", conclusion: "success" }] });
    }
    if (line.includes("/issues/events?")) return JSON.stringify(line.endsWith("page=1") ? events : []);
    if (line.includes("/pulls?")) return JSON.stringify(pr ? [pr] : []);
    if (line.endsWith("/pulls/7")) return JSON.stringify(pr);
    if (line === "api repos/o/r") return JSON.stringify({ default_branch: "main" });
    throw new Error(`想定外の呼び出し: ${line}`);
  };
  const base = {
    REPO: "o/r",
    NUMBER: "7",
    ISSUE: "5",
    HEAD_SHA: SHA,
    HEAD_BRANCH: "claude/issue-5-20261224-0000",
    BRANCH_PREFIX: "claude/issue-",
    WATCH_LABEL: "claude-watch",
    MAX_ATTEMPTS: "2",
    DAILY_LIMIT: "100",
    HAS_AUTH: "true",
    RUN_URL: "https://example.com/run",
    FAILED: "lint",
    GITHUB_OUTPUT: outputFile,
  };
  try {
    createSteps({ ...base, ...env }, gh, NOW)[name]();
    const outputs = {};
    for (const [, key, , value] of fs.readFileSync(outputFile, "utf8").matchAll(/^(\w+)<<(EOF_\S+)\n([\s\S]*?)\n\2$/gm)) {
      outputs[key] = value;
    }
    return { writes: writes.join("\n"), outputs };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const select = (over) =>
  selectTarget({ pr: openPr(), branch: "claude/issue-5-x", headSha: SHA, prefix: "claude/issue-", watchLabel: "claude-watch", ...over });

test("対象: 自動着手のPRは、見届ける。元のイシューの番号を返す", () => {
  const { watch, number, issue } = select();
  assert.deepEqual({ watch, number, issue }, { watch: true, number: 7, issue: "5" });
});

test("対象: Renovate・人のPRと、ブランチ名だけをまねたPRは、見届けない", () => {
  assert.equal(select({ branch: "renovate/foo", pr: openPr({ user: { login: "renovate[bot]" } }) }).watch, false);
  assert.equal(select({ branch: "feat/foo", pr: openPr({ user: { login: "someone" } }) }).watch, false);
  assert.equal(select({ pr: openPr({ user: { login: "someone" } }) }).watch, false);
});

test("対象: 目印のラベルが付いた人のPRは、見届ける（元のイシューは、無い）", () => {
  const pr = openPr({ user: { login: "someone" }, labels: [{ name: "claude-watch" }] });
  const { watch, issue } = select({ branch: "feat/foo", pr });
  assert.deepEqual({ watch, issue }, { watch: true, issue: "" });
});

test("対象: PRが無い、または新しいコミットがあるときは、見届けない", () => {
  assert.equal(select({ pr: undefined }).watch, false);
  assert.equal(select({ headSha: "0000000" }).watch, false);
});

test("target: 結果を、出力へ書く", () => {
  assert.deepEqual(runStep("target").outputs, { watch: "true", number: "7", issue: "5" });
  assert.equal(runStep("target", { pr: null }).outputs.watch, "false");
});

test("インフラ起因: ネットワーク・権限の失敗だけを、見分ける", () => {
  for (const log of ["npm error code ECONNRESET", "curl: (6) Could not resolve host: x", "HTTP 403: Resource not accessible by integration"]) {
    assert.equal(isInfraFailure(log), true, log);
  }
  for (const log of ["", "AssertionError: 1 !== 2", "connect ECONNREFUSED 127.0.0.1:3000"]) {
    assert.equal(isInfraFailure(log), false, log);
  }
  // 途中の再試行で出ただけなら、インフラ起因にしない
  assert.equal(isInfraFailure(`ECONNRESET\n${"line\n".repeat(60)}AssertionError`), false);
});

test("ログ: 末尾の200行だけを残し、色の指定を除き、大きさを抑える", () => {
  const colored = Array.from({ length: 300 }, (_, i) => `\u001b[31mline${i}\u001b[0m\n`).join("");
  const lines = tailLog(colored).split("\n");
  assert.equal(lines.length, 200);
  assert.deepEqual([lines[0], lines.at(-1)], ["line100", "line299"]);
  const short = tailLog("あ".repeat(100), 31);
  assert.equal(short, "あ".repeat(10));
});

test("本日の開始は、日本時間の0時である", () => {
  assert.equal(startOfDayJst(new Date("2026-12-24T15:30:00Z")).toISOString(), "2026-12-24T15:00:00.000Z");
  assert.equal(startOfDayJst(new Date("2026-12-24T14:30:00Z")).toISOString(), "2026-12-23T15:00:00.000Z");
});

test("prepare: 直すときは、目印と auto-running を付け、ログを渡し、Job Summaryに元と渡したバイト数を出す", (t) => {
  const printed = [];
  t.mock.method(console, "log", (...args) => printed.push(args.join(" ")));
  const { writes, outputs } = runStep("prepare");
  assert.ok(printed.some((line) => /直します（1回目 \/ 上限 2回）。ログ: 元 \d+ バイト → 渡した \d+ バイト/.test(line)));
  assert.equal(outputs.action, "fix");
  assert.equal(outputs.failed, "lint");
  assert.equal(outputs.conflict, "false");
  assert.match(outputs.log, /=== CI（実行 11）===\nAssertionError/);
  assert.match(writes, /1回目 \/ 上限 2回/);
  assert.ok(writes.includes(marker("attempt", SHA)));
  assert.match(writes, /issues\/7\/labels .*labels\[\]=auto-running/);
  assert.doesNotMatch(writes, /needs-human|rerun/);
});

test("prepare: ログに出たパスのうち、PRのコミットに存在するものだけを、候補としてログの後ろに足し、件数を出す", (t) => {
  const printed = [];
  t.mock.method(console, "log", (...args) => printed.push(args.join(" ")));
  const log = "✖ scripts/foo.test.js\n    at run (scripts/foo.js:3:9)\n    at gone (scripts/gone.js:1:1)";
  const { outputs } = runStep("prepare", { log, files: ["scripts/foo.test.js", "scripts/foo.js"] });
  assert.match(outputs.log, /関係しそうなファイル[\s\S]*- scripts\/foo\.test\.js\n- scripts\/foo\.js$/);
  assert.ok(!outputs.log.includes("- scripts/gone.js"), "存在しないパスは、足さない");
  assert.ok(printed.some((line) => line.includes("関係しそうなファイルの候補: 2件")));
});

test("prepare: 候補が無いときは、ログに何も足さず、件数も出さない", (t) => {
  const printed = [];
  t.mock.method(console, "log", (...args) => printed.push(args.join(" ")));
  const { outputs } = runStep("prepare", { log: "scripts/gone.js:1:1 AssertionError" });
  assert.ok(!outputs.log.includes("関係しそうなファイル"));
  assert.ok(!printed.some((line) => line.includes("候補")));
});

test("prepare: 競合があれば、知らせる", () => {
  assert.equal(runStep("prepare", { pr: openPr({ mergeable_state: "dirty" }) }).outputs.conflict, "true");
});

test("prepare: 待つあいだに状態が変わったら、何もしない", () => {
  for (const options of [
    { pr: openPr({ state: "closed" }) },
    { pr: openPr({ head: { sha: "fffffff" } }) },
    { comments: [bot(marker("attempt", SHA))] },
    { checks: [{ name: "lint", status: "in_progress", conclusion: null }] },
  ]) {
    const { writes, outputs } = runStep("prepare", options);
    assert.deepEqual({ writes, action: outputs.action }, { writes: "", action: "none" });
  }
});

test("prepare: 他人が書いた目印は、信じない", () => {
  const comments = ["1111111", "2222222"].map((sha) => ({ user: { login: "someone" }, body: marker("attempt", sha) }));
  assert.equal(runStep("prepare", { comments }).outputs.action, "fix");
});

test("prepare: インフラ起因なら、直さず、1回だけ再実行する", () => {
  const { writes, outputs } = runStep("prepare", { log: "npm error code ETIMEDOUT" });
  assert.equal(outputs.action, "none");
  assert.match(writes, /actions\/runs\/11\/rerun-failed-jobs/);
  assert.doesNotMatch(writes, /runs\/12\/|auto-running|needs-human/);
  assert.ok(writes.includes(marker("rerun", SHA)));
});

test("prepare: 再実行しても同じ失敗なら、人の判断に回す", () => {
  const { writes, outputs } = runStep("prepare", { log: "npm error code ETIMEDOUT", comments: [bot(marker("rerun", SHA))] });
  assert.equal(outputs.action, "none");
  assert.match(writes, /needs-human/);
  assert.doesNotMatch(writes, /rerun-failed-jobs/);
});

test("prepare: 再実行のあと、コードの失敗に変わったら、直す", () => {
  assert.equal(runStep("prepare", { comments: [bot(marker("rerun", SHA))] }).outputs.action, "fix");
});

test("prepare: 再実行を始められなければ、人の判断に回す", () => {
  const { writes } = runStep("prepare", { log: "npm error code ETIMEDOUT", fail: ["rerun-failed-jobs"] });
  assert.match(writes, /needs-human/);
  assert.match(writes, /actions: write/);
});

test("prepare: 認証情報が無ければ、人の判断に回す", () => {
  const { writes, outputs } = runStep("prepare", { env: { HAS_AUTH: "false" } });
  assert.equal(outputs.action, "none");
  assert.match(writes, /needs-human/);
  assert.doesNotMatch(writes, /auto-running/);
});

test("prepare: 1日の上限は、本日に付いた auto-running だけを数える。あとで再実行すれば、直せる", () => {
  const labeled = (name, at) => ({ event: "labeled", label: { name }, created_at: at });
  const events = [
    labeled("auto-running", "2026-12-24T02:00:00Z"),
    labeled("bug", "2026-12-24T01:00:00Z"),
    labeled("auto-running", "2026-12-23T14:00:00Z"),
  ];
  assert.equal(runStep("prepare", { events, env: { DAILY_LIMIT: "2" } }).outputs.action, "fix");
  const { writes, outputs } = runStep("prepare", { events, env: { DAILY_LIMIT: "1" } });
  assert.equal(outputs.action, "none");
  assert.match(writes, /needs-human/);
  assert.ok(!writes.includes(marker("giveup", SHA)));
});

// 止めている間（再開の予定が未来）の、記録のイシュー
const stoppedBreaker = [{
  number: 40,
  labels: [{ name: "auto-breaker" }].map((label) => label.name),
  body: `<!-- claude-breaker:${JSON.stringify({ fails: 3, resumeAt: "2026-12-31T15:00:00.000Z", firstFailAt: null, lastFailAt: null })} -->`,
}];

test("prepare: ブレーカーが開いている間は、直さない。needs-human も付けず、1回だけ知らせる", () => {
  const { writes, outputs } = runStep("prepare", { breaker: stoppedBreaker });
  assert.equal(outputs.action, "none");
  assert.match(writes, /2027-01-01 00:00（日本時間）まで、自動の修正を止めています/);
  assert.match(writes, /#40/);
  assert.match(writes, /claude-breaker-wait:abc1234def5678/);
  assert.doesNotMatch(writes, /needs-human|auto-running|attempt/);
  const again = runStep("prepare", { breaker: stoppedBreaker, comments: [bot(`知らせ\n<!-- claude-breaker-wait:${SHA} -->`)] });
  assert.equal(again.writes, "", "同じコミットでは、重ねて書かない");
});

test("prepare: ブレーカーの記録が、止めていない（記録中・再開の時刻を過ぎた）なら、直す", () => {
  const body = (state) => `<!-- claude-breaker:${JSON.stringify(state)} -->`;
  const counting = [{ number: 40, labels: ["auto-breaker"], body: body({ fails: 2, resumeAt: null }) }];
  const expired = [{ number: 40, labels: ["auto-breaker"], body: body({ fails: 3, resumeAt: "2026-12-24T00:00:00.000Z" }) }];
  for (const breaker of [counting, expired, []]) assert.equal(runStep("prepare", { breaker }).outputs.action, "fix");
});

test("finish: 基盤の失敗（infra）なら、人の判断に回さず、直す回数に数えない（目印のコメントを消す）", () => {
  const attempt = { ...bot(`直します\n${marker("attempt", SHA)}`), id: 901 };
  const other = { ...bot(`別のコミット\n${marker("attempt", "1111111")}`), id: 902 };
  const { writes } = runStep("finish", { env: { ACTION: "fix", EVENT: "infra", OUTCOME: "failure" }, comments: [attempt, other] });
  assert.match(writes, /DELETE repos\/o\/r\/issues\/comments\/901/);
  assert.doesNotMatch(writes, /comments\/902/);
  assert.doesNotMatch(writes, /needs-human/);
  assert.match(writes, /labels\/auto-running/, "作業中の印は、外す");
});

test("finish: 基盤の失敗でなければ（ok・unknown・未設定）、これまでどおり、人の判断に回す", () => {
  for (const EVENT of ["ok", "unknown", ""]) {
    const { writes } = runStep("finish", { env: { ACTION: "fix", EVENT, OUTCOME: "failure" } });
    assert.match(writes, /needs-human/, EVENT);
    assert.doesNotMatch(writes, /DELETE repos\/o\/r\/issues\/comments/, EVENT);
  }
});

test("giveup: PRと元のイシューの両方に、needs-human と理由を付ける", () => {
  const { writes } = runStep("giveup");
  for (const number of [7, 5]) {
    assert.match(writes, new RegExp(`issues/${number}/labels .*needs-human`));
    assert.match(writes, new RegExp(`issues/${number}/comments .*上限 2回）を使い切りました`));
  }
  assert.ok(writes.includes(marker("giveup", SHA)));
});

test("giveup: 理由のコメントを先に書いてから、needs-human を付ける（#2609）", () => {
  const { writes } = runStep("giveup");
  for (const number of [7, 5]) {
    assert.ok(writes.indexOf(`issues/${number}/comments`) < writes.indexOf(`issues/${number}/labels`), `#${number}`);
  }
});

test("giveup: 元のイシューに理由を書けなければ、そのイシューには needs-human を付けない（#2609）", () => {
  const { writes } = runStep("giveup", { fail: ["issues/5/comments"] });
  assert.match(writes, /issues\/7\/labels .*needs-human/);
  assert.doesNotMatch(writes, /issues\/5\/labels/);
});

test("giveup: 元のイシューが無ければ、PRだけに付ける", () => {
  const { writes } = runStep("giveup", { env: { ISSUE: "" } });
  assert.match(writes, /issues\/7\/labels/);
  assert.doesNotMatch(writes, /issues\/\/|issues\/5/);
});

test("finish: 直しが push されていれば、作業中の印を外し、拾い直しを起動する", () => {
  const { writes } = runStep("finish", { pr: openPr({ head: { sha: "fffffff" } }), env: { ACTION: "fix", REPICK_WORKFLOW: "claude-repick.yml" } });
  assert.match(writes, /DELETE repos\/o\/r\/issues\/7\/labels\/auto-running/);
  assert.match(writes, /claude-repick\.yml\/dispatches .*ref=main/);
  assert.doesNotMatch(writes, /needs-human/);
});

test("finish: 直しが push されていなければ、人の判断に回す（作業が途中で止まり、結果が空のときも）", () => {
  for (const ACTION of ["fix", ""]) {
    const { writes } = runStep("finish", { env: { ACTION, OUTCOME: "failure" } });
    assert.match(writes, /labels\/auto-running/);
    assert.match(writes, /needs-human/);
    assert.match(writes, /作業の結果: failure/);
  }
});

test("finish: 直していなければ、何もしない。拾い直しを起動できなくても、失敗にしない", () => {
  assert.equal(runStep("finish", { env: { ACTION: "none" } }).writes, "");
  runStep("finish", { pr: openPr({ state: "closed" }), env: { ACTION: "fix", REPICK_WORKFLOW: "x.yml" }, fail: ["dispatches", "DELETE"] });
});

test("知らない工程の名前は、失敗にする", () => {
  assert.equal(spawnSync(process.execPath, [path.join(__dirname, "pr-watch-steps.js"), "unknown"]).status, 1);
});
