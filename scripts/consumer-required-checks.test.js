"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { requiredCheckNames, settledRuns, checkRequiredChecks, renderRequiredChecks } = require("./consumer-required-checks");

const run = (sha, over = {}) => ({ head_sha: sha, workflow_id: 1, status: "completed", conclusion: "success", ...over });
const rule = (...names) => ({
  type: "required_status_checks",
  parameters: { required_status_checks: names.map((context) => ({ context, integration_id: 15368 })) },
});

// 参照側1件分のAPI応答を組み立てる。値がnullの項目は、404で読めないことを表す
function fakeApi({ rules = [], mainRuns = [run("main1")], prs = [], prRuns = {}, checks = {}, statuses = {} }) {
  const calls = [];
  const fetchImpl = async (rawUrl) => {
    const url = new URL(rawUrl);
    calls.push(url.pathname + url.search);
    const path = url.pathname.replace("/repos/o/a", "");
    const reply = (json) => (json === null ? { ok: false, status: 404 } : { ok: true, status: 200, json: async () => json });
    if (path === "") return reply({ default_branch: "main" });
    if (path === "/rules/branches/main") return reply(rules);
    if (path === "/pulls") return reply(prs);
    if (path === "/actions/runs") {
      const sha = url.searchParams.get("head_sha");
      const runs = sha ? (prRuns[sha] ?? [run(sha)]) : mainRuns;
      return reply(runs && { workflow_runs: runs });
    }
    const m = /^\/commits\/([^/]+)\/(check-runs|status)$/.exec(path);
    if (m?.[2] === "check-runs") {
      const page = Number(url.searchParams.get("page"));
      const names = checks[m[1]] === undefined ? [] : checks[m[1]];
      return reply(names && { total_count: names.length, check_runs: names.slice((page - 1) * 100, page * 100).map((name) => ({ name })) });
    }
    if (m?.[2] === "status") return reply({ statuses: (statuses[m[1]] ?? []).map((context) => ({ context })) });
    throw new Error(`想定外のURL: ${rawUrl}`);
  };
  return { fetchImpl, calls };
}

const check = (api) => checkRequiredChecks("o/a", { fetchImpl: api.fetchImpl, token: "x" });
const openPr = (number, sha) => ({ number, state: "open", merged_at: null, head: { sha } });
const mergedPr = (number, sha, mergedAt) => ({ number, state: "closed", merged_at: mergedAt, head: { sha } });

test("requiredCheckNames: 複数のルールセットの必須チェックを、重複なくまとめる", () => {
  assert.deepEqual(requiredCheckNames([{ type: "deletion" }, rule("CI / a", "CI / b"), rule("CI / b"), rule()]), ["CI / a", "CI / b"]);
});

test("settledRuns: 実行中・承認待ち・取り消しがあれば、判定の材料にしない", () => {
  assert.strictEqual(settledRuns([]), false);
  assert.strictEqual(settledRuns([run("s"), run("s", { workflow_id: 2, conclusion: "failure" })]), true);
  assert.strictEqual(settledRuns([run("s", { status: "in_progress", conclusion: null })]), false);
  for (const conclusion of ["action_required", "cancelled", "startup_failure"]) {
    assert.strictEqual(settledRuns([run("s"), run("s", { workflow_id: 2, conclusion })]), false, conclusion);
  }
  // 同じworkflowは、新しい実行（先頭）だけを見る
  assert.strictEqual(settledRuns([run("s"), run("s", { conclusion: "cancelled" })]), true);
});

test("checkRequiredChecks: 旧名の必須チェックがmainで報告されていなければ、警告する", async () => {
  const r = await check(fakeApi({
    rules: [rule("CI / コミットメッセージ検証", "CI / チェックの集約")],
    checks: { main1: ["CI / 規約 コミットメッセージ", "CI / チェックの集約"] },
  }));
  assert.deepEqual(r.findings, ["直近のmainのCIで報告されていない: `CI / コミットメッセージ検証`"]);
  assert.strictEqual(r.unreadable, null);
});

test("checkRequiredChecks: mainが旧名のままでも、版上げのPRが報告していなければ、警告する（#2097の事例）", async () => {
  const r = await check(fakeApi({
    rules: [rule("CI / 旧1", "CI / 旧2")],
    prs: [openPr(364, "pr1"), openPr(365, "pr2")],
    checks: { main1: ["CI / 旧1", "CI / 旧2"], pr1: ["CI / 新1", "CI / 新2"], pr2: ["CI / 旧1", "CI / 旧2"] },
  }));
  assert.deepEqual(r.findings, ["開いているPR #364で報告されていない: `CI / 旧1`・`CI / 旧2`"]);
});

