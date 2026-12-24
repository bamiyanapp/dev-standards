"use strict";

// issue #2099。参照側のルールセットが必須にしているのに、報告されないチェック名を探す。
// ジョブ名が変わると、旧名の必須チェックは「報告なし」のまま残り、PRがマージできなくなる（#2097）。
// consumer-ci-health.jsから呼ぶ。読めない場合も失敗させず、理由を返す。

const PER_PAGE = 100;
const MAX_PAGES = 5;
const MAX_OPEN_PRS = 5;
// この結論の実行は、ジョブが起動しきっていない。「報告なし」と断定する材料にしない
const UNSETTLED_CONCLUSIONS = ["action_required", "cancelled", "startup_failure", "stale"];

function requiredCheckNames(rules) {
  const names = rules
    .filter((rule) => rule.type === "required_status_checks")
    .flatMap((rule) => rule.parameters?.required_status_checks ?? [])
    .map((check) => check.context);
  return [...new Set(names)];
}

// runsは、新しい順。同じworkflowは、最新の実行だけを見る
function settledRuns(runs) {
  const latest = runs.filter((run, i) => runs.findIndex((r) => r.workflow_id === run.workflow_id) === i);
  return latest.length > 0 && latest.every((r) => r.status === "completed" && !UNSETTLED_CONCLUSIONS.includes(r.conclusion));
}

function createClient(repo, { fetchImpl, token }) {
  const get = async (path) => {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  // 必須チェックは、check runのほか、外部サービスのコミットステータスでも満たせる
  const reportedNames = async (sha) => {
    const names = new Set((await get(`/commits/${sha}/status?per_page=${PER_PAGE}`)).statuses.map((s) => s.context));
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const json = await get(`/commits/${sha}/check-runs?per_page=${PER_PAGE}&page=${page}`);
      for (const checkRun of json.check_runs) names.add(checkRun.name);
      if (page * PER_PAGE >= json.total_count) break;
    }
    return names;
  };
  return { get, reportedNames };
}

// mainの先頭は、CIを飛ばしたコミットのことがある。pushのCIが終わっている、最新のコミットを使う
async function latestMainSha(get, branch) {
  const { workflow_runs: runs } = await get(`/actions/runs?branch=${encodeURIComponent(branch)}&event=push&per_page=${PER_PAGE}`);
  const shas = [...new Set(runs.map((r) => r.head_sha))];
  return shas.find((sha) => settledRuns(runs.filter((r) => r.head_sha === sha)));
}

async function checkRequiredChecks(repo, opts) {
  const result = { repo, required: 0, findings: [], unreadable: null };
  try {
    const { get, reportedNames } = createClient(repo, opts);
    const { default_branch: branch } = await get("");
    const required = requiredCheckNames(await get(`/rules/branches/${encodeURIComponent(branch)}`));
    result.required = required.length;
    if (required.length === 0) return result;

    const mainSha = await latestMainSha(get, branch);
    if (!mainSha) return { ...result, unreadable: `${branch}で、完了したCIが見つからない` };
    const reported = await reportedNames(mainSha);

    // PRだけで動くチェックは、mainでは報告されない。直近のマージ済みPRの報告も合わせて見る
    const prs = await get(`/pulls?state=all&base=${encodeURIComponent(branch)}&sort=updated&direction=desc&per_page=${PER_PAGE}`);
    const [lastMerged] = prs.filter((pr) => pr.merged_at).sort((a, b) => b.merged_at.localeCompare(a.merged_at));
    if (lastMerged) for (const name of await reportedNames(lastMerged.head.sha)) reported.add(name);

    // 版上げのPRが止まっている間、mainは旧名を報告し続ける。開いているPRも、1件ずつ突き合わせる
    const openPrs = [];
    for (const pr of prs.filter((p) => p.state === "open").slice(0, MAX_OPEN_PRS)) {
      const { workflow_runs: runs } = await get(`/actions/runs?head_sha=${pr.head.sha}&event=pull_request&per_page=${PER_PAGE}`);
      if (settledRuns(runs)) openPrs.push({ number: pr.number, names: await reportedNames(pr.head.sha) });
    }

    const addFinding = (where, names) => {
      const list = names.map((n) => `\`${n}\``).join("・");
      if (names.length > 0) result.findings.push(`${where}で報告されていない: ${list}`);
    };
    addFinding(`直近の${branch}のCI`, required.filter((name) => !reported.has(name)));
    // mainでも報告されていない名前は、上で示した。PRごとに繰り返さない
    for (const pr of openPrs) addFinding(`開いているPR #${pr.number}`, required.filter((name) => reported.has(name) && !pr.names.has(name)));
    return result;
  } catch (e) {
    return { ...result, unreadable: String(e.message ?? e) };
  }
}

function renderRequiredChecks(results) {
  const lines = ["", "## 参照側の必須チェック（ルールセットと、報告された名前の突き合わせ）", "", "| リポジトリ | 状態 |", "|---|---|"];
  for (const r of results) {
    let state = "✅ 問題なし";
    if (r.unreadable) state = `取得できません（${r.unreadable}）`;
    else if (r.findings.length > 0) state = `⚠️ ${r.findings.join("、").replaceAll("|", "\\|")}`;
    else if (r.required === 0) state = "必須チェックの指定なし";
    lines.push(`| ${r.repo} | ${state} |`);
  }
  if (results.some((r) => r.findings.length > 0)) {
    lines.push(
      "",
      "報告されない名前が必須のまま残ると、PRがマージできない。直し方は、`dev-standards-adoption` Skillの手順5を参照する。",
    );
  }
  return lines.join("\n") + "\n";
}

module.exports = { requiredCheckNames, settledRuns, checkRequiredChecks, renderRequiredChecks };
