"use strict";

// dev-standards#1961: 自動マージの前に、コードスキャン（CodeQL）の結果を確かめる。
//
// 経緯: 参照側のPRで、CodeQLが重大度「高」の新しい指摘を出したのに、`チェックの集約`は成功のままで、
// 自動マージがPRをマージした。CodeQLは、独立したworkflow（reusable-codeql.yml）であり、
// その結果（github-advanced-security が付けるcheck run）は、`needs:` に入らないため。
//
// 判断（純関数 evaluateCodeScanning）:
// - CodeQLを使っていないPR（CodeQLの解析も、結果のcheck runも無い）: そのまま通す（従来どおり）
// - 解析または結果が、未完了: 待つ
// - 失敗・要対応（failure・action_required・timed_out・cancelled）が1件でもある: 止める
// - 解析が終わったのに、結果のcheck runが出ない: 少し待ってから、警告つきで通す（結果の掲示が無い設定のため）
// - それ以外（結果が成功）: 通す
//
// 権限: check runの読み取りに、新しい権限（checks: read）は要求しない（参照側の契約を変えないため）。
// 読み取れない場合（403・404）は、警告を出して通す。公開リポジトリと、BOT_TOKEN（repo権限）では、読み取れる。
//
// 注意: reusable-ci.yml の merge job は、このファイルを読み込めない（checkoutしないため）。
// BEGIN〜END の間を、インラインで複製している。変更するときは、両方に同じ修正を入れる
// （tests: codeScanningGate.test.js が、2つの本文が一致することを確かめる）

// BEGIN codeScanningGate
const CODE_SCANNING_RESULT_APP = "github-advanced-security";
const CODE_SCANNING_BLOCKING = ["failure", "action_required", "timed_out", "cancelled"];

function evaluateCodeScanning(checkRuns) {
  const analysis = checkRuns.filter((r) => r.app?.slug !== CODE_SCANNING_RESULT_APP && /^codeql/i.test(r.name ?? ""));
  const results = checkRuns.filter((r) => r.app?.slug === CODE_SCANNING_RESULT_APP);
  const all = [...analysis, ...results];
  if (all.length === 0) return { state: "none" };
  const unfinished = all.filter((r) => r.status !== "completed");
  if (unfinished.length > 0) return { state: "pending", names: unfinished.map((r) => r.name) };
  const blocking = all.filter((r) => CODE_SCANNING_BLOCKING.includes(r.conclusion));
  if (blocking.length > 0) {
    return { state: "blocked", runs: blocking.map((r) => ({ name: r.name, conclusion: r.conclusion, url: r.html_url })) };
  }
  if (results.length === 0) return { state: "result-missing" };
  return { state: "clear" };
}

async function checkCodeScanning({ github, context, sha, timeoutMs = 12 * 60 * 1000, resultGraceMs = 3 * 60 * 1000, intervalMs = 15000, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
  const started = Date.now();
  let missingSince = null;
  for (;;) {
    let checkRuns;
    try {
      checkRuns = await github.paginate(github.rest.checks.listForRef, { owner: context.repo.owner, repo: context.repo.repo, ref: sha, per_page: 100 });
    } catch (error) {
      if (error.status === 403 || error.status === 404) {
        return { allow: true, state: "unavailable", message: `コードスキャンの結果を読み取れないため、確認せずに進めます（${error.status}）。公開リポジトリか、BOT_TOKEN（repo権限）で、確認できます。` };
      }
      throw error;
    }
    const verdict = evaluateCodeScanning(checkRuns);
    if (verdict.state === "none") return { allow: true, state: "none", message: "CodeQLを使っていないため、コードスキャンの確認は不要です。" };
    if (verdict.state === "clear") return { allow: true, state: "clear", message: "コードスキャンに、止める指摘はありません。" };
    if (verdict.state === "blocked") {
      const list = verdict.runs.map((r) => `${r.name}（${r.conclusion}）${r.url ?? ""}`).join(" / ");
      return { allow: false, state: "blocked", message: `コードスキャンが、止める結果を出しています。自動マージしません: ${list}` };
    }
    if (verdict.state === "result-missing") {
      missingSince = missingSince ?? Date.now();
      if (Date.now() - missingSince >= resultGraceMs) {
        return { allow: true, state: "result-missing", message: "CodeQLの解析は終わりましたが、結果のcheck runが出ないため、確認せずに進めます。" };
      }
    } else {
      missingSince = null;
    }
    if (Date.now() - started >= timeoutMs) {
      return { allow: false, state: "timeout", message: `コードスキャンの完了を${Math.round(timeoutMs / 60000)}分待ちましたが、終わりません。確認できないため、自動マージしません。` };
    }
    await sleep(intervalMs);
  }
}
// END codeScanningGate

module.exports = { evaluateCodeScanning, checkCodeScanning };
