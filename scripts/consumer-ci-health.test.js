"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { sinceDate, checkRepo, render } = require("./consumer-ci-health");

const now = new Date("2026-11-21T00:00:00Z");
const res = (ok, status, json) => async () => ({ ok, status, json: async () => json });

test("sinceDate: 7日前の日付を返す", () => {
  assert.strictEqual(sinceDate(now), "2026-11-14");
});

test("checkRepo: startup_failureのrunを集める", async () => {
  const r = await checkRepo("o/a", {
    now,
    fetchImpl: res(true, 200, {
      workflow_runs: [{ name: "CI", html_url: "https://x/1", created_at: "t" }],
    }),
  });
  assert.strictEqual(r.runs.length, 1);
  assert.strictEqual(r.unreadable, null);
});

test("checkRepo: 読めない場合は失敗させず理由を返す", async () => {
  const r = await checkRepo("o/a", { now, fetchImpl: res(false, 404, {}) });
  assert.strictEqual(r.unreadable, "HTTP 404");
  const e = await checkRepo("o/a", {
    now,
    fetchImpl: async () => {
      throw new Error("boom");
    },
  });
  assert.strictEqual(e.unreadable, "boom");
});

test("render: 検知あり・読めなかった・なしを区別する", () => {
  const out = render([
    { repo: "o/a", unreadable: null, runs: [{ name: "CI", url: "https://x/1", createdAt: "t" }] },
    { repo: "o/b", unreadable: "HTTP 404", runs: [] },
    { repo: "o/c", unreadable: null, runs: [] },
  ]);
  assert.strictEqual(out.hasFindings, true);
  assert.match(out.markdown, /o\/a \| ❌ 1件/);
  assert.match(out.markdown, /o\/b \| ⚠️ 読めなかった（HTTP 404）/);
  assert.match(out.markdown, /o\/c \| ✅ なし/);
  assert.match(out.markdown, /https:\/\/x\/1/);
});

test("render: 全件なしならhasFindingsはfalse", () => {
  assert.strictEqual(render([{ repo: "o/c", unreadable: null, runs: [] }]).hasFindings, false);
});

test("checkRepoSettings: 設定の問題と読めない項目を返す（#1658）", async () => {
  const { checkRepoSettings, renderSettings } = require("./consumer-ci-health");
  const fetchImpl = async (url) => {
    if (url.endsWith("/actions/permissions/workflow")) return { ok: true, json: async () => ({ default_workflow_permissions: "write" }) };
    if (url.endsWith("/vulnerability-alerts")) return { ok: false, status: 404 };
    if (url.endsWith("/rulesets")) return { ok: true, json: async () => [] };
    if (url.includes("/contents/")) return { ok: false, status: 404 };
    return { ok: true, json: async () => ({ security_and_analysis: { secret_scanning: { status: "disabled" }, secret_scanning_push_protection: { status: "disabled" } } }) };
  };
  const result = await checkRepoSettings("bamiyanapp/example", { fetchImpl, token: "x" });
  assert.deepEqual(result.findings, ["secret scanningが無効", "secret scanning push protectionが無効", "Actionsの既定権限がwrite", "Dependabot alertsが無効", "rulesetが無い", "SECURITY.mdが無い"]);
  assert.match(renderSettings([result]), /secret scanningが無効/);
});

test("checkRepoSettings: push protectionの項目が無ければ無効と断定しない（#1658）", async () => {
  const { checkRepoSettings } = require("./consumer-ci-health");
  const fetchImpl = async (url) => {
    if (url.endsWith("/vulnerability-alerts")) return { ok: true, status: 204, json: async () => ({}) };
    if (url.endsWith("/rulesets")) return { ok: true, json: async () => [{}] };
    if (url.endsWith("/actions/permissions/workflow")) return { ok: true, json: async () => ({ default_workflow_permissions: "read" }) };
    if (url.endsWith("/contents/.github/SECURITY.md")) return { ok: true, json: async () => ({}) };
    if (url.includes("/contents/")) return { ok: false, status: 404 };
    return { ok: true, json: async () => ({ security_and_analysis: { secret_scanning: { status: "enabled" } } }) };
  };
  const result = await checkRepoSettings("bamiyanapp/example", { fetchImpl, token: "x" });
  assert.deepEqual(result.findings, []);
});

