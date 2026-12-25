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
  // 文書（.md）は、コードではないため外す（#2278）。認証の共有コードは、これまでどおり止める
  { label: "認証/認可", pattern: /(^|[^a-z])(auth(?!or)|login|cognito)|[a-z](Auth(?!or)|Login|Cognito)/, exclude: /\.md$/i },
  { label: "CSP・セキュリティヘッダー", pattern: /(^|\/)csp\.[^/]+$/i },
  { label: "DB移行", pattern: /(^|\/)(migrations?|db\/migrate)\// },
];

// ---- 版の数字だけの置き換え（issue #2278） ----
// Renovateが、workflowの`uses: bamiyanapp/dev-standards/...@vX.Y.Z`（と`self_ref`）の版を上げるだけのPRは、
// workflowの変更でも、人の確認を残さない。パスではなく、PRの差分（patch）の行を、1行ずつ確かめる。
// 安全側に倒す: 当てはまらないもの・読めないものは、すべて、これまでどおり人の確認を残す。
const BUMP_AUTHOR = "renovate[bot]";
const WORKFLOW_FILE = /^\.github\/workflows\/[^/]+\.ya?ml$/;
// 版は、`vX.Y.Z`だけ。`@main`・SHA・`v1.2.3-evil`・行末のコメントは、当てはまらない
const PIN_LINE = /^([ \t]*(?:-[ \t]+)?uses:[ \t]+bamiyanapp\/dev-standards\/[A-Za-z0-9_.\/-]+@)v(\d+)\.(\d+)\.(\d+)[ \t]*$/;
const SELF_REF_LINE = /^([ \t]*self_ref:[ \t]*["']?)v(\d+)\.(\d+)\.(\d+)(["']?[ \t]*)$/;

function parseVersionLine(line) {
  const pin = PIN_LINE.exec(line);
  if (pin) return { prefix: pin[1], suffix: "", version: pin.slice(2, 5).map(Number) };
  const selfRef = SELF_REF_LINE.exec(line);
  if (selfRef) return { prefix: selfRef[1], suffix: selfRef[5], version: selfRef.slice(2, 5).map(Number) };
  return null;
}

function compareVersions(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

// 1つのファイルの差分が、版の数字を上げるだけか（同じメジャーの中で、新しい版へ。メジャー更新・ダウングレードは除く）
function isVersionBumpOnly(file) {
  if (!file || file.status !== "modified" || file.previous_filename) return false;
  if (!WORKFLOW_FILE.test(String(file.filename ?? ""))) return false;
  if (typeof file.patch !== "string" || file.patch === "") return false;
  const removed = [];
  const added = [];
  for (const line of file.patch.split("\n")) {
    if (line.startsWith("@@") || line.startsWith(" ") || line === "") continue;
    if (line.startsWith("-")) removed.push(line.slice(1));
    else if (line.startsWith("+")) added.push(line.slice(1));
    else return false; // "\ No newline at end of file" など、読めない行は、止める
  }
  if (removed.length === 0 || removed.length !== added.length) return false;
  let newest = null;
  for (let i = 0; i < removed.length; i++) {
    const before = parseVersionLine(removed[i]);
    const after = parseVersionLine(added[i]);
    if (!before || !after || before.prefix !== after.prefix || before.suffix !== after.suffix) return false;
    if (before.version[0] !== after.version[0] || compareVersions(after.version, before.version) <= 0) return false;
    if (newest && compareVersions(newest, after.version) !== 0) return false; // 1回の更新は、1つの新しい版にそろう
    newest = after.version;
  }
  return true;
}

// 人の確認を残さない、版の数字だけの置き換えのファイル名の集合。作成者がRenovateのときだけ
function findVersionBumpFiles(author, diffs = []) {
  if (String(author ?? "").toLowerCase() !== BUMP_AUTHOR) return new Set();
  return new Set(diffs.filter(isVersionBumpOnly).map((file) => file.filename));
}

function splitList(value, separator) {
  const items = Array.isArray(value) ? value : String(value ?? "").split(separator);
  return items.map((item) => String(item).trim()).filter(Boolean);
}

// author: PR作成者のログイン名。labels: ラベル名の配列。files: 変更ファイルのパスの配列
// allowedAuthors: 自動マージを許す作成者（配列、またはカンマ・改行区切り。空なら制限しない）
// extraPatterns: 参照側が足す、人の確認を残すパスの正規表現（配列、または改行区切り。
//   正規表現はカンマを含みうる（例: a{1,2}）ため、カンマでは区切らない）
// diffs: 変更ファイルの差分（pulls.listFilesの戻り値の要素: filename・status・patch・previous_filename）。
//   Renovateの、版の数字だけの置き換え（isVersionBumpOnly）を、CI/CDの判定から外すために使う。無ければ、外さない
// 戻り値: { manualReview, reasons }
function evaluateAutoMergePolicy({ author, labels = [], files = [], allowedAuthors = [], extraPatterns = [], diffs = [] } = {}) {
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
  const versionBumps = findVersionBumpFiles(author, diffs);
  for (const { label, pattern, exclude } of patterns) {
    const matched = files.filter(
      (file) => pattern.test(file) && !(exclude && exclude.test(file)) && !(label === "CI/CD" && versionBumps.has(file))
    );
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
    diffs: changed,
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

module.exports = { MANUAL_REVIEW_MARKER, MANUAL_REVIEW_PATTERNS, evaluateAutoMergePolicy, checkAutoMergePolicy, reportManualReview, isVersionBumpOnly, findVersionBumpFiles };
