"use strict";

// dev-standards#2726: 承認範囲のAPI側（GitHubから集めて検証する・承認を記録する）のテスト。
// 検証の中身は、approvedScope.test.jsが固定している。ここでは、APIの呼び方と、失敗時の安全側の動きを固定する。

const test = require("node:test");
const assert = require("node:assert/strict");
const { SCOPE_LABEL, scopeHash } = require("./approvedScope");
const { resolveApprovedScope, loadCodeowners, recordScopeApproval } = require("./approvedScopeGate");

const context = { repo: { owner: "o", repo: "r" } };
const T0 = "2027-01-01T00:00:00Z";
const T1 = "2027-01-01T00:10:00Z";
const bodyOf = (place = "`infra/`") => `## 承認する変更範囲\n- 場所: ${place}\n- 内容: 説明\n\n## 他\nなし`;

// 1つのissueの、GitHub上の状態を作る
const issueState = (over = {}) => {
  const body = over.body ?? bodyOf();
  return {
    issue: { body, labels: [{ name: SCOPE_LABEL }], ...(over.issue ?? {}) },
    events: over.events ?? [{ event: "labeled", label: { name: SCOPE_LABEL }, actor: { login: "maintainer" }, created_at: T0 }],
    comments: over.comments ?? [{ body: `<!-- scope-hash:${scopeHash(body)} -->`, user: { login: "github-actions[bot]" }, created_at: T1 }],
    permission: over.permission ?? "admin",
  };
};

function fakeGithub(states, { content } = {}) {
  const calls = [];
  const github = {
    rest: {
      issues: {
        get: async ({ issue_number }) => {
          calls.push(["issues.get", issue_number]);
          const state = states[issue_number];
          if (!state) throw Object.assign(new Error("Not Found"), { status: 404 });
          return { data: state.issue };
        },
        listEvents: "listEvents",
        listComments: "listComments",
        createComment: async (args) => { calls.push(["createComment", args.issue_number, args.body]); return {}; },
        removeLabel: async (args) => { calls.push(["removeLabel", args.issue_number, args.name]); return {}; },
      },
      repos: {
        getCollaboratorPermissionLevel: async ({ username }) => {
          calls.push(["permission", username]);
          const state = Object.values(states)[0];
          if (state?.permission === "error") throw new Error("API失敗");
          return { data: { permission: state.permission } };
        },
        getContent: async ({ path }) => {
          calls.push(["getContent", path]);
          if (content instanceof Error) throw content;
          if (!content || !(path in content)) throw Object.assign(new Error("Not Found"), { status: 404 });
          return { data: { content: Buffer.from(content[path]).toString("base64"), encoding: "base64" } };
        },
      },
    },
    paginate: async (fn, args) => {
      const state = states[args.issue_number];
      return fn === "listEvents" ? state.events : state.comments;
    },
  };
  return { github, calls };
}
const pr = (body) => ({ number: 9, body, base: { ref: "main" } });

test("resolveApprovedScope: 参照するissueが承認済みなら、範囲を返す", async () => {
  const { github } = fakeGithub({ 5: issueState() });
  const result = await resolveApprovedScope({ github, context, pr: pr("Closes #5") });
  assert.equal(result.approved, true);
  assert.deepEqual(result.paths, ["infra/"]);
  assert.deepEqual(result.issues, [5]);
});

test("resolveApprovedScope: 参照するissueが無いPRは、承認なし（APIを呼ばない）", async () => {
  const { github, calls } = fakeGithub({});
  const result = await resolveApprovedScope({ github, context, pr: pr("説明だけ") });
  assert.equal(result.approved, false);
  assert.match(result.reasons.join(""), /参照する issue がありません/);
  assert.deepEqual(calls, []);
});

