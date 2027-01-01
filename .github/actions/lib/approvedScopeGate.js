"use strict";

// dev-standards#2726: 承認範囲のAPI側。GitHubから、issue・ラベルの記録・コメント・権限・CODEOWNERSを集め、
// approvedScope.js（副作用の無い検証）へ渡す。失敗・欠落は、必ず「承認なし」へ倒す（フェイルクローズ）。

const {
  SCOPE_LABEL,
  parseApprovedScope,
  scopeHash,
  parseIssueRefs,
  verifyScopeApproval,
  latestLabelEvent,
  parseCodeowners,
} = require("./approvedScope");

const WRITE_PERMISSIONS = new Set(["admin", "maintain", "write"]);

async function canWrite({ github, context, username }) {
  if (!username) return null;
  try {
    const { data } = await github.rest.repos.getCollaboratorPermissionLevel({ owner: context.repo.owner, repo: context.repo.repo, username });
    return WRITE_PERMISSIONS.has(data.permission);
  } catch {
    // 確かめられないときは、null（verifyScopeApprovalが、承認なしにする）
    return null;
  }
}

// PR本文が参照する全てのissueを検証する。全てが承認済みのときだけ、承認する（範囲は、和集合）
async function resolveApprovedScope({ github, context, pr }) {
  const refs = parseIssueRefs(pr?.body);
  if (refs.length === 0) return { approved: false, paths: [], issues: [], reasons: ["PR本文が参照する issue がありません（`Closes #N` か `Refs #N`）"] };

  const target = { owner: context.repo.owner, repo: context.repo.repo };
  const paths = new Set();
  const reasons = [];
  for (const number of refs) {
    try {
      const { data: issue } = await github.rest.issues.get({ ...target, issue_number: number });
      if (issue.pull_request) {
        reasons.push(`#${number}: issue ではなく PR のため、承認の根拠にできません`);
        continue;
      }
      const events = await github.paginate(github.rest.issues.listEvents, { ...target, issue_number: number, per_page: 100 });
      const comments = await github.paginate(github.rest.issues.listComments, { ...target, issue_number: number, per_page: 100 });
      const approver = latestLabelEvent(events)?.actor?.login;
      const result = verifyScopeApproval({
        body: issue.body,
        labels: (issue.labels ?? []).map((label) => (typeof label === "string" ? label : label.name)),
        labelEvents: events,
        comments,
        approverCanWrite: await canWrite({ github, context, username: approver }),
      });
      if (result.approved) result.paths.forEach((path) => paths.add(path));
      else reasons.push(`#${number}: ${result.reason}`);
    } catch (error) {
      reasons.push(`#${number}: 確認に失敗しました（${error.message}）`);
    }
  }
  if (reasons.length > 0) return { approved: false, paths: [], issues: refs, reasons };
  return { approved: true, paths: [...paths], issues: refs, reasons: [] };
}

// CODEOWNERSを、GitHubが探す順（.github/・ルート・docs/）に、最初に見つかったものを読む。
// どこにも無い（404）なら、守るパスは無い（空の配列）。それ以外の失敗は、例外を投げる（呼び出し側が、安全側に倒す）
async function loadCodeowners({ github, context, pr }) {
  for (const path of [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"]) {
    try {
      const { data } = await github.rest.repos.getContent({ owner: context.repo.owner, repo: context.repo.repo, path, ref: pr?.base?.ref });
      return parseCodeowners(Buffer.from(data.content ?? "", data.encoding ?? "base64").toString("utf8"));
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
  return [];
}

// 承認ラベルが付いた時に呼ぶ。付与者の権限を確かめ、範囲のハッシュを、コメントへ記録する。
// 権限が無い・範囲を読めないときは、ラベルを外して、理由をコメントする（承認が、中途半端に残らないように）
async function recordScopeApproval({ github, context, issueNumber, actor }) {
  const target = { owner: context.repo.owner, repo: context.repo.repo };
  const { data: issue } = await github.rest.issues.get({ ...target, issue_number: issueNumber });
  if (issue.pull_request) return { recorded: false, reason: "PRは対象外" };

  const reject = async (message) => {
    try {
      await github.rest.issues.removeLabel({ ...target, issue_number: issueNumber, name: SCOPE_LABEL });
    } catch {
      // 既に外れている場合は、そのまま進む
    }
    await github.rest.issues.createComment({ ...target, issue_number: issueNumber, body: `\`${SCOPE_LABEL}\` ラベルを外しました。${message}` });
    return { recorded: false, reason: message };
  };

  if ((await canWrite({ github, context, username: actor })) !== true) {
    return reject("承認できるのは、リポジトリの書き込み権限がある人だけです（権限を確かめられない場合も、承認しません）。");
  }
  const scope = parseApprovedScope(issue.body);
  if (!scope.ok) return reject(`変更範囲を読めません: ${scope.errors.join(" / ")}`);

  const hash = scopeHash(issue.body);
  const list = scope.paths.map((path) => `- \`${path}\``).join("\n");
  await github.rest.issues.createComment({
    ...target,
    issue_number: issueNumber,
    body: `変更範囲の承認を記録しました（承認者: ${actor}）。\n\n場所:\n${list}\n\n内容: ${scope.summary}\n\nこの範囲の節を書き換えると、承認は無効になります。書き換えたら、\`${SCOPE_LABEL}\` ラベルを付け直してください。\n<!-- scope-hash:${hash} -->`,
  });
  return { recorded: true, hash, paths: scope.paths };
}

module.exports = { resolveApprovedScope, loadCodeowners, recordScopeApproval };
