"use strict";

// dev-standards#1870: 自動マージ方針の判定（reusable-ci.ymlのmerge jobと、merge-pr actionで共通）。
// 次のどれかに当たるPRは、CIが成功しても自動マージせず、人の確認を残す。
// - `risk: high`ラベルが付いている
// - workflow・インフラ/IAM・認証/認可・CSP・DB移行・AI設定・依存更新の経路を変更している
// - 許可リストに無いアカウントが作成している（空のときは、所有者と既定のbotから導出する。#2653）
// CODEOWNERSとルールセットでも同じパスを守れるが、設定はリポジトリごとに人が行う。
// 設定が漏れていても止まるように、自動マージの側でも判定する。

// 人の確認を残したPRに付ける、PRコメントのマーカー（mergeOnApproval.jsが、承認後のマージの対象として読む）
const { WORKFLOW_FILE, compareVersions, isVersionBumpPair, parseChangeBlocks } = require("./workflowDiff");
const { classifyWorkflowChanges } = require("./workflowChangePolicy");

const MANUAL_REVIEW_MARKER = "<!-- auto-merge-manual-review -->";

// 認証/認可の名前の当て方（#2201）。1本の正規表現にすると複雑になるため、2本に分けて、どちらかに当たれば当てる
// 小文字の語（auth・login・cognito・oauth）は、直前が小文字でないときだけ当てる（単語の途中の偶然の一致を避ける）
// 大文字で始まる語（Auth・Login・Cognito）は、どこにあっても当てる。author・authorityは当てず、authorize系は当てる
const AUTH_LOWER = /(^|[^a-z])(auth(?!or(?!iz|is))|login|cognito|oauth)/;
const AUTH_UPPER = /Auth(?!or(?!iz|is))|Login|Cognito/;
const anyOf = (...patterns) => ({ test: (file) => patterns.some((pattern) => pattern.test(file)) });