test("checkRepoSettings: Dependabot無効は理由つきopt-outで警告しない（#1658）", async () => {
  const { checkRepoSettings } = require("./consumer-ci-health");
  const base = (optOutText) => async (url) => {
    if (url.endsWith("/vulnerability-alerts")) return { ok: false, status: 404 };
    if (url.endsWith("/rulesets")) return { ok: true, json: async () => [{}] };
    if (url.endsWith("/actions/permissions/workflow")) return { ok: true, json: async () => ({ default_workflow_permissions: "read" }) };
    if (url.endsWith("/contents/SECURITY.md")) return { ok: true, json: async () => ({}) };
    if (url.endsWith("security-settings-opt-out.json")) {
      return { ok: true, json: async () => ({ content: Buffer.from(optOutText).toString("base64") }) };
    }
    if (url.includes("/contents/")) return { ok: false, status: 404 };
    return { ok: true, json: async () => ({ security_and_analysis: { secret_scanning: { status: "enabled" } } }) };
  };
  const ok = await checkRepoSettings("o/a", { fetchImpl: base('{"dependabotAlerts":"Renovateで代替する"}'), token: "x" });
  assert.deepEqual(ok.findings, []);
  const empty = await checkRepoSettings("o/a", { fetchImpl: base('{"dependabotAlerts":""}'), token: "x" });
  assert.match(empty.findings.join("、"), /理由が空/);
  assert.match(empty.findings.join("、"), /Dependabot alertsが無効/);
  const broken = await checkRepoSettings("o/a", { fetchImpl: base("not json"), token: "x" });
  assert.match(broken.findings.join("、"), /JSONとして読めない/);
});

test("buildReports: startup_failureと設定の警告を、別のissueに分ける（#2461）", () => {
  const { buildReports } = require("./consumer-ci-health");
  const ok = { repo: "o/a", findings: [], unreadable: [] };
  const warn = { repo: "o/b", findings: ["secret scanningが無効"], unreadable: [] };
  const settingsOnly = buildReports({ results: [{ repo: "o/a", runs: [] }], settings: [warn], requiredChecks: [ok] });
  assert.strictEqual(settingsOnly.startup.hasFindings, false, "設定の警告だけでは、startup_failureのissueを開かない");
  assert.strictEqual(settingsOnly.settings.hasFindings, true);
  assert.match(settingsOnly.settings.markdown, /startup_failureの検知は、別のissue/);
  const checksOnly = buildReports({ results: [{ repo: "o/a", runs: [] }], settings: [ok], requiredChecks: [warn] });
  assert.strictEqual(checksOnly.settings.hasFindings, true, "必須チェックの不一致も、設定の警告に含める");
  const failing = buildReports({ results: [{ repo: "o/a", runs: [{ name: "ci", url: "u", createdAt: "d" }] }], settings: [ok], requiredChecks: [ok] });
  assert.deepStrictEqual([failing.startup.hasFindings, failing.settings.hasFindings], [true, false], "起動失敗だけなら、設定のissueは開かない");
  const none = buildReports({ results: [{ repo: "o/a", runs: [] }], settings: [ok], requiredChecks: [ok] });
  assert.deepStrictEqual([none.startup.hasFindings, none.settings.hasFindings], [false, false]);
});

test("checkRepoSettings: 非公開の脆弱性報告が無効なら警告する（#1658）", async () => {
  const { checkRepoSettings } = require("./consumer-ci-health");
  const base = (enabled) => async (url) => {
    if (url.endsWith("/private-vulnerability-reporting")) return { ok: true, json: async () => ({ enabled }) };
    if (url.endsWith("/vulnerability-alerts")) return { ok: true, status: 204, json: async () => ({}) };
    if (url.endsWith("/rulesets")) return { ok: true, json: async () => [{}] };
    if (url.endsWith("/actions/permissions/workflow")) return { ok: true, json: async () => ({ default_workflow_permissions: "read" }) };
    if (url.endsWith("/contents/SECURITY.md")) return { ok: true, json: async () => ({}) };
    if (url.includes("/contents/")) return { ok: false, status: 404 };
    return { ok: true, json: async () => ({ security_and_analysis: { secret_scanning: { status: "enabled" } } }) };
  };
  const off = await checkRepoSettings("o/a", { fetchImpl: base(false), token: "x" });
  assert.deepEqual(off.findings, ["非公開の脆弱性報告が無効"]);
  const on = await checkRepoSettings("o/a", { fetchImpl: base(true), token: "x" });
  assert.deepEqual(on.findings, []);
});
