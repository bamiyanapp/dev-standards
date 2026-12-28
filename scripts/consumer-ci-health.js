"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { listConsumerRepositories } = require("./consumer-repositories");
const { checkRequiredChecks, renderRequiredChecks } = require("./consumer-required-checks");

// issue #1546。startup_failureは、壊れたworkflow自身では検知できない。
// 1件も起動しないため、参照側へ監視を入れても導入漏れが起きる。
// dev-standards側の定期workflowから、全参照側のrun一覧を読んで検知する。
// 対象の一覧は、docs/ci-cd/test-quality/consumer-repositories/consumer-repositories-02.mdから機械的に読む。

const DOC_PATH = path.join(__dirname, "..", "docs", "ci-cd", "test-quality", "consumer-repositories", "consumer-repositories-02.md");
const WINDOW_DAYS = 7;
const SECURITY_MD_PATHS = ["SECURITY.md", ".github/SECURITY.md", "docs/SECURITY.md"];
const OPT_OUT_FILE = ".github/security-settings-opt-out.json";

function sinceDate(now, days = WINDOW_DAYS) {
  return new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
}

// 読めない（404・403等）場合は、失敗させず「読めなかった」として返す
async function checkRepo(repo, { fetchImpl, token, now }) {
  const url =
    `https://api.github.com/repos/${repo}/actions/runs` +
    `?status=startup_failure&per_page=100&created=${encodeURIComponent(">=" + sinceDate(now))}`;
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) return { repo, unreadable: `HTTP ${res.status}`, runs: [] };
    const json = await res.json();
    const runs = (json.workflow_runs ?? []).map((r) => ({
      name: r.name,
      url: r.html_url,
      createdAt: r.created_at,
    }));
    return { repo, unreadable: null, runs };
  } catch (e) {
    return { repo, unreadable: String(e.message ?? e), runs: [] };
  }
}

// Dependabot alertsのopt-outがあるか。理由が書かれているときだけ有効。理由が空・JSONでない場合は警告する
function hasDependabotOptOut(optOut, { findings, unreadable }) {
  if (optOut.unreadable) {
    if (optOut.status !== 404) unreadable.push(`opt-out: ${optOut.unreadable}`);
    return false;
  }
  try {
    const text = Buffer.from(optOut.data.content ?? "", "base64").toString("utf-8");
    const reason = JSON.parse(text).dependabotAlerts;
    if (typeof reason === "string" && reason.trim() !== "") return true;
    findings.push(`${OPT_OUT_FILE}のdependabotAlertsの理由が空`);
  } catch {
    findings.push(`${OPT_OUT_FILE}がJSONとして読めない`);
  }
  return false;
}

// どれか1つでも読めれば有り。全て404なら無い。404以外で読めない場合は断定しない
function checkSecurityMd(securityMd, { findings, unreadable }) {
  if (securityMd.some((r) => !r.unreadable)) return;
  const failed = securityMd.find((r) => r.status !== 404);
  if (failed) unreadable.push(`SECURITY.md: ${failed.unreadable}`);
  else findings.push("SECURITY.mdが無い");
}

// issue #1658。BOT_TOKENなら参照側リポジトリの設定がAPIで読める。
// 読めない項目は失敗させず「読めなかった」として返す
async function checkRepoSettings(repo, { fetchImpl, token }) {
  const headers = {
    Accept: "application/vnd.github+json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const get = async (path) => {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}${path}`, { headers });
    if (!res.ok) return { unreadable: `HTTP ${res.status}`, status: res.status };
    return { data: await res.json() };
  };
  try {
    // issue #1658。SECURITY.mdは、ルート・.github/・docs/のどこにあってもよい。
    // Dependabot alertsを意図的に無効にする場合は、理由つきopt-outで明示する
    const [repoInfo, actionsPerm, dependabot, rulesets, securityMd, optOut, privateVuln] = await Promise.all([
      get(""),
      get("/actions/permissions/workflow"),
      get("/vulnerability-alerts"),
      get("/rulesets"),
      Promise.all(SECURITY_MD_PATHS.map((p) => get(`/contents/${p}`))),
      get(`/contents/${OPT_OUT_FILE}`),
      get("/private-vulnerability-reporting"),
    ]);
    const findings = [];
    const unreadable = [];
    const note = (label, result, check) => {
      if (result.unreadable) unreadable.push(`${label}: ${result.unreadable}`);
      else check(result.data);
    };
    note("リポジトリ情報", repoInfo, (data) => {
      const secretScanning = data.security_and_analysis?.secret_scanning?.status;
      if (secretScanning && secretScanning !== "enabled") findings.push("secret scanningが無効");
      // issue #1658。push protectionも同じsecurity_and_analysisから読む。
      // 項目自体が無い（プラン・可視性で返らない）場合は、無効と断定しない
      const pushProtection = data.security_and_analysis?.secret_scanning_push_protection?.status;
      if (pushProtection && pushProtection !== "enabled") findings.push("secret scanning push protectionが無効");
    });
    note("Actions既定権限", actionsPerm, (data) => {
      if (data.default_workflow_permissions === "write") findings.push("Actionsの既定権限がwrite");
    });
    // issue #1658。非公開の脆弱性報告も、BOT_TOKENで読める設定の1つ。
    // enabledが真偽値で返らない場合は、無効と断定せず「読めなかった」にする
    if (privateVuln.unreadable) unreadable.push(`非公開の脆弱性報告: ${privateVuln.unreadable}`);
    else if (privateVuln.data.enabled === false) findings.push("非公開の脆弱性報告が無効");
    else if (privateVuln.data.enabled !== true) unreadable.push("非公開の脆弱性報告: enabledが返らなかった");
    const dependabotOptOut = hasDependabotOptOut(optOut, { findings, unreadable });
    // vulnerability-alertsは、有効なら204、無効なら404
    if (dependabot.unreadable === "HTTP 404") {
      if (!dependabotOptOut) findings.push("Dependabot alertsが無効");
    } else if (dependabot.unreadable) unreadable.push(`Dependabot alerts: ${dependabot.unreadable}`);
    note("ruleset", rulesets, (data) => {
      if (Array.isArray(data) && data.length === 0) findings.push("rulesetが無い");
    });
    checkSecurityMd(securityMd, { findings, unreadable });
    return { repo, findings, unreadable };
  } catch (e) {
    return { repo, findings: [], unreadable: [String(e.message ?? e)] };
  }
}