const MANUAL_REVIEW_PATTERNS = [
  { label: "CI/CD", pattern: /^\.github\/(workflows|actions)\// },
  { label: "CODEOWNERS", pattern: /(^|\/)CODEOWNERS$/ },
  { label: "AIツールの設定・指示書", pattern: /^(\.claude|\.cursor|\.gemini|\.vscode)\/|^\.mcp\.json$|^(CLAUDE|AGENTS|GEMINI)\.md$/ },
  { label: "依存更新の経路", pattern: /^(renovate\.json|default\.json|dev-standards)$/ },
  { label: "インフラ/IAM", pattern: /^infra\/|(^|\/)serverless[^/]*\.ya?ml$|(^|\/)template\.ya?ml$/ },
  // 認証/認可（issue #2180: claude[bot]を許可リストへ足しても、認証の共有コードは人の確認を残す）。
  // ファイル名にauth・login・cognito・oauthを含むもの（当て方は、AUTH_LOWER・AUTH_UPPER）。大文字で始まる名前も当てる（#2201）
  // 文書（.md）は、コードではないため外す（#2278）。認証の共有コードは、これまでどおり止める
  { label: "認証/認可", pattern: anyOf(AUTH_LOWER, AUTH_UPPER), exclude: /\.md$/i },
  { label: "CSP・セキュリティヘッダー", pattern: /(^|\/)csp\.[^/]+$/i },
  { label: "DB移行", pattern: /(^|\/)(migrations?|db\/migrate)\// },
];

// ---- 版の数字だけの置き換え（issue #2278） ----
// Renovateが、workflowの`uses: bamiyanapp/dev-standards/...@vX.Y.Z`（と`self_ref`）の版を上げるだけのPRは、
// workflowの変更でも、人の確認を残さない。パスではなく、PRの差分（patch）の行を、1行ずつ確かめる。
// 安全側に倒す: 当てはまらないもの・読めないものは、すべて、これまでどおり人の確認を残す。
const BUMP_AUTHOR = "renovate[bot]";

// 1つのファイルの差分が、版の数字を上げるだけか（同じメジャーの中で、新しい版へ。メジャー更新・ダウングレードは除く）
function isVersionBumpOnly(file) {
  if (!file || file.status !== "modified" || file.previous_filename) return false;
  if (!WORKFLOW_FILE.test(String(file.filename ?? ""))) return false;
  const blocks = parseChangeBlocks(file.patch);
  if (!blocks || blocks.length === 0) return false;
  let newest = null;
  for (const { removed, added } of blocks) {
    if (removed.length === 0 || removed.length !== added.length) return false;
    for (let i = 0; i < removed.length; i++) {
      const version = isVersionBumpPair(removed[i], added[i]);
      if (!version) return false;
      if (newest && compareVersions(newest, version) !== 0) return false; // 1回の更新は、1つの新しい版にそろう
      newest = version;
    }
  }
  return true;
}

// 人の確認を残さない、版の数字だけの置き換えのファイル名の集合。作成者がRenovateのときだけ
function findVersionBumpFiles(author, diffs = []) {
  if (String(author ?? "").toLowerCase() !== BUMP_AUTHOR) return new Set();
  return new Set(diffs.filter(isVersionBumpOnly).map((file) => file.filename));
}

// Renovateが、dev-standardsサブモジュールの指すコミットだけを替える差分か。
// toio-Racing-Lab#427のように、workflowの版上げと一緒にdigestも替わると、
// 「依存更新の経路」だけで人の確認に回っていた。差分は1行だけを厳しく確かめる。
const SUBPROJECT_COMMIT_LINE = /^Subproject commit ([0-9a-f]{40})$/;
function isSubmoduleDigestOnly(file) {
  if (!file || file.filename !== "dev-standards" || file.status !== "modified" || file.previous_filename) return false;
  const blocks = parseChangeBlocks(file.patch);
  if (!blocks || blocks.length !== 1) return false;
  const { removed, added } = blocks[0];
  if (removed.length !== 1 || added.length !== 1) return false;
  const before = SUBPROJECT_COMMIT_LINE.exec(removed[0]);
  const after = SUBPROJECT_COMMIT_LINE.exec(added[0]);
  return Boolean(before && after && before[1] !== after[1]);
}

// 人の確認を残さない、サブモジュールのdigestだけの置き換えのファイル名の集合。作成者がRenovateのときだけ
function findSubmoduleDigestFiles(author, diffs = []) {
  if (String(author ?? "").toLowerCase() !== BUMP_AUTHOR) return new Set();
  return new Set(diffs.filter(isSubmoduleDigestOnly).map((file) => file.filename));
}

// 報告だけの段階: CI/CDのworkflowファイル1つの、安全な型かの結果を、理由の文に添える（報告が無いファイルは、名前だけ）
function describeFile(label, file, reports) {
  const name = `\`${file}\``;
  const report = label === "CI/CD" ? reports.get(file) : undefined;
  if (!report) return name;
  if (report.safe) return `${name}（報告のみ: 安全な型だけ（${report.kinds.join("・")}）。有効化したあとは、承認なしで自動マージの対象）`;
  return `${name}（報告のみ: 人の確認が要る型を含む。${report.reasons[0]}）`;
}

// 許可リストが空のときの既定のbot（#2653）。所有者は、呼び出し側（context.repo.owner）から渡す
const DEFAULT_ALLOWED_BOT_AUTHORS = ["renovate[bot]", "claude[bot]", "github-actions[bot]"];

// 明示指定を優先し、空のときだけ所有者＋既定botを導出する。`*`は、作成者を制限しない明示指定。
// 所有者が分からない直接呼び出しでは、導出できないため空のまま（制限しない）にする
function deriveAllowedAuthors(allowedAuthors, owner) {
  const explicit = splitList(allowedAuthors, /[\n,]/);
  if (explicit.length > 0) return explicit;
  const ownerName = String(owner ?? "").trim();
  return ownerName ? [ownerName, ...DEFAULT_ALLOWED_BOT_AUTHORS] : [];
}

function splitList(value, separator) {
  const items = Array.isArray(value) ? value : String(value ?? "").split(separator);
  return items.map((item) => String(item).trim()).filter(Boolean);
}

// author: PR作成者のログイン名。labels: ラベル名の配列。files: 変更ファイルのパスの配列
// allowedAuthors: 自動マージを許す作成者（配列、またはカンマ・改行区切り）。
//   空のときはowner（リポジトリ所有者）と既定bot（renovate/claude/github-actions）から導出し、
//   `*`のときは作成者を制限しない（#2653）
// extraPatterns: 参照側が足す、人の確認を残すパスの正規表現（配列、または改行区切り。
//   正規表現はカンマを含みうる（例: a{1,2}）ため、カンマでは区切らない）
// diffs: 変更ファイルの差分（pulls.listFilesの戻り値の要素: filename・status・patch・previous_filename）。
//   Renovateの、版の数字だけの置き換え（isVersionBumpOnly）を、CI/CDの判定から外すために使う。無ければ、外さない
// 戻り値: { manualReview, reasons }
function evaluateAutoMergePolicy({ author, labels = [], files = [], allowedAuthors = [], owner, extraPatterns = [], diffs = [] } = {}) {
  const reasons = [];
  if (labels.includes("risk: high")) reasons.push("`risk: high`ラベルが付いています");

  const allowed = deriveAllowedAuthors(allowedAuthors, owner).map((name) => name.toLowerCase());
  if (allowed.length > 0 && !allowed.includes("*") && !allowed.includes(String(author ?? "").toLowerCase())) {
    // 失敗にはしない。reportManualReviewが、警告・Job Summary・PRコメントを残して正常終了させる
    reasons.push(`PRの作成者（${author}）が、自動マージの許可リスト（${allowed.join("、")}）にありません`);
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
  const submoduleDigests = findSubmoduleDigestFiles(author, diffs);
  // issue #2279（報告だけの段階）: workflowの変更が、安全な型だけかを、理由の文に書き添える。判定は、変えない
  const workflowReports = new Map(classifyWorkflowChanges(diffs).map((report) => [report.filename, report]));
  for (const { label, pattern, exclude } of patterns) {
    const matched = files.filter(
      (file) =>
        pattern.test(file) &&
        !(exclude && exclude.test(file)) &&
        !(label === "CI/CD" && versionBumps.has(file)) &&
        !(label === "依存更新の経路" && submoduleDigests.has(file))
    );
    if (matched.length === 0) continue;
    const rest = matched.length > 5 ? ` ほか${matched.length - 5}件` : "";
    const named = matched.slice(0, 5).map((file) => describeFile(label, file, workflowReports));
    reasons.push(`${label}を変更しています: ${named.join("、")}${rest}`);
  }
  return { manualReview: reasons.length > 0, reasons };
}

// pr: GitHub APIのPR（pulls.getの戻り値）。変更ファイルを取得して、方針を判定する
async function checkAutoMergePolicy({ github, context, pr, allowedAuthors, owner, extraPatterns }) {
  const changed = await github.paginate(github.rest.pulls.listFiles, {
    owner: context.repo.owner, repo: context.repo.repo, pull_number: pr.number, per_page: 100,
  });
  const { reasons } = evaluateAutoMergePolicy({
    author: pr.user?.login,
    labels: (pr.labels ?? []).map((label) => label.name),
    // 対象のパスから外へ移動した変更も見つけるため、移動元のパスも見る
    files: [...new Set(changed.flatMap((file) => [file.filename, file.previous_filename].filter(Boolean)))],
    allowedAuthors,
    owner: owner ?? context.repo.owner,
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

module.exports = { MANUAL_REVIEW_MARKER, MANUAL_REVIEW_PATTERNS, DEFAULT_ALLOWED_BOT_AUTHORS, deriveAllowedAuthors, evaluateAutoMergePolicy, checkAutoMergePolicy, reportManualReview, isVersionBumpOnly, findVersionBumpFiles, isSubmoduleDigestOnly, findSubmoduleDigestFiles };