test("resolveApprovedScope: 参照する全てのissueが承認済みのときだけ、承認する。範囲は、和集合", async () => {
  const states = { 5: issueState(), 6: issueState({ body: bodyOf("`docs/`") }) };
  const { github } = fakeGithub(states);
  const ok = await resolveApprovedScope({ github, context, pr: pr("Closes #5\nRefs #6") });
  assert.equal(ok.approved, true);
  assert.deepEqual(ok.paths.sort(), ["docs/", "infra/"]);

  const mixed = { 5: issueState(), 6: issueState({ issue: { labels: [] } }) };
  const { github: github2 } = fakeGithub(mixed);
  const ng = await resolveApprovedScope({ github: github2, context, pr: pr("Closes #5\nRefs #6") });
  assert.equal(ng.approved, false);
  assert.match(ng.reasons.join(""), /#6/);
});

test("resolveApprovedScope: 参照先がissueでなくPRのとき・存在しないときは、承認なし", async () => {
  const { github } = fakeGithub({ 5: issueState({ issue: { pull_request: { url: "x" } } }) });
  assert.equal((await resolveApprovedScope({ github, context, pr: pr("Closes #5") })).approved, false);
  assert.equal((await resolveApprovedScope({ github, context, pr: pr("Closes #99") })).approved, false);
});

test("resolveApprovedScope: 付与者の権限が write・maintain・admin のときだけ、承認する", async () => {
  for (const permission of ["admin", "maintain", "write"]) {
    const { github } = fakeGithub({ 5: issueState({ permission }) });
    assert.equal((await resolveApprovedScope({ github, context, pr: pr("Closes #5") })).approved, true, permission);
  }
  for (const permission of ["triage", "read", "none", "error"]) {
    const { github } = fakeGithub({ 5: issueState({ permission }) });
    assert.equal((await resolveApprovedScope({ github, context, pr: pr("Closes #5") })).approved, false, permission);
  }
});

test("resolveApprovedScope: 本文が書き換えられていれば、承認なし", async () => {
  const state = issueState();
  state.issue.body = bodyOf("`infra/`、`.github/workflows/`");
  const { github } = fakeGithub({ 5: state });
  const result = await resolveApprovedScope({ github, context, pr: pr("Closes #5") });
  assert.equal(result.approved, false);
  assert.match(result.reasons.join(""), /書き換え/);
});

test("resolveApprovedScope: APIが失敗しても、例外を投げず、承認なしを返す", async () => {
  const { github } = fakeGithub({ 5: issueState() });
  github.rest.issues.get = async () => { throw new Error("500"); };
  const result = await resolveApprovedScope({ github, context, pr: pr("Closes #5") });
  assert.equal(result.approved, false);
});

test("loadCodeowners: .github/CODEOWNERS を、最初に見る。無ければルート、docs/ の順", async () => {
  const { github, calls } = fakeGithub({}, { content: { "docs/CODEOWNERS": "/a/ @x\n" } });
  const entries = await loadCodeowners({ github, context, pr: pr("") });
  assert.equal(entries.length, 1);
  assert.deepEqual(calls.filter((c) => c[0] === "getContent").map((c) => c[1]), [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"]);
});

test("loadCodeowners: どこにも無ければ、空の配列（守るパスが無い）。読めない失敗は、例外を投げる", async () => {
  const { github } = fakeGithub({}, { content: {} });
  assert.deepEqual(await loadCodeowners({ github, context, pr: pr("") }), []);
  const { github: broken } = fakeGithub({}, { content: Object.assign(new Error("500"), { status: 500 }) });
  await assert.rejects(() => loadCodeowners({ github: broken, context, pr: pr("") }));
});

// ---- 承認の記録（issues: labeled で動く）----
test("recordScopeApproval: 書き込み権限のある人が付けたら、範囲のハッシュをコメントに記録する", async () => {
  const state = issueState({ comments: [] });
  const { github, calls } = fakeGithub({ 5: state });
  const result = await recordScopeApproval({ github, context, issueNumber: 5, actor: "maintainer" });
  assert.equal(result.recorded, true);
  const comment = calls.find((c) => c[0] === "createComment");
  assert.match(comment[2], new RegExp(`<!-- scope-hash:${scopeHash(state.issue.body)} -->`));
  assert.match(comment[2], /infra\//);
});

test("recordScopeApproval: 書き込み権限が無い人（または確かめられない人）が付けたら、ラベルを外して、記録しない", async () => {
  for (const permission of ["triage", "read", "error"]) {
    const { github, calls } = fakeGithub({ 5: issueState({ permission, comments: [] }) });
    const result = await recordScopeApproval({ github, context, issueNumber: 5, actor: "someone" });
    assert.equal(result.recorded, false, permission);
    assert.ok(calls.some((c) => c[0] === "removeLabel" && c[2] === SCOPE_LABEL), permission);
    assert.ok(!calls.some((c) => c[0] === "createComment" && /scope-hash/.test(c[2])), permission);
  }
});

test("recordScopeApproval: 範囲を読めない本文なら、ラベルを外して、理由をコメントする", async () => {
  const { github, calls } = fakeGithub({ 5: issueState({ body: "## 承認する変更範囲\n- 場所: `**`\n- 内容: 全部", comments: [] }) });
  const result = await recordScopeApproval({ github, context, issueNumber: 5, actor: "maintainer" });
  assert.equal(result.recorded, false);
  assert.ok(calls.some((c) => c[0] === "removeLabel"));
  assert.match(calls.find((c) => c[0] === "createComment")[2], /広すぎ/);
});

test("recordScopeApproval: PRに付いたラベルは、対象外", async () => {
  const { github, calls } = fakeGithub({ 5: issueState({ issue: { pull_request: { url: "x" } }, comments: [] }) });
  const result = await recordScopeApproval({ github, context, issueNumber: 5, actor: "maintainer" });
  assert.equal(result.recorded, false);
  assert.ok(!calls.some((c) => c[0] === "createComment"));
});
