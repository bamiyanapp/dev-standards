"use strict";

// dev-standards#2279: workflowの変更が、「安全な型だけ」で出来ているかの判定（許可方式）。
// 危険なものを探すのではなく、安全と確認できた型だけを通す。当てはまらないもの・読めないものは、
// すべて「人の確認が要る」とする。最初の段階は「報告だけ」で、自動マージの判定は変えない
// （autoMergePolicy.jsが、PRのコメントに、この結果を書き添えるだけ）。有効化は、誤判定0件を確かめたあと。
// 同じ判定を、通常のworkflowの変更にも、パッチを適用したPRにも使う（パッチ専用の判定は作らない）。

const { WORKFLOW_FILE, isVersionBumpPair, compareVersions, parseChangeBlocks } = require("./workflowDiff");

// 対象外（常に人の確認）: 秘密情報・デプロイ・自動マージの判定そのものを扱うworkflow
const DENIED_WORKFLOWS =
  /^\.github\/workflows\/(claude|claude-[^/]*|reusable-claude-[^/]*|cd|reusable-cd|release[^/]*|merge-on-approval[^/]*|reusable-ci)\.ya?ml$/;

// 変更された行に、1つでも含まれていたら、人の確認に回す（コメント行は除く）
const DANGER = [
  [/\bpermissions\s*:|id-token|write-all/, "権限（permissions）の変更"],
  [/\b(contents|actions|pull-requests|issues|checks|packages|deployments|statuses|security-events)\s*:\s*write/, "書き込み権限の付与"],
  [/\bsecrets\b|GITHUB_TOKEN|BOT_TOKEN|OAUTH|ACCESS_KEY|SECRET/i, "秘密情報の参照"],
  [/^\s*on\s*:/, "トリガーの変更"],
  [/pull_request_target|workflow_run|workflow_dispatch|repository_dispatch/, "トリガーの変更"],
  [/^\s*(push|schedule|issues|issue_comment|pull_request|release)\s*:/, "トリガーの変更"],
  [/\buses\s*:/, "`uses` の変更（dev-standards の版の数字の置き換えを除く）"],
  [/\b(curl|wget|eval|scp|ssh)\b/, "取得・実行のコマンド"],
  [/\bnc(at)?\s|(ba)?sh\s+-c/, "取得・実行のコマンド"],
  [/git\s+push|npm\s+publish/, "書き込み・公開のコマンド"],
  [/aws\s+\S+\s+(delete|rm)|\bgh\s+(api|pr|release|workflow)\b/, "書き込み・公開のコマンド"],
  [/\$\{\{/, "式（`${{ }}`）の変更"],
  [/runs-on\s*:|self-hosted|\benvironment\s*:/, "実行環境の変更"],
  [/continue-on-error|\bif\s*:|\bneeds\s*:|timeout-minutes|\bstrategy\s*:|\bmatrix\b/, "検査の強さに関わる設定"],
  [/\bexit\s+0\b|\|\|\s*true|set\s+\+e/, "失敗を握りつぶす書き方"],
];

const INERT = /^\s*(#.*)?$/; // コメントと、空の行
const NAME_LINE = /^(\s*(?:-\s+)?name:\s*)(\S.*)$/;
const PLAIN_ECHO = /^\s*echo\s+(?:"[^"$`\\]*"|'[^']*')\s*$/; // 変数・コマンド置換・エスケープを含まない、ログ文言だけ
const MERMAID_LINE = /^(\s*mermaid_doc_paths:\s*)"([A-Za-z0-9_./\\-]*)"\s*$/;
const DOC_PATH = /^[A-Za-z0-9_./-]+\.md$/;

const short = (line) => String(line).trim().slice(0, 50);
const danger = (line) => DANGER.find(([pattern]) => pattern.test(line))?.[1] ?? null;

// `mermaid_doc_paths` の値（`\n` 区切りの、Markdownのパス）の置き換えか
function isMermaidPathsPair(before, after) {
  const b = MERMAID_LINE.exec(before);
  const a = MERMAID_LINE.exec(after);
  if (!b || !a || b[1] !== a[1]) return false;
  const paths = a[2].split("\\n");
  return paths.every((path) => DOC_PATH.test(path) && !path.includes(".."));
}

// 書き換えの1組（削除した行と、追加した行）を分類する。安全な型の名前か、止める理由を返す
function classifyPair(before, after) {
  if (INERT.test(before) && INERT.test(after)) return { kind: "コメント" };
  const bump = isVersionBumpPair(before, after);
  if (bump) return { kind: "版の数字", version: bump };
  const found = danger(before) ?? danger(after);
  if (found) return { reason: found };
  const nameBefore = NAME_LINE.exec(before);
  const nameAfter = NAME_LINE.exec(after);
  if (nameBefore && nameAfter && nameBefore[1] === nameAfter[1]) return { kind: "名前" };
  if (PLAIN_ECHO.test(before) && PLAIN_ECHO.test(after)) return { kind: "ログ文言" };
  if (isMermaidPathsPair(before, after)) return { kind: "図の対象の文書" };
  return { reason: `分類できない書き換え（\`${short(after)}\`）` };
}

// 行の追加だけ・削除だけを分類する
function classifyLone(line) {
  if (INERT.test(line)) return { kind: "コメント" };
  const found = danger(line);
  if (found) return { reason: found };
  if (PLAIN_ECHO.test(line)) return { kind: "ログ文言" };
  return { reason: `分類できない行の追加・削除（\`${short(line)}\`）` };
}

// 1つのworkflowファイルの差分が、安全な型だけか。戻り値: { filename, safe, kinds, reasons }
function classifyWorkflowFile(file) {
  const filename = String(file?.filename ?? "");
  const stop = (reason) => ({ filename, safe: false, kinds: [], reasons: [reason] });
  if (!WORKFLOW_FILE.test(filename)) return stop("workflowファイルではありません");
  if (DENIED_WORKFLOWS.test(filename)) return stop("対象外のworkflowです（秘密情報・デプロイ・判定を扱う）");
  if (file.status !== "modified" || file.previous_filename) return stop("新規・削除・移動です");
  const blocks = parseChangeBlocks(file.patch);
  if (!blocks || blocks.length === 0) return stop("差分を読めません");

  const kinds = new Set();
  const reasons = [];
  let newest = null;
  const take = (result) => {
    if (result.reason) reasons.push(result.reason);
    else kinds.add(result.kind);
    if (result.version) {
      if (newest && compareVersions(newest, result.version) !== 0) reasons.push("版の数字が、1つにそろっていません");
      newest = result.version;
    }
  };
  for (const { removed, added } of blocks) {
    if (removed.length === added.length) removed.forEach((line, i) => take(classifyPair(line, added[i])));
    else if (removed.length === 0 || added.length === 0) [...removed, ...added].forEach((line) => take(classifyLone(line)));
    else reasons.push("行数の合わない書き換えです");
  }
  return { filename, safe: reasons.length === 0, kinds: [...kinds], reasons: [...new Set(reasons)] };
}

// PRの変更ファイルのうち、workflowのものを、すべて分類する
function classifyWorkflowChanges(diffs = []) {
  return diffs.filter((file) => WORKFLOW_FILE.test(String(file?.filename ?? ""))).map(classifyWorkflowFile);
}

module.exports = { DENIED_WORKFLOWS, DANGER, classifyWorkflowFile, classifyWorkflowChanges };