function settingsState(r) {
  if (r.findings.length > 0) return `⚠️ ${r.findings.join("、")}`;
  if (r.unreadable.length > 0) return `読めなかった（${r.unreadable.join("、")}）`;
  return "✅ 問題なし";
}

function startupState(r) {
  if (r.unreadable) return `⚠️ 読めなかった（${r.unreadable}）`;
  return r.runs.length > 0 ? `❌ ${r.runs.length}件` : "✅ なし";
}

function renderSettings(results) {
  const lines = ["", "## 参照側のリポジトリ設定", "", "| リポジトリ | 状態 |", "|---|---|"];
  for (const r of results) lines.push(`| ${r.repo} | ${settingsState(r)} |`);
  return lines.join("\n") + "\n";
}

function render(results) {
  const failing = results.filter((r) => r.runs.length > 0);
  const unreadable = results.filter((r) => r.unreadable);
  const lines = [`## 参照側のstartup_failure（直近${WINDOW_DAYS}日）`, ""];
  lines.push("| リポジトリ | 状態 |", "|---|---|");
  for (const r of results) lines.push(`| ${r.repo} | ${startupState(r)} |`);
  for (const r of failing) {
    lines.push("", `### ${r.repo}`, "");
    for (const run of r.runs) lines.push(`- ${run.name}: ${run.url}（${run.createdAt}）`);
  }
  if (unreadable.length > 0) {
    lines.push("", "読めなかったリポジトリは、検知の対象外になっている。黙って飛ばさず、ここへ明記する。");
  }
  return { markdown: lines.join("\n") + "\n", hasFindings: failing.length > 0 };
}

// issue #2461。設定の警告だけで、startup_failureのissueが開いたままにならないよう、
// 結果を2つのトラッキングissueに分ける（#1820の本文の先頭で理由を示す方式は、やめた）。
//   startup: 壊れたworkflowの起動失敗（重要度高）
//   settings: リポジトリ設定・必須チェックの警告（情報）
function buildReports({ results, settings, requiredChecks }) {
  const rendered = render(results);
  const hasSettingsFindings = [...settings, ...requiredChecks].some((r) => r.findings.length > 0);
  const settingsLead = "リポジトリ設定と、必須チェックの警告である。startup_failureの検知は、別のissueで扱う。\n\n";
  return {
    startup: { hasFindings: rendered.hasFindings, markdown: rendered.markdown },
    settings: {
      hasFindings: hasSettingsFindings,
      markdown: settingsLead + renderSettings(settings) + renderRequiredChecks(requiredChecks),
    },
  };
}

async function main() {
  const repos = listConsumerRepositories(fs.readFileSync(DOC_PATH, "utf-8")).map((r) => r.repo);
  const opts = { fetchImpl: fetch, token: process.env.BOT_TOKEN || process.env.GITHUB_TOKEN, now: new Date() };
  const results = [];
  for (const repo of repos) results.push(await checkRepo(repo, opts));
  const settings = [];
  for (const repo of repos) settings.push(await checkRepoSettings(repo, opts));
  const requiredChecks = [];
  for (const repo of repos) requiredChecks.push(await checkRequiredChecks(repo, opts));
  // 必須チェックの不一致も、ルールセットの設定の問題なので、設定の警告に含める（#2099）
  const reports = buildReports({ results, settings, requiredChecks });
  console.log(reports.startup.markdown);
  console.log(reports.settings.markdown);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `has_startup_failure=${reports.startup.hasFindings}\n` +
        `startup_body<<EOF_STARTUP\n${reports.startup.markdown}EOF_STARTUP\n` +
        `has_settings_findings=${reports.settings.hasFindings}\n` +
        `settings_body<<EOF_SETTINGS\n${reports.settings.markdown}EOF_SETTINGS\n`,
    );
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { sinceDate, checkRepo, checkRepoSettings, render, renderSettings, buildReports };
