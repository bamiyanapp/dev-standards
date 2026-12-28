"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  attemptMarker,
  buildRepairCase,
  decide,
  decideFromGithub,
  derivedTestCommand,
  extractPatch,
  failureSignature,
  handoff,
  issueFromBranch,
  parseState,
} = require("./local-llm-ci-repair.js");

const SIG_A = "aaaaaaaa";
const SIG_B = "bbbbbbbb";
const SHA = "0123456789abcdef0123456789abcdef01234567";

// GitHub Actionsのログの形（ジョブ名・手順名・時刻が、行頭に付く）
const NODE_LOG = [
  "単体 (ルート)\tテスト\t2026-12-28T22:41:00.1234567Z ✔ 通るテスト (1.2ms)",
  "単体 (ルート)\tテスト\t2026-12-28T22:41:00.2234567Z ✖ 3ページ以上の文書は、元のMarkdownも索引＋分割ファイルに分かれている (4.5ms)",
  "単体 (ルート)\tテスト\t2026-12-28T22:41:00.3234567Z   AssertionError [ERR_ASSERTION]: docs/intro/x.md",
  "単体 (ルート)\tテスト\t2026-12-28T22:41:00.4234567Z       at TestContext.<anonymous> (/home/runner/work/r/r/scripts/site-docs-hierarchy.test.js:40:7)",
  "単体 (ルート)\tテスト\t2026-12-28T22:41:00.5234567Z ✖ failing tests:",
].join("\n");

function comment(body, login = "github-actions[bot]") {
  return { user: { login }, body };
}

test("issueFromBranch: local-llm/issue-N だけを、イシュー番号へ変える", () => {
  assert.equal(issueFromBranch("local-llm/issue-2535"), 2535);
  assert.equal(issueFromBranch("claude/issue-2535-x"), null);
  assert.equal(issueFromBranch("local-llm/issue-12a"), null);
  assert.equal(issueFromBranch(undefined), null);
});

test("failureSignature: 同じ失敗は、同じ印になる。時刻・所要時間・順序が違っても変わらない", () => {
  const again = NODE_LOG.replaceAll("22:41:00", "23:59:59").replace("(4.5ms)", "(9.9ms)");
  assert.equal(failureSignature(NODE_LOG), failureSignature(again));
  assert.match(failureSignature(NODE_LOG), /^[0-9a-f]{8}$/);
  const other = NODE_LOG.replace("3ページ以上", "別のテスト");
  assert.notEqual(failureSignature(NODE_LOG), failureSignature(other));
});

test("failureSignature: 失敗したテストの名前が無いときは、ログの末尾から作る", () => {
  assert.match(failureSignature("エラーA\nエラーB\n"), /^[0-9a-f]{8}$/);
  assert.notEqual(failureSignature("エラーA\n"), failureSignature("エラーB\n"));
});

test("derivedTestCommand: ログに出た、失敗したテストのファイルから、確認コマンドを作る", () => {
  assert.equal(derivedTestCommand(NODE_LOG), "node --test scripts/site-docs-hierarchy.test.js");
  assert.equal(derivedTestCommand("失敗: docs/x.md"), null);
  const many = ["a", "b", "c", "d"].map((n) => `x scripts/${n}.test.js:1:1`).join("\n");
  assert.equal(derivedTestCommand(many), "node --test scripts/a.test.js scripts/b.test.js scripts/c.test.js");
});

test("derivedTestCommand: 安全でないパスは、使わない", () => {
  assert.equal(derivedTestCommand("at ../scripts/x.test.js:1:1"), null);
});

test("attemptMarker と parseState: github-actions[bot] のコメントの目印だけを信じる", () => {
  const comments = [
    comment(`直した\n${attemptMarker({ attempt: 2, signature: SIG_B })}`),
    comment(attemptMarker({ attempt: 1, signature: SIG_A })),
    comment(attemptMarker({ attempt: 9, signature: SIG_A }), "someone"),
    comment("<!-- local-llm-ci-repair infra-rerun sha=abcdef1 -->"),
  ];
  const state = parseState(comments);
  assert.deepEqual(state.attempts, [{ attempt: 1, signature: SIG_A }, { attempt: 2, signature: SIG_B }]);
  assert.ok(state.infraShas.has("abcdef1"));
  assert.equal(state.giveup, false);
  assert.equal(parseState([comment("<!-- local-llm-ci-repair giveup -->")]).giveup, true);
  assert.equal(parseState([comment("<!-- local-llm-ci-repair giveup -->", "someone")]).giveup, false);
});

test("decide: 初めての失敗は、1回目の修復", () => {
  const state = parseState([]);
  assert.deepEqual(decide({ state, signature: SIG_A, headSha: SHA }), { action: "repair", attempt: 1, reason: "" });
});

