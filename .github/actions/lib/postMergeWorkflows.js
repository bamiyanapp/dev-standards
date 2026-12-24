"use strict";

// dev-standards#1748: GITHUB_TOKENでマージすると、マージ先のon: pushのworkflow（配信・リリース等）が起動しない。
// workflow_dispatchは、GITHUB_TOKENでも起動できる（GitHubの仕様上の例外）ため、マージの後に、これで起動する。
// reusable-ci.ymlのmerge jobは、このファイルを読み込めない（自己参照の制約）。同じ処理を、インラインで持つ。
// 変更するときは、両方に入れる

// "a.yml, b.yml" を ["a.yml", "b.yml"] にする
function parseWorkflowList(text) {
  return (text || "").split(",").map((name) => name.trim()).filter(Boolean);
}

// workflows: 起動するworkflowのファイル名の配列。ref: マージ先のブランチ名
// tokenKind: マージに使ったトークンの種別（"BOT_TOKEN"・"GITHUB_TOKEN"。不明なら空）
// 起動の失敗は、警告だけにする。マージは済んでおり、jobを失敗にしても戻らないため
async function startPostMergeWorkflows({ github, context, core, workflows, ref, tokenKind }) {
  if (workflows.length === 0) {
    if (tokenKind === "GITHUB_TOKEN") {
      core.warning("GITHUB_TOKENでマージしたため、on: pushのworkflow（配信・リリース等）は起動しません。起動するには、BOT_TOKENを渡すか、マージ後に起動するworkflow（post_merge_workflows）を指定してください（dev-standards#1748）");
    }
    return;
  }
  for (const workflowId of workflows) {
    try {
      await github.rest.actions.createWorkflowDispatch({ owner: context.repo.owner, repo: context.repo.repo, workflow_id: workflowId, ref });
      console.log(`Dispatched post-merge workflow: ${workflowId}`);
    } catch (error) {
      const hint = error.status === 403 ? "。トークンに actions: write の権限が要ります（GITHUB_TOKENのときは、呼び出し側のjobのpermissionsに足す）" : "";
      core.warning(`マージ後workflow ${workflowId} を起動できませんでした: ${error.message}${hint}`);
    }
  }
}

module.exports = { parseWorkflowList, startPostMergeWorkflows };
