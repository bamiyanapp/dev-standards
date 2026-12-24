"use strict";

// dev-standards#1821: 承認（pull_request_review）をきっかけに、CIが通ったPRを自動でマージする。
// reusable-ci.ymlのmerge jobは、コードオーナー等の必須レビューの承認待ちのとき、警告とPRコメント
// （マーカー付き）を残して終了する。その後、人が承認しても、マージの処理は走らない。
// この処理は、承認を受けて、次の条件がすべて揃ったときだけ、マージする。
// - 承認の状態が「承認」で、承認が、PRの現在のコミットに対するものである
// - PRが開いていて、下書きでなく、同じリポジトリのブランチである（フォークは、対象外）
// - 「承認待ち」か「人の確認が必要」（自動マージ方針、dev-standards#1870）のマーカー付きコメントが残っている
//   （自動マージが意図されたPRだけが対象になる）
// - 「人の確認が必要」のPRでは、承認した人が、書き込み権限を持つ人である（botは数えない）
// - 現在のコミットで、CIの集約チェック（gatePattern）が成功している
// - コードスキャン（CodeQL）が、止める結果（failure等）を出していない。結果が未完了のときも、マージしない（dev-standards#1961）

const { mergePrWithRetry, deleteBranchIgnoringNotFound } = require("./mergePrWithRetry.js");
const { MANUAL_REVIEW_MARKER } = require("./autoMergePolicy.js");
const { evaluateCodeScanning } = require("./codeScanningGate.js");

const MARKER = "<!-- auto-merge-pending-review -->";

function findMarked(comments, markers = [MARKER, MANUAL_REVIEW_MARKER]) {
  return comments.find((comment) => typeof comment.body === "string" && markers.some((marker) => comment.body.includes(marker)));
}

// 承認した人が、書き込み権限を持つ人か。公開リポジトリでは、誰でも承認のレビューを送れる。
// 必須レビューの承認待ちは、GitHubのルールセットが権限を見る。自動マージ方針で止めたPRは、
// ルールセットが無いリポジトリでも対象になるため、ここで見る。確かめられないときは、falseにする
async function isHumanWriter({ github, context, core, user }) {
  if (!user || user.type === "Bot") return false;
  try {
    const { data } = await github.rest.repos.getCollaboratorPermissionLevel({ owner: context.repo.owner, repo: context.repo.repo, username: user.login });
    return data.permission === "admin" || data.permission === "write";
  } catch (error) {
    core.warning(`承認した人（${user.login}）の権限を確かめられませんでした: ${error.message}`);
    return false;
  }
}

// pr: GitHub APIのPR。reviewState・reviewCommitId: 承認イベントの内容。comments: PRのコメント。
// checkRuns: 現在のコミットのcheck run。gatePattern: 集約チェックの名前（正規表現の文字列）
// reviewerIsWriter: 承認した人が、書き込み権限を持つ人か（「人の確認が必要」のPRだけで見る）
// 戻り値: { ok, reason }。okがfalseのとき、reasonに、マージしない理由を入れる
function judge({ pr, reviewState, reviewCommitId, comments, checkRuns, gatePattern, reviewerIsWriter = false }) {
  if (String(reviewState).toLowerCase() !== "approved") return { ok: false, reason: `承認ではないレビュー（${reviewState}）のため、何もしません` };
  if (pr.state !== "open") return { ok: false, reason: `PRが開いていません（${pr.state}）` };
  if (pr.draft) return { ok: false, reason: "下書きのPRのため、マージしません" };
  if (!pr.head.repo || pr.head.repo.full_name !== pr.base.repo.full_name) {
    return { ok: false, reason: "同じリポジトリのブランチではない（フォーク等）ため、マージしません" };
  }
  if (reviewCommitId && reviewCommitId !== pr.head.sha) {
    return { ok: false, reason: "承認の後に、新しいコミットが追加されたため、マージしません（CIの再実行後に、あらためて承認してください）" };
  }
  if (!findMarked(comments)) {
    return { ok: false, reason: "「承認待ち」のコメントがないため、自動マージの対象ではありません（CIが完了していない、または自動マージが無効）" };
  }
  if (findMarked(comments, [MANUAL_REVIEW_MARKER]) && !reviewerIsWriter) {
    return { ok: false, reason: "人の確認が必要なPRですが、書き込み権限を持つ人の承認ではないため、マージしません" };
  }
  const gates = checkRuns.filter((run) => new RegExp(gatePattern).test(run.name));
  if (gates.length === 0) return { ok: false, reason: `集約チェック（${gatePattern}）が見つかりません` };
  const notSuccess = gates.filter((run) => run.status !== "completed" || run.conclusion !== "success");
  if (notSuccess.length > 0) {
    return { ok: false, reason: `集約チェックが成功していません（${notSuccess.map((run) => `${run.name}: ${run.conclusion ?? run.status}`).join("、")}）` };
  }
  const scan = evaluateCodeScanning(checkRuns);
  if (scan.state === "blocked") {
    return { ok: false, reason: `コードスキャンが、止める結果を出しているため、マージしません（${scan.runs.map((run) => `${run.name}: ${run.conclusion}`).join("、")}）` };
  }
  if (scan.state === "pending") {
    return { ok: false, reason: `コードスキャンの結果が出ていないため、マージしません（${scan.names.join("、")}）。完了後に、あらためて承認してください` };
  }
  return { ok: true, reason: "" };
}

