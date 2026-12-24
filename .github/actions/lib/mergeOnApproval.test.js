"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { MARKER, judge, mergeOnApproval } = require("./mergeOnApproval.js");

const GATE = "チェックの集約$";
const basePr = () => ({
  state: "open", draft: false, number: 5,
  head: { sha: "h1", ref: "feat", repo: { full_name: "o/r" } },
  base: { ref: "main", repo: { full_name: "o/r" } },
});
const markerComment = { id: 9, body: `${MARKER}\n⚠ 承認待ち` };
const gateOk = [{ name: "CI / チェックの集約", status: "completed", conclusion: "success" }];
const args = (over = {}) => ({ pr: basePr(), reviewState: "APPROVED", reviewCommitId: "h1", comments: [markerComment], checkRuns: gateOk, gatePattern: GATE, ...over });

test("judge: すべて揃えば、マージする", () => {
  assert.deepEqual(judge(args()), { ok: true, reason: "" });
});
test("judge: 承認でないレビューは、何もしない（大文字小文字は区別しない）", () => {
  assert.equal(judge(args({ reviewState: "commented" })).ok, false);
  assert.equal(judge(args({ reviewState: "changes_requested" })).ok, false);
  assert.equal(judge(args({ reviewState: "approved" })).ok, true);
});
test("judge: 閉じたPR・下書き・フォークは、マージしない", () => {
  assert.equal(judge(args({ pr: { ...basePr(), state: "closed" } })).ok, false);
  assert.equal(judge(args({ pr: { ...basePr(), draft: true } })).ok, false);
  assert.equal(judge(args({ pr: { ...basePr(), head: { sha: "h1", ref: "f", repo: { full_name: "x/r" } } } })).ok, false);
  assert.equal(judge(args({ pr: { ...basePr(), head: { sha: "h1", ref: "f", repo: null } } })).ok, false);
});
test("judge: 承認の後に、新しいコミットが追加されていたら、マージしない", () => {
  const verdict = judge(args({ reviewCommitId: "old" }));
  assert.equal(verdict.ok, false);
  assert.match(verdict.reason, /新しいコミット/);
});
test("judge: 「承認待ち」のマーカーが無ければ、マージしない（自動マージが意図されていないPR）", () => {
  assert.equal(judge(args({ comments: [{ id: 1, body: "ふつうのコメント" }, { id: 2, body: null }] })).ok, false);
});
const ghasRun = (conclusion, status = "completed") => ({ app: { slug: "github-advanced-security" }, name: "CodeQL", status, conclusion });
test("judge: コードスキャンが止める結果を出していれば、集約チェックが成功していても、マージしない（#1961）", () => {
  const verdict = judge(args({ checkRuns: [...gateOk, ghasRun("failure")] }));
  assert.equal(verdict.ok, false);
  assert.match(verdict.reason, /コードスキャン/);
});
test("judge: コードスキャンの結果が未完了なら、マージしない。成功か、使っていなければ、マージする（#1961）", () => {
  assert.equal(judge(args({ checkRuns: [...gateOk, ghasRun(null, "in_progress")] })).ok, false);
  assert.equal(judge(args({ checkRuns: [...gateOk, ghasRun("success")] })).ok, true);
  assert.equal(judge(args({ checkRuns: gateOk })).ok, true);
});
test("judge: 集約チェックが、無い・未完了・失敗なら、マージしない", () => {
  assert.equal(judge(args({ checkRuns: [] })).ok, false);
  assert.equal(judge(args({ checkRuns: [{ name: "CI / lint", status: "completed", conclusion: "success" }] })).ok, false);
  assert.equal(judge(args({ checkRuns: [{ name: "CI / チェックの集約", status: "in_progress", conclusion: null }] })).ok, false);
  assert.equal(judge(args({ checkRuns: [{ name: "CI / チェックの集約", status: "completed", conclusion: "failure" }] })).ok, false);
  assert.equal(judge(args({ checkRuns: [...gateOk, { name: "e2e / チェックの集約", status: "completed", conclusion: "failure" }] })).ok, false);
});

function fakeGithub({ pr = basePr(), comments = [markerComment], checkRuns = gateOk, mergeError = null } = {}) {
  const calls = [];
  const github = {
    paginate: async (fn) => (fn === github.rest.issues.listComments ? comments : checkRuns),
    rest: {
      pulls: {
        get: async () => ({ data: pr }),
        merge: async (a) => { calls.push(["merge", a.sha]); if (mergeError) throw mergeError; return { data: { sha: "mergedsha1234" } }; },
      },
      issues: { listComments: () => {}, updateComment: async (a) => { calls.push(["updateComment", a.body]); } },
      checks: { listForRef: () => {} },
      git: { deleteRef: async (a) => { calls.push(["deleteRef", a.ref]); } },
      actions: { createWorkflowDispatch: async (a) => { calls.push(["dispatch", a.workflow_id, a.ref]); if (a.workflow_id === "bad.yml") throw new Error("forbidden"); } },
    },
  };
  return { github, calls };
}
const context = { repo: { owner: "o", repo: "r" }, payload: { pull_request: { number: 5 }, review: { state: "approved", commit_id: "h1" } } };
const core = { setOutput() {}, warning() {} };

test("mergeOnApproval: マージし、ブランチを削除し、コメントを更新し、マージ後のworkflowを起動する（失敗は許容）", async () => {
  const { github, calls } = fakeGithub();
  const result = await mergeOnApproval({ github, context, core, gatePattern: GATE, postMergeWorkflows: ["cd.yml", "bad.yml"] });
  assert.equal(result.merged, true);
  assert.deepEqual(calls.map((c) => c[0]), ["merge", "deleteRef", "updateComment", "dispatch", "dispatch"]);
  assert.equal(calls[0][1], "h1"); // 承認したコミットのSHAを指定する
  assert.equal(calls[1][1], "heads/feat");
  assert.match(calls[2][1], /自動でマージしました/);
  assert.deepEqual(calls[3], ["dispatch", "cd.yml", "main"]);
});
test("mergeOnApproval: 条件を満たさなければ、APIを呼ばずに終える", async () => {
  const { github, calls } = fakeGithub({ comments: [] });
  const result = await mergeOnApproval({ github, context, core, gatePattern: GATE });
  assert.equal(result.merged, false);
  assert.deepEqual(calls, []);
});
test("mergeOnApproval: まだ必須レビューを満たさず405なら、マージせず、ブランチも残す", async () => {
  const error = Object.assign(new Error("At least 1 approving review is required"), { status: 405 });
  const { github, calls } = fakeGithub({ mergeError: error });
  const result = await mergeOnApproval({ github, context, core, gatePattern: GATE });
  assert.equal(result.merged, false);
  assert.deepEqual(calls.map((c) => c[0]), ["merge"]);
});
test("mergeOnApproval: GITHUB_TOKENでマージし、起動の指定が無ければ、警告する（#1748）", async () => {
  const warnings = [];
  const { github } = fakeGithub();
  await mergeOnApproval({ github, context, core: { ...core, warning: (m) => warnings.push(m) }, gatePattern: GATE, tokenKind: "GITHUB_TOKEN" });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /on: push/);
});
