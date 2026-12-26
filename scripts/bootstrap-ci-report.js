"use strict";

// bootstrap.jsの結果を、GitHub Actionsの警告・失敗の文面・Job Summaryに出す（issue #2107）。
// reusable-ci.ymlの`standards-check` jobは、BOT_TOKENの有無（値ではない）をHAS_BOT_TOKENで渡す。
// この変数が無いとき（手元での実行など）は、何も出さない。

const fs = require("node:fs");
const { spawnSync } = require("node:child_process");

const GUIDE_URL = "https://github.com/bamiyanapp/dev-standards/blob/main/docs/ai-ops/automerge/bot-token-setup.md";
// このworkflowを持つOrganization。別のOrganizationからの呼び出しには、secrets: inheritが効かない（issue #2169）
const HOME_OWNER = "bamiyanapp";
const REPAIRED = new Set(["created", "fixed"]);

// 複数行の文面を、1つのアノテーションにする
function annotate(level, message) {
  const escaped = message.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  console.log(`::${level}::${escaped}`);
}

// 呼び出し側が別のOrganizationのときだけ、secrets: inheritを原因の候補に挙げる。
// GITHUB_REPOSITORY_OWNERは、再利用workflowの中でも、呼び出し側のリポジトリの持ち主になる
function describeInheritCause(owner) {
  if (!owner || owner === HOME_OWNER) return "";
  return `原因の候補: 別のOrganization（${owner}）から呼び出しているため、ci.ymlの「secrets: inherit」では渡りません。「secrets:」の下に「BOT_TOKEN: \${{ secrets.BOT_TOKEN }}」と、名前を指定して渡してください。`;
}

function warnIfTokenMissing(env = process.env) {
  if (env.HAS_BOT_TOKEN !== "false") return;
  const cause = describeInheritCause(env.GITHUB_REPOSITORY_OWNER);
  annotate("warning", `BOT_TOKENが使えません。ドリフトの自動修復・自動マージ後の連鎖・拾い直しが、動きません。${cause}確かめ方と対処: ${GUIDE_URL}`);
}

// 後段のステップと同じ条件（git status --porcelain）で、作業ツリーの変更を調べる。
// 調べられないときは、一覧を出す側に倒す
function hasWorkingTreeChanges(repoRoot) {
  const { status, stdout } = spawnSync("git", ["status", "--porcelain"], { cwd: repoRoot, encoding: "utf8" });
  return status !== 0 || stdout.trim() !== "";
}

function describeRepaired(item) {
  return item.type === "symlink" ? `- \`${item.target}\`（リンク先: \`${item.expectedLinkValue}\`）` : `- \`${item.target}\`（コピー）`;
}

function buildSections(results, { hasToken, isPullRequest }) {
  const repaired = results.filter((item) => REPAIRED.has(item.status));
  const manual = results.filter((item) => item.status !== "ok" && !REPAIRED.has(item.status));
  const sections = [];

  if (repaired.length > 0) {
    const willPush = hasToken && isPullRequest;
    const reason = hasToken ? "PR以外の実行のため" : "BOT_TOKENが使えないため";
    const lead = willPush
      ? "自動で修復し、PRのブランチへpushします。pushに失敗したときは、次のどちらかで直します。"
      : `${reason}、修復を反映できません。次のどちらかで直します。`;
    sections.push({
      failed: !willPush,
      title: `修復が必要なリンク・ファイル（${repaired.length}件）`,
      lines: [
        lead,
        "",
        `1. BOT_TOKENを登録し、PRのCIを再実行する（手順: ${GUIDE_URL} ）`,
        "2. リポジトリのルートで`node dev-standards/scripts/bootstrap.js`を実行し、次の一覧をコミットする（Claudeに依頼できる）",
        "",
        ...repaired.map(describeRepaired),
      ],
    });
  }

  if (manual.length > 0) {
    sections.push({
      failed: true,
      title: `自動で直せないリンク・ファイル（${manual.length}件）`,
      lines: ["内容を確かめて、手で直してください。", "", ...manual.map((item) => `- \`${item.target}\`: ${item.detail}`)],
    });
  }

  return sections;
}

function reportResults(results, repoRoot, env = process.env) {
  if (env.HAS_BOT_TOKEN === undefined) return;
  // 修復したものがすべてgitの対象外なら、後段は「変更なし」とみなす。失敗しないため、一覧に含めない
  const effective = hasWorkingTreeChanges(repoRoot) ? results : results.filter((item) => !REPAIRED.has(item.status));
  const sections = buildSections(effective, {
    hasToken: env.HAS_BOT_TOKEN === "true",
    isPullRequest: env.GITHUB_EVENT_NAME === "pull_request",
  });

  for (const { failed, title, lines } of sections) {
    if (failed) annotate("error", [title, ...lines].join("\n"));
    if (env.GITHUB_STEP_SUMMARY) {
      fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `## ${title}\n\n${lines.join("\n")}\n\n`);
    }
  }
}

module.exports = { warnIfTokenMissing, reportResults };