test("decide: 上限（10回）に達したら、Claudeへ渡す。9回までは、直す", () => {
  const marks = (count) => Array.from({ length: count }, (_, i) => comment(attemptMarker({ attempt: i + 1, signature: `0000000${i}` })));
  assert.equal(decide({ state: parseState(marks(9)), signature: SIG_A, headSha: SHA }).action, "repair");
  assert.equal(decide({ state: parseState(marks(9)), signature: SIG_A, headSha: SHA }).attempt, 10);
  const full = decide({ state: parseState(marks(10)), signature: SIG_A, headSha: SHA });
  assert.equal(full.action, "giveup");
  assert.match(full.reason, /上限（10回）/);
});

test("decide: 同じ失敗が3回続いたら、Claudeへ渡す。違う失敗が挟まれば、続ける", () => {
  const same = parseState([comment(attemptMarker({ attempt: 1, signature: SIG_A })), comment(attemptMarker({ attempt: 2, signature: SIG_A }))]);
  const verdict = decide({ state: same, signature: SIG_A, headSha: SHA });
  assert.equal(verdict.action, "giveup");
  assert.match(verdict.reason, /同じ失敗が3回/);
  const mixed = parseState([comment(attemptMarker({ attempt: 1, signature: SIG_A })), comment(attemptMarker({ attempt: 2, signature: SIG_B }))]);
  assert.equal(decide({ state: mixed, signature: SIG_A, headSha: SHA }).action, "repair");
  assert.equal(decide({ state: same, signature: SIG_B, headSha: SHA }).action, "repair");
});

test("decide: すでにClaudeへ渡したときは、何もしない", () => {
  const state = parseState([comment("<!-- local-llm-ci-repair giveup -->")]);
  assert.equal(decide({ state, signature: SIG_A, headSha: SHA }).action, "skip");
});

test("decide: インフラ起因は、同じコミットで1回だけ再実行する。続くなら、何もしない", () => {
  assert.equal(decide({ state: parseState([]), signature: SIG_A, headSha: SHA, infra: true }).action, "rerun");
  const done = parseState([comment(`<!-- local-llm-ci-repair infra-rerun sha=${SHA} -->`)]);
  assert.equal(decide({ state: done, signature: SIG_A, headSha: SHA, infra: true }).action, "skip");
});

const BASE_CASE = {
  id: "issue-2535",
  kind: "text-fix",
  title: "題名",
  body: "依頼の本文",
  files: [{ path: "scripts/docs-report.js" }],
  marks: ["含まれる側"],
  testCommand: "node --test scripts/docs-report.test.js",
  baseRef: "mainmainmain",
};

test("buildRepairCase: 基準をPRの先頭へ変え、失敗のログを足し、確認コマンドを増やす。元のケースは変えない", () => {
  const made = buildRepairCase({ task: BASE_CASE, headSha: SHA, log: NODE_LOG, attempt: 2, maxAttempts: 10, extraCommand: "node --test scripts/a.test.js" });
  assert.equal(made.baseRef, SHA);
  assert.equal(BASE_CASE.baseRef, "mainmainmain");
  assert.match(made.body, /^依頼の本文/);
  assert.match(made.body, /前回の変更で、CIが失敗した（直し 2\/10回目）/);
  assert.match(made.body, /AssertionError/);
  assert.deepEqual(made.extraTestCommands, ["node --test scripts/a.test.js"]);
  assert.deepEqual(made.files, [{ path: "scripts/docs-report.js" }]);
  assert.equal(made.testCommand, BASE_CASE.testCommand);
});

test("buildRepairCase: ログの中のコードの囲みは、無効にする", () => {
  const made = buildRepairCase({ task: BASE_CASE, headSha: SHA, log: "始まり\n```\n中\n最後の行", attempt: 1, maxAttempts: 10, extraCommand: null });
  assert.equal(made.body.split("\n").filter((line) => line === "```").length, 2, "囲みは、こちらが付けた開始と終了の2行だけ");
  assert.deepEqual(made.extraTestCommands, []);
});

test("buildRepairCase: 長いログは、末尾だけにする", () => {
  const log = Array.from({ length: 300 }, (_, i) => `行${i}`).concat("最後の行").join("\n");
  const made = buildRepairCase({ task: BASE_CASE, headSha: SHA, log, attempt: 1, maxAttempts: 10, extraCommand: null });
  assert.match(made.body, /最後の行/);
  assert.doesNotMatch(made.body, /行10\n/);
});

// コマンドを記録し、決まった答えを返す
function fakeRun(table = {}, { fail = null } = {}) {
  const calls = [];
  const run = (command, args) => {
    const line = [command, ...args].join(" ");
    calls.push(line);
    if (fail && line.includes(fail)) throw new Error(`失敗: ${fail}`);
    for (const [needle, value] of Object.entries(table)) if (line.includes(needle)) return typeof value === "string" ? value : JSON.stringify(value);
    return "";
  };
  return { run, calls };
}

