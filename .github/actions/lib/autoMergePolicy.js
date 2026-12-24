"use strict";

// dev-standards#1870: 自動マージ方針の判定（reusable-ci.ymlのmerge jobと、merge-pr actionで共通）。
// 次のどれかに当たるPRは、CIが成功しても自動マージせず、人の確認を残す。
// - `risk: high`ラベルが付いている
// - workflow・インフラ/IAM・認証/認可・CSP・DB移行・AI設定・依存更新の経路を変更している
// - 許可リスト（空なら制限しない）に無いアカウントが作成している
// CODEOWNERSとルールセットでも同じパスを守れるが、設定はリポジトリごとに人が行う。
// 設定が漏れていても止まるように、自動マージの側でも判定する。

// 人の確認を残したPRに付ける、PRコメントのマーカー（mergeOnApproval.jsが、承認後のマージの対象として読む）
const MANUAL_REVIEW_MARKER = "<!-- auto-merge-manual-review -->";

const MANUAL_REVIEW_PATTERNS = [
  { label: "CI/CD", pattern: /^\.github\/(workflows|actions)\// },
  { label: "CODEOWNERS", pattern: /(^|\/)CODEOWNERS$/ },
  { label: "AIツールの設定・指示書", pattern: /^(\.claude|\.cursor|\.gemini|\.vscode)\/|^\.mcp\.json$|^(CLAUDE|AGENTS|GEMINI)\.md$/ },
  { label: "依存更新の経路", pattern: /^(renovate\.json|default\.json|dev-standards)$/ },
  { label: "インフラ/IAM", pattern: /^infra\/|(^|\/)serverless[^/]*\.ya?ml$|(^|\/)template\.ya?ml$/ },
  // 認証/認可（issue #2180: claude[bot]を許可リストへ足しても、認証の共有コードは人の確認を残す）。
  // ファイル名にauth・login・cognitoを含むもの。authorのような語では止めない
  { label: "認証/認可", pattern: /(^|[^a-z])(auth(?!or)|login|cognito)|[a-z](Auth(?!or)|Login|Cognito)/ },
  { label: "CSP・セキュリティヘッダー", pattern: /(^|\/)csp\.[^/]+$/i },
  { label: "DB移行", pattern: /(^|\/)(migrations?|db\/migrate)\// },
];

function splitList(value, separator) {
  const items = Array.isArray(value) ? value : String(value ?? "").split(separator);
  return items.map((item) => String(item).trim()).filter(Boolean);
}

// author: PR作成者のログイン名。labels: ラベル名の配列。files: 変更ファイルのパスの配列
// allowedAuthors: 自動マージを許す作成者（配列、またはカンマ・改行区切り。空なら制限しない）
// extraPatterns: 参照側が足す、人の確認を残すパスの正規表現（配列、または改行区切り。
//   正規表現はカンマを含みうる（例: a{1,2}）ため、カンマでは区切らない）
// 戻り値: { manualReview, reasons }
function evaluateAutoMergePolicy({ author, labels = [], files = [], allowedAuthors = [], extraPatterns = [] } = {}) {
  const reasons = [];
  if (labels.includes("risk: high")) reasons.push("`risk: high`ラベルが付いています");

  const allowed = splitList(allowedAuthors, /[\n,]/).map((name) => name.toLowerCase());
  if (allowed.length > 0 && !allowed.includes(String(author ?? "").toLowerCase())) {
    reasons.push(`PRの作成者（${author}）が、自動マージの許可リストにありません`);
  }

  const patterns = [...MANUAL_REVIEW_PATTERNS];
  for (const source of splitList(extraPatterns, "\n")) {
    try {
      patterns.push({ label: `参照側が指定したパス（\`${source}\`）`, pattern: new RegExp(source) });
    } catch (error) {
      // 読めない指定を無視すると、守るはずのパスが自動マージされる。安全側に倒して止める
      reasons.push(`人の確認を残すパスの指定（\`${source}\`）を、正規表現として読めません: ${error.message}`);
    }
  }
  for (const { label, pattern } of patterns) {
    const matched = files.filter((file) => pattern.test(file));
    if (matched.length === 0) continue;
    const rest = matched.length > 5 ? ` ほか${matched.length - 5}件` : "";
    reasons.push(`${label}を変更しています: ${matched.slice(0, 5).map((file) => `\`${file}\``).join("、")}${rest}`);
  }
  return { manualReview: reasons.length > 0, reasons };
}

// pr: GitHub APIのPR（pulls.getの戻り値）。変更ファイルを取得して、方針を判定する
async function checkAutoMergePolicy({ github, context, pr, allowedAuthors, extraPatterns }) {
  const changed = await github.paginate(github.rest.pulls.listFiles, {
    owner: context.repo.owner, repo: context.repo.repo, pull_number: pr.number, per_page: 100,
  });
  const { reasons } = evaluateAutoMergePolicy({
    author: pr.user?.login,
    labels: (pr.labels ?? []).map((label) => label.name),
    // 対象のパスから外へ移動した変更も見つけるため、移動元のパスも見る
    files: [...new Set(changed.flatMap((file) => [file.filename, file.previous_filename].filter(Boolean)))],
    allowedAuthors,
    extraPatterns,
  });
  // 一覧のAPIは、3000件までしか返さない。全件を見られないときは、安全側に倒す
  if (changed.length < (pr.changed_files ?? 0)) {
    reasons.push(`変更ファイルが多く、すべてを確認できません（${pr.changed_files}件のうち${changed.length}件）`);
  }
  return { manualReview: reasons.length > 0, reasons };
}

// 失敗にはせず、警告・Job Summary・PRコメント（既存のコメントは更新）に残す
async function reportManualReview({ github, context, core, prNumber, reasons }) {
  const note = `PR #${prNumber} はCIを通過していますが、自動マージの方針により、人の確認が必要です。内容を確認し、手動でマージしてください（承認後の自動マージを設定している場合は、承認するとマージされます）。`;
  const list = reasons.map((reason) => `- ${reason}`).join("\n");
  core.warning(`${note}\n${list}`);
  await core.summary.addRaw(`\n⚠ ${note}\n\n${list}\n`).write();
  const target = { owner: context.repo.owner, repo: context.repo.repo };
  const body = `${MANUAL_REVIEW_MARKER}\n⚠ ${note}\n\n${list}`;
  try {
    const comments = await github.paginate(github.rest.issues.listComments, { ...target, issue_number: prNumber, per_page: 100 });
    const existing = comments.find((comment) => comment.body?.includes(MANUAL_REVIEW_MARKER));
    if (existing) await github.rest.issues.updateComment({ ...target, comment_id: existing.id, body });
    else await github.rest.issues.createComment({ ...target, issue_number: prNumber, body });
  } catch (error) {
    core.warning(`人の確認が必要なことを、PRにコメントできませんでした: ${error.message}`);
  }
}

module.exports = { MANUAL_REVIEW_MARKER, MANUAL_REVIEW_PATTERNS, evaluateAutoMergePolicy, checkAutoMergePolicy, reportManualReview };
