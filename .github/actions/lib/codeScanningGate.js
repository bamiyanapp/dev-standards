"use strict";

// dev-standards#1961: 自動マージの前に、コードスキャン（CodeQL）の新しい指摘（高・重大）が無いことを確かめる。
// GitHub Advanced Securityが付ける`CodeQL`のcheck runは、workflowのjobではない。
// そのため、集約チェック（checks-gate）の`needs:`に入らず、指摘が残ったままでも、自動マージされてしまう。
// このcheck runは、新しい指摘が無いと`success`になり、しきい値以上の新しい指摘があると`failure`になる。
//
// 判定（judgeCodeScanning）:
// - passed: コードスキャンのcheck runがあり、すべて成功した（または中立・スキップ）
// - none: コードスキャンを使っていない（check runが無く、CodeQLの解析jobも無い）→ そのまま通す
// - pending: 解析jobが走っている、または、結果のcheck runが未完了・未作成 → 待つ
// - failed: 新しい指摘がある、または、結果が取れなかった（failure・timed_out・action_required・cancelled）→ マージしない

const GHAS_APP_SLUG = "github-advanced-security";
const FAIL_CONCLUSIONS = new Set(["failure", "timed_out", "action_required", "cancelled", "stale"]);
const OK_CONCLUSIONS = new Set(["success", "neutral", "skipped"]);

function judgeCodeScanning(checkRuns) {
  const results = checkRuns.filter((run) => run.app?.slug === GHAS_APP_SLUG);
  const analyses = checkRuns.filter((run) => run.app?.slug === "github-actions" && /^CodeQL\s*\//.test(run.name));
  const unfinished = [...results, ...analyses].filter((run) => run.status !== "completed");
  const failed = results.filter((run) => run.status === "completed" && FAIL_CONCLUSIONS.has(run.conclusion));
  if (failed.length > 0) {
    return { state: "failed", detail: failed.map((run) => `${run.name}: ${run.conclusion}${run.output?.title ? `（${run.output.title}）` : ""}`).join("、") };
  }
  if (unfinished.length > 0) {
    return { state: "pending", detail: unfinished.map((run) => `${run.name}: ${run.status}`).join("、") };
  }
  if (results.length === 0) {
    // 解析jobは完了したが、結果のcheck runがまだ無い（アップロードの処理中）。解析jobがあるときだけ、待つ
    return analyses.length > 0 ? { state: "pending", detail: "解析の結果が、まだ反映されていません" } : { state: "none", detail: "" };
  }
  const notOk = results.filter((run) => !OK_CONCLUSIONS.has(run.conclusion));
  if (notOk.length > 0) return { state: "failed", detail: notOk.map((run) => `${run.name}: ${run.conclusion}`).join("、") };
  return { state: "passed", detail: "" };
}

// 結果が出るまで、待つ。timeoutMsを超えても、pendingなら、pendingのまま返す（呼び出し側が、マージしない）
async function waitForCodeScanning({ github, context, sha, timeoutMs = 600000, intervalMs = 20000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const checkRuns = await github.paginate(github.rest.checks.listForRef, {
      owner: context.repo.owner, repo: context.repo.repo, ref: sha, per_page: 100,
    });
    const verdict = judgeCodeScanning(checkRuns);
    if (verdict.state !== "pending" || Date.now() + intervalMs > deadline) return verdict;
    await sleep(intervalMs);
  }
}

module.exports = { judgeCodeScanning, waitForCodeScanning };