test("checkRequiredChecks: CIが終わっていない・起動していないPRは、報告なしと断定しない", async () => {
  const r = await check(fakeApi({
    rules: [rule("CI / a")],
    prs: [openPr(1, "running"), openPr(2, "none"), openPr(3, "waiting")],
    prRuns: { running: [run("running", { status: "in_progress", conclusion: null })], none: [], waiting: [run("waiting", { conclusion: "action_required" })] },
    checks: { main1: ["CI / a"] },
  }));
  assert.deepEqual(r.findings, []);
  assert.strictEqual(r.unreadable, null);
});

test("checkRequiredChecks: PRだけで動くチェックは、直近のマージ済みPRが報告していれば、警告しない", async () => {
  const r = await check(fakeApi({
    rules: [rule("PR検査")],
    prs: [mergedPr(1, "old", "2026-12-01T00:00:00Z"), mergedPr(2, "new", "2026-12-20T00:00:00Z")],
    checks: { main1: ["CI / a"], old: [], new: ["PR検査"] },
  }));
  assert.deepEqual(r.findings, []);
});

test("checkRequiredChecks: mainは、CIが終わっている最新のコミットを見る", async () => {
  const r = await check(fakeApi({
    rules: [rule("CI / 旧")],
    mainRuns: [run("m3", { status: "queued", conclusion: null }), run("m2"), run("m1")],
    checks: { m3: [], m2: ["CI / 新"], m1: ["CI / 旧"] },
  }));
  assert.deepEqual(r.findings, ["直近のmainのCIで報告されていない: `CI / 旧`"]);
});

test("checkRequiredChecks: コミットステータスと、101件目以降のチェックも、報告済みとみなす", async () => {
  const r = await check(fakeApi({
    rules: [rule("外部", "c100")],
    checks: { main1: Array.from({ length: 101 }, (_, i) => `c${i}`) },
    statuses: { main1: ["外部"] },
  }));
  assert.deepEqual(r.findings, []);
});

test("checkRequiredChecks: 必須チェックが無ければ、CIの結果を取得しない", async () => {
  const api = fakeApi({ rules: [rule()] });
  assert.deepEqual(await check(api), { repo: "o/a", required: 0, findings: [], unreadable: null });
  assert.strictEqual(api.calls.length, 2);
});

test("checkRequiredChecks: 取得できない場合は、失敗させず理由を返す", async () => {
  const noRules = await check(fakeApi({ rules: null }));
  assert.deepEqual(noRules.findings, []);
  assert.match(noRules.unreadable, /HTTP 404/);
  const noChecks = await check(fakeApi({ rules: [rule("CI / a")], checks: { main1: null } }));
  assert.deepEqual(noChecks.findings, []);
  assert.match(noChecks.unreadable, /HTTP 404/);
  const noMain = await check(fakeApi({ rules: [rule("CI / a")], mainRuns: [] }));
  assert.deepEqual(noMain.findings, []);
  assert.match(noMain.unreadable, /完了したCIが見つからない/);
  const thrown = await checkRequiredChecks("o/a", { fetchImpl: async () => { throw new Error("boom"); } });
  assert.strictEqual(thrown.unreadable, "boom");
});

test("renderRequiredChecks: 警告・取得できない・必須なし・問題なしを区別し、警告があるときだけ直し方を示す", () => {
  const ok = { repo: "o/ok", required: 1, findings: [], unreadable: null };
  const out = renderRequiredChecks([
    { repo: "o/ng", required: 1, findings: ["直近のmainのCIで報告されていない: `a|b`"], unreadable: null },
    { repo: "o/x", required: 0, findings: [], unreadable: "HTTP 403" },
    { repo: "o/none", required: 0, findings: [], unreadable: null },
    ok,
  ]);
  assert.match(out, /\| o\/ng \| ⚠️ .*`a\\\|b` \|/);
  assert.match(out, /\| o\/x \| 取得できません（HTTP 403） \|/);
  assert.match(out, /\| o\/none \| 必須チェックの指定なし \|/);
  assert.match(out, /\| o\/ok \| ✅ 問題なし \|/);
  assert.match(out, /dev-standards-adoption/);
  assert.doesNotMatch(renderRequiredChecks([ok]), /dev-standards-adoption/);
});
