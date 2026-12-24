"use strict";

// notify-cd-failure複合actionの本体（issue #1452・#2058）。actions/github-scriptから呼ぶ。
// テストできるよう、github・context・coreを引数で受け取る（`.github/actions/*/*.test.js`）。
//
// 失敗のとき: 固定タイトルの未解決issueがあれば、失敗したrunの情報をコメントする。無ければ起票する。
//   実行毎に新規issueを積み重ねない。PRは、同名でもissueとして扱わない。
//   本文には、失敗した工程の名前と、直前に成功したrunのリンクを、分かるときだけ書く（`actions: read`が要る。無くても、通知は止めない）。
// 成功のとき（status: success）: 未解決のissueがあれば、成功に戻ったことをコメントする。起票はしない。閉じるかは、人が決める。

function runUrl(context) {
  return `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;
}

function buildBody(context, extra = {}) {
  const sha = context.sha.slice(0, 7);
  const lines = ["CDが失敗しました。", "", `- run: ${runUrl(context)}`, `- コミット: ${sha}`, `- ブランチ: ${context.ref}`];
  if (extra.failedSteps && extra.failedSteps.length > 0) {
    lines.push(`- 失敗した工程: ${extra.failedSteps.join("、")}`);
  }
  if (extra.lastSuccess) {
    lines.push(`- 直前に成功したrun: ${extra.lastSuccess.url}（コミット ${extra.lastSuccess.sha.slice(0, 7)}）`);
  }
  lines.push("", "失敗したジョブのログを確認してください。");
  return lines.join("\n");
}

function buildRecoveryBody(context) {
  const sha = context.sha.slice(0, 7);
  return `CDが成功に戻りました。\n\n- run: ${runUrl(context)}\n- コミット: ${sha}\n\nこのissueを閉じるかは、人が決めてください（自動では閉じません）。`;
}

// 失敗した工程の名前と、直前に成功したrunを調べる。権限・APIの失敗で、通知を止めない（取れた分だけ返す）
async function describeRun({ github, context, core }) {
  const { owner, repo } = context.repo;
  const extra = { failedSteps: [], lastSuccess: null };
  try {
    const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRun, { owner, repo, run_id: context.runId, filter: "latest" });
    for (const job of jobs) {
      if (job.conclusion !== "failure") continue;
      const failed = (job.steps || []).filter((step) => step.conclusion === "failure");
      if (failed.length === 0) extra.failedSteps.push(job.name);
      for (const step of failed) extra.failedSteps.push(`${job.name} / ${step.name}`);
    }
  } catch (error) {
    core.warning(`失敗した工程の名前を取得できませんでした（actions: read が要ります）: ${error.message}`);
  }
  try {
    const run = await github.rest.actions.getWorkflowRun({ owner, repo, run_id: context.runId });
    const list = await github.rest.actions.listWorkflowRuns({
      owner,
      repo,
      workflow_id: run.data.workflow_id,
      branch: run.data.head_branch,
      status: "success",
      per_page: 1,
    });
    const last = list.data.workflow_runs[0];
    if (last) extra.lastSuccess = { url: last.html_url, sha: last.head_sha };
  } catch (error) {
    core.warning(`直前に成功したrunを取得できませんでした（actions: read が要ります）: ${error.message}`);
  }
  return extra;
}

// 戻り値: コメントまたは起票したissue番号（文字列。成功で、対象が無いときは空）。出力`issue_number`にも設定する
async function syncIssue({ github, context, core, title, labels, status = "failure" }) {
  const { owner, repo } = context.repo;
  const open = await github.paginate(github.rest.issues.listForRepo, { owner, repo, state: "open" });
  const existing = open.find((issue) => !issue.pull_request && issue.title === title);

  let issueNumber;
  if (status === "success") {
    if (!existing) {
      core.setOutput("issue_number", "");
      return "";
    }
    await github.rest.issues.createComment({ owner, repo, issue_number: existing.number, body: buildRecoveryBody(context) });
    issueNumber = String(existing.number);
  } else {
    const body = buildBody(context, await describeRun({ github, context, core }));
    if (existing) {
      await github.rest.issues.createComment({ owner, repo, issue_number: existing.number, body });
      issueNumber = String(existing.number);
    } else {
      const created = await github.rest.issues.create({ owner, repo, title, body, labels });
      issueNumber = String(created.data.number);
    }
  }
  core.setOutput("issue_number", issueNumber);
  return issueNumber;
}

module.exports = { buildBody, buildRecoveryBody, describeRun, syncIssue };