async function dispatchPostMerge({ github, context, core, workflows, ref }) {
  for (const workflowId of workflows) {
    try {
      await github.rest.actions.createWorkflowDispatch({ owner: context.repo.owner, repo: context.repo.repo, workflow_id: workflowId, ref });
      console.log(`Dispatched post-merge workflow: ${workflowId}`);
    } catch (error) {
      core.warning(`マージ後workflow ${workflowId} を起動できませんでした: ${error.message}`);
    }
  }
}

async function mergeOnApproval({ github, context, core, gatePattern, postMergeWorkflows = [], tokenKind }) {
  const prNumber = context.payload.pull_request.number;
  const { data: pr } = await github.rest.pulls.get({ owner: context.repo.owner, repo: context.repo.repo, pull_number: prNumber });
  const comments = await github.paginate(github.rest.issues.listComments, {
    owner: context.repo.owner, repo: context.repo.repo, issue_number: prNumber, per_page: 100,
  });
  const checkRuns = await github.paginate(github.rest.checks.listForRef, {
    owner: context.repo.owner, repo: context.repo.repo, ref: pr.head.sha, per_page: 100,
  });
  const reviewerIsWriter = findMarked(comments, [MANUAL_REVIEW_MARKER])
    ? await isHumanWriter({ github, context, core, user: context.payload.review?.user })
    : false;
  const verdict = judge({
    pr,
    reviewState: context.payload.review?.state,
    reviewCommitId: context.payload.review?.commit_id,
    comments,
    checkRuns: Array.isArray(checkRuns) ? checkRuns : checkRuns.check_runs ?? [],
    gatePattern,
    reviewerIsWriter,
  });
  if (!verdict.ok) {
    console.log(`PR #${prNumber}: ${verdict.reason}`);
    return { merged: false, reason: verdict.reason };
  }

  const mergeSha = await mergePrWithRetry({ github, context, pullNumber: prNumber, expectedHeadSha: pr.head.sha, tokenKind });
  if (mergeSha === null) return { merged: false, reason: "マージできませんでした（詳細は、上のログを参照）" };
  core.setOutput("merge_sha", mergeSha);

  await deleteBranchIgnoringNotFound({ github, context, branchName: pr.head.ref });

  const marked = findMarked(comments);
  const marker = marked.body.includes(MARKER) ? MARKER : MANUAL_REVIEW_MARKER;
  try {
    await github.rest.issues.updateComment({
      owner: context.repo.owner, repo: context.repo.repo, comment_id: marked.id,
      body: `${marker}\n✅ 承認を受けて、自動でマージしました（${mergeSha.slice(0, 7)}）。`,
    });
  } catch (error) {
    core.warning(`承認待ちのコメントを更新できませんでした: ${error.message}`);
  }

  await dispatchPostMerge({ github, context, core, workflows: postMergeWorkflows, ref: pr.base.ref });
  return { merged: true, reason: "", sha: mergeSha };
}

module.exports = { MARKER, judge, mergeOnApproval };