const ENV = { REPO: "o/r", RUN_ID: "77", HEAD_BRANCH: "local-llm/issue-2535", HEAD_SHA: SHA, MAX_ATTEMPTS: "10" };
const OPEN_PR = [{ number: 5, head: { sha: SHA }, labels: [{ name: "local-llm-pr" }] }];

test("decideFromGithub: 対象のPRで、失敗が初めてなら、修復する（番号・イシュー・確認コマンドを返す）", () => {
  const { run } = fakeRun({ "pulls?state=open": OPEN_PR, "issues/5/comments": [], "run view": NODE_LOG });
  const out = decideFromGithub({ env: ENV, run });
  assert.equal(out.action, "repair");
  assert.equal(out.pr, 5);
  assert.equal(out.issue, 2535);
  assert.equal(out.attempt, 1);
  assert.equal(out.extraCommand, "node --test scripts/site-docs-hierarchy.test.js");
  assert.match(out.signature, /^[0-9a-f]{8}$/);
  assert.match(out.log, /AssertionError/);
});

test("decideFromGithub: ブランチが違う・PRが無い・ラベルが無い・新しいコミットがある、のときは、何もしない", () => {
  const skip = (env, prs) => decideFromGithub({ env, run: fakeRun({ "pulls?state=open": prs, "issues/5/comments": [], "run view": NODE_LOG }).run }).action;
  assert.equal(skip({ ...ENV, HEAD_BRANCH: "claude/issue-1-x" }, OPEN_PR), "skip");
  assert.equal(skip(ENV, []), "skip");
  assert.equal(skip(ENV, [{ ...OPEN_PR[0], labels: [] }]), "skip");
  assert.equal(skip(ENV, [{ ...OPEN_PR[0], head: { sha: "f".repeat(40) } }]), "skip");
});

test("decideFromGithub: 上限に達していたら、Claudeへ渡す判定になる", () => {
  const marks = Array.from({ length: 10 }, (_, i) => comment(attemptMarker({ attempt: i + 1, signature: `0000000${i}` })));
  const { run } = fakeRun({ "pulls?state=open": OPEN_PR, "issues/5/comments": marks, "run view": NODE_LOG });
  assert.equal(decideFromGithub({ env: ENV, run }).action, "giveup");
});

test("extractPatch: 受け入れたパッチだけを取り出す。無い・安全でないときは、null", () => {
  const patch = "diff --git a/docs/a.md b/docs/a.md\n--- a/docs/a.md\n+++ b/docs/a.md\n@@ -1 +1 @@\n-a\n+b\n";
  assert.equal(extractPatch([{ id: "issue-1", stage: "passed", patch }]), patch);
  assert.equal(extractPatch([{ id: "issue-1", stage: "test" }]), null);
  assert.equal(extractPatch([{ id: "issue-1", stage: "passed", patch: patch.replaceAll("docs/a.md", ".github/workflows/ci.yml") }]), null);
  assert.equal(extractPatch([]), null);
});

test("handoff(giveup): 目印つきでコメントし、見届けのラベルを付け、失敗したCIを再実行する", () => {
  const { run, calls } = fakeRun();
  handoff({ run, repo: "o/r", pr: 5, runId: "77", mode: "giveup", reason: "上限に達した" });
  const comment = calls.find((line) => line.includes("issues/5/comments"));
  assert.match(comment, /local-llm-ci-repair giveup/);
  assert.match(comment, /上限に達した/);
  assert.ok(calls.some((line) => line.includes("repos/o/r/labels") && line.includes("name=claude-watch")), "ラベルを、無ければ作る");
  assert.ok(calls.some((line) => line.includes("issues/5/labels") && line.includes("labels[]=claude-watch")));
  assert.ok(calls.some((line) => line.startsWith("gh run rerun 77") && line.includes("--failed")));
  assert.ok(calls.findIndex((line) => line.includes("labels[]=claude-watch")) < calls.findIndex((line) => line.startsWith("gh run rerun")), "ラベルを付けてから、再実行する");
});

test("handoff(rerun): インフラ起因は、目印をコメントして、再実行するだけ。ラベルは付けない", () => {
  const { run, calls } = fakeRun();
  handoff({ run, repo: "o/r", pr: 5, runId: "77", mode: "rerun", headSha: SHA });
  assert.ok(calls.some((line) => line.includes("issues/5/comments") && line.includes(`infra-rerun sha=${SHA}`)));
  assert.ok(calls.some((line) => line.startsWith("gh run rerun 77")));
  assert.ok(!calls.some((line) => line.includes("claude-watch")));
});

test("handoff: 再実行に失敗しても、コメントとラベルは済んでいる（例外にしない）", () => {
  const { run, calls } = fakeRun({}, { fail: "gh run rerun" });
  assert.doesNotThrow(() => handoff({ run, repo: "o/r", pr: 5, runId: "77", mode: "giveup", reason: "x" }));
  assert.ok(calls.some((line) => line.includes("giveup")));
});
