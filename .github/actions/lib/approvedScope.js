"use strict";

// dev-standards#2726: 着手前に人が承認した「変更範囲」の中なら、影響の大きい変更も、テストが通れば自動マージする。
// このファイルは、範囲の解析・承認の検証・パスの照合だけを行う、副作用の無い関数の集まりである。
// APIの呼び出し（issueの取得・権限の確認）は、呼び出し側が行い、結果を引数で渡す。
//
// 安全側の原則（フェイルクローズ）: 読めない・確かめられない・欠けているときは、必ず「承認なし」を返す。
// 承認なしのPRは、今までどおり、人の確認に回る。

const crypto = require("node:crypto");

const SCOPE_LABEL = "scope-approved";
// 承認を記録するボット。ラベルが付いた時に、範囲の節のハッシュを、コメントへ残す
const SCOPE_RECORDER = "github-actions[bot]";
const SCOPE_HASH_PATTERN = /<!-- scope-hash:([0-9a-f]{32}) -->/;
const SCOPE_HEADING = /^##[ \t]*承認する変更範囲[ \t]*$/m;

const time = (value) => {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
};

const normalizeText = (text) => String(text ?? "").replace(/\r\n?/g, "\n");

// 範囲の節（見出しの次の行から、次の「## 」か、末尾まで）。無ければ null
function extractScopeSection(body) {
  const text = normalizeText(body);
  const heading = SCOPE_HEADING.exec(text);
  if (!heading) return null;
  const rest = text.slice(heading.index + heading[0].length);
  const next = /^##[ \t]/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

// 空白と行末の違いで、ハッシュが変わらないようにそろえる
function canonicalSection(section) {
  return section
    .split("\n")
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter((line) => line !== "")
    .join("\n");
}

function scopeHash(body) {
  const section = extractScopeSection(body);
  if (section === null) return null;
  return crypto.createHash("sha256").update(canonicalSection(section)).digest("hex").slice(0, 32);
}

// 1つの指定を、照合に使う形へそろえる。広すぎる・外へ抜ける指定は、エラーを返す
function normalizePattern(raw) {
  let pattern = String(raw).trim();
  while (pattern.startsWith("./")) pattern = pattern.slice(2);
  pattern = pattern.replace(/^\/+/, "");
  if (pattern === "" || /^[*/.]*$/.test(pattern)) return { error: `\`${raw}\` は、広すぎます（範囲を具体的な場所にしてください）` };
  if (pattern.split("/").includes("..")) return { error: `\`${raw}\` は、親のディレクトリへ抜ける指定のため、使えません` };
  if (/^\*\*?(\/|$)/.test(pattern)) return { error: `\`${raw}\` は、先頭が * のため、広すぎます` };
  return { pattern };
}

function parseApprovedScope(body) {
  const section = extractScopeSection(body);
  const fail = (...errors) => ({ ok: false, paths: [], summary: "", errors });
  if (section === null) return fail("`## 承認する変更範囲` の節がありません");

  const paths = [];
  const errors = [];
  const summaries = [];
  for (const line of section.split("\n")) {
    const place = /^[ \t]*[-*][ \t]*場所[:：][ \t]*(.*)$/.exec(line);
    if (place) {
      for (const token of place[1].matchAll(/`([^`]+)`/g)) {
        const result = normalizePattern(token[1]);
        if (result.error) errors.push(result.error);
        else paths.push(result.pattern);
      }
      continue;
    }
    const content = /^[ \t]*[-*][ \t]*内容[:：][ \t]*(.*)$/.exec(line);
    if (content && content[1].trim() !== "") summaries.push(content[1].trim());
  }
  if (errors.length > 0) return fail(...errors);
  if (paths.length === 0) return fail("`- 場所:` に、バッククォートで囲んだパスがありません");
  if (summaries.length === 0) return fail("`- 内容:` がありません（変わる内容を書いてください）");
  return { ok: true, paths: [...new Set(paths)], summary: summaries.join(" "), errors: [] };
}

// globを、正規表現の本体（前後のアンカー無し）へ。正規表現の記号は、そのままの文字として扱う
function globToSource(glob) {
  let source = "";
  for (let i = 0; i < glob.length; i += 1) {
    const char = glob[i];
    if (char === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          source += "(?:.*/)?";
          i += 2;
        } else {
          source += ".*";
          i += 1;
        }
      } else {
        source += "[^/]*";
      }
    } else {
      source += char.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  return source;
}

const globToRegExp = (glob) => new RegExp(`^${globToSource(glob)}$`);

function isPathInScope(file, paths = []) {
  let target = String(file ?? "");
  while (target.startsWith("./")) target = target.slice(2);
  return paths.some((pattern) => {
    if (pattern.endsWith("/")) return target.startsWith(pattern);
    if (pattern.includes("*")) return globToRegExp(pattern).test(target);
    return target === pattern;
  });
}

// ---- CODEOWNERS ----
// GitHubの設定（ルールセット）が「コードオーナーのレビューを必須」にしていると、CODEOWNERSが守るパスは、
// 自動マージ側で免除しても、GitHubが止める。免除の対象から外して、失敗するマージを試みない（#2726の決定事項4）。
function parseCodeowners(text) {
  const entries = [];
  for (const raw of normalizeText(text).split("\n")) {
    const line = raw.replace(/(^|\s)#.*$/, "").trim();
    if (line === "") continue;
    const [pattern, ...owners] = line.split(/\s+/);
    if (owners.length === 0) continue;
    const dirOnly = pattern.endsWith("/");
    const bare = pattern.replace(/\/+$/, "");
    const anchored = bare.startsWith("/") || bare.replace(/^\//, "").includes("/");
    const body = globToSource(bare.replace(/^\//, ""));
    const prefix = anchored ? "" : "(?:.*/)?";
    const regexp = new RegExp(`^${prefix}${body}${dirOnly ? "/.*" : "(?:/.*)?"}$`);
    entries.push({ pattern, regexp });
  }
  return entries;
}

const isCodeownersProtected = (file, entries = []) => {
  let target = String(file ?? "");
  while (target.startsWith("./")) target = target.slice(2);
  return entries.some((entry) => entry.regexp.test(target));
};

// 最後に、承認ラベルが付けられた記録（付け直しがあれば、最新のもの）
function latestLabelEvent(events = []) {
  const labeled = events
    .filter((event) => event?.event === "labeled" && event.label?.name === SCOPE_LABEL && time(event.created_at) !== null)
    .sort((a, b) => time(a.created_at) - time(b.created_at));
  return labeled[labeled.length - 1] ?? null;
}

// PR本文の「Closes #N」「Fixes #N」「Resolves #N」「Refs #N」（同じリポジトリだけ）
function parseIssueRefs(prBody) {
  const numbers = new Set();
  for (const match of String(prBody ?? "").matchAll(/\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?|refs?)[ \t]*:?[ \t]+#(\d+)/gi)) {
    numbers.add(Number(match[1]));
  }
  return [...numbers].sort((a, b) => a - b);
}

// issue 1件の承認を検証する。引数は、呼び出し側が、APIから集めたもの
//   body: issue本文 / labels: ラベル名の配列 / labelEvents: issueのイベント（event・label・actor・created_at）
//   comments: issueのコメント / approverCanWrite: ラベルの付与者が書き込み権限を持つか（確かめられなければ null）
function verifyScopeApproval({ body, labels = [], labelEvents = [], comments = [], approverCanWrite } = {}) {
  const no = (reason) => ({ approved: false, reason, paths: [], approver: null });
  if (!labels.includes(SCOPE_LABEL)) return no(`\`${SCOPE_LABEL}\` ラベルがありません`);

  const scope = parseApprovedScope(body);
  if (!scope.ok) return no(`変更範囲を読めません: ${scope.errors.join(" / ")}`);

  const latest = latestLabelEvent(labelEvents);
  if (!latest) return no("承認ラベルを付けた記録が、見つかりません");

  if (approverCanWrite !== true) return no("承認ラベルを付けた人に、書き込み権限があることを確かめられません");

  const labeledAt = time(latest.created_at);
  const records = comments
    .filter((comment) => comment?.user?.login === SCOPE_RECORDER && time(comment.created_at) !== null && time(comment.created_at) >= labeledAt)
    .map((comment) => ({ hash: SCOPE_HASH_PATTERN.exec(String(comment.body ?? ""))?.[1], at: time(comment.created_at) }))
    .filter((record) => record.hash)
    .sort((a, b) => a.at - b.at);
  const record = records[records.length - 1];
  if (!record) return no("承認の記録（範囲のハッシュ）が、見つかりません");

  if (record.hash !== scopeHash(body)) return no("承認の後に、変更範囲の節が書き換えられました。承認し直してください");
  return { approved: true, reason: "", paths: scope.paths, summary: scope.summary, approver: latest.actor?.login ?? null };
}

// 承認の範囲の中でも、常に人が確認するパス。自動マージの判定そのものと、承認者の設定（CODEOWNERS）
// 判定を緩める変更が、誰の確認も無く入ることを防ぐ（dev-standards#2726 の決定事項 1）
const FIXED_MANUAL_PATTERNS = [
  /(^|\/)CODEOWNERS$/,
  /^\.github\/actions\/merge-pr\//,
  /^\.github\/actions\/lib\/(autoMergePolicy|approvedScope|mergeOnApproval|mergePrWithRetry|codeScanningGate|riskLabels|workflowChangePolicy|workflowDiff)[^/]*$/,
  /^\.github\/workflows\/(reusable-ci|reusable-merge-on-approval|merge-on-approval)\.ya?ml$/,
];

function isFixedManualPath(file) {
  return FIXED_MANUAL_PATTERNS.some((pattern) => pattern.test(String(file ?? "")));
}

module.exports = {
  SCOPE_LABEL,
  SCOPE_RECORDER,
  SCOPE_HASH_PATTERN,
  extractScopeSection,
  parseApprovedScope,
  scopeHash,
  isPathInScope,
  parseIssueRefs,
  verifyScopeApproval,
  isFixedManualPath,
  parseCodeowners,
  isCodeownersProtected,
  latestLabelEvent,
};
