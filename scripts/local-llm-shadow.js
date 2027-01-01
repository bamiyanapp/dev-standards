#!/usr/bin/env node
"use strict";

// GitHub Actions上の軽量LLMで定型タスクを先に試すための判定・検証・集計（#2402）。
// モデル自体はここでは呼ばない。生成はworkflow側の推論エンジンが行い、
// このスクリプトは「対象にしてよいか」「文脈の組み立て」「出てきたパッチを
// 受け入れてよいか」「シャドーモードの結果の集計と判断」だけを決定的に行う。
//   classify <task.json>: 対象可否をJSONで出す（対象外は終了コード2）
//   prompt <task.json>: モデルへ渡す文脈を出す（上限超過は終了コード2）
//   validate <patch.diff> <task.json>: パッチの受け入れ可否をJSONで出す（拒否は2）
//   summarize <results.json>: シャドーモード結果の指標と本投入判断を出す
//
// task.json の形:
//   { "kind": "textlint-fix", "title": "...", "body": "...",
//     "labels": ["documentation"],
//     "files": [{ "path": "docs/x.md", "content": "..." }],
//     "tests": [{ "path": "scripts/x.test.js", "content": "..." }] }

const fs = require("node:fs");
const {
  MAX_CONTEXT_TOKENS,
  estimateTokens,
  generationBudget,
  trimTaskContext,
} = require("./local-llm-budget.js");

// 対象にする定型タスク。1〜2ファイルで完結し、テストで機械判定できるものだけ
const ALLOWED_KINDS = new Set([
  "text-fix",
  "lint-fix",
  "textlint-fix",
  "rename-followup",
  "test-expectation",
  "test-addition",
  "doc-wording",
]);

// シャドーモードだけで試す種別。本番の対象（上のALLOWED_KINDS）には入れない（#2402）。
// テスト付きの小さなバグ修正が、どこまで軽量モデルで足りるかを、種別ごとに測るために置く
const SHADOW_ONLY_KINDS = new Set(["small-fix"]);

const MAX_FILES = 2;
// パッチの規模上限。定型タスクの範囲を超えたら受け入れない
const MAX_PATCH_LINES = 200;

// 変更禁止パス。workflow・認証・インフラ・秘密情報・生成物・バイナリは対象外
const FORBIDDEN_PATTERNS = [
  /^\.github\/workflows\//,
  /^\.github\/actions\//,
  /(^|\/)infra\//,
  /(^|\/)terraform\//,
  /\.tf$/,
  /(^|\/)(auth|authentication|authorization|credentials?|secrets?)[/._-]/i,
  /(^|\/)\.env(\.|$)/,
  /(^|\/)package-lock\.json$/,
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)yarn\.lock$/,
  /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|otf|mp3|mp4)$/i,
];

// 追加行に秘密情報らしきものが混ざったら受け入れない。値は報告に出さない
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bghp_[0-9A-Za-z]{20,}\b/,
  /\bgithub_pat_\w{20,}\b/,
  /\bsk-[0-9A-Za-z]{20,}\b/,
  /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/,
];

function isForbiddenPath(filePath) {
  if (typeof filePath !== "string" || filePath === "") return true;
  if (filePath.startsWith("/") || filePath.split("/").includes("..")) return true;
  return FORBIDDEN_PATTERNS.some((pattern) => pattern.test(filePath));
}

function taskContextTokens(task, files) {
  const tests = Array.isArray(task.tests) ? task.tests : [];
  const sum = (items) =>
    items.reduce((total, file) => total + estimateTokens(file && file.content), 0);
  return estimateTokens(task.title) + estimateTokens(task.body) + sum(files) + sum(tests);
}

function taskScopeReasons(task, files) {
  const reasons = [];
  const labels = Array.isArray(task.labels) ? task.labels : [];
  if (labels.includes("risk: high")) reasons.push("risk: high は人の確認に残す");
  if (labels.includes("needs-human")) reasons.push("needs-human は対象にしない");
  if (files.length === 0) reasons.push("対象ファイルが無い");
  if (files.length > MAX_FILES) {
    reasons.push(`対象ファイルが${MAX_FILES}件を超える（${files.length}件）`);
  }
  for (const file of files) {
    if (isForbiddenPath(file && file.path)) reasons.push(`変更禁止パス: ${file && file.path}`);
  }
  return reasons;
}

// shadow: true のときだけ、シャドーモード専用の種別も対象にする。既定は本番の対象だけである
function classifyTask(task, { shadow = false } = {}) {
  if (!task || typeof task !== "object") return { eligible: false, reasons: ["taskが読めない"] };
  const reasons = [];
  const kindAllowed = ALLOWED_KINDS.has(task.kind) || (shadow && SHADOW_ONLY_KINDS.has(task.kind));
  if (!kindAllowed) reasons.push(`対象外の種別: ${task.kind ?? "(なし)"}`);
  const files = Array.isArray(task.files) ? task.files : [];
  reasons.push(...taskScopeReasons(task, files));
  const contextTokens = taskContextTokens(task, files);
  if (contextTokens > MAX_CONTEXT_TOKENS) {
    reasons.push(`文脈が上限を超える（約${contextTokens}トークン > ${MAX_CONTEXT_TOKENS}）`);
  }
  return { eligible: reasons.length === 0, reasons, contextTokens };
}

function buildPrompt(task, options) {
  const verdict = classifyTask(task, options);
  if (!verdict.eligible) return { ok: false, reasons: verdict.reasons, prompt: "" };
  const parts = [
    "あなたは定型タスクの修正案の生成器です。次のイシューに対する最小の修正を、次の形式のブロックだけで出力してください。",
    "FILE: 対象ファイルのパス",
    "<<<<<<< SEARCH",
    "変更前の行（対象ファイルにある、連続した行を、そのまま。1か所だけに一致する長さにする）",
    "=======",
    "変更後の行",
    ">>>>>>> REPLACE",
    "1つのブロックには、1か所の変更を書きます。複数か所は、ブロックを並べます。diffは書かないでください。",
    "説明文は書かないでください。対象ファイル以外のファイルは変更しないでください。",
    "ファイルの新規作成・削除・名前変更はしないでください。",
    "",
    `## イシュー: ${task.title ?? ""}`,
    "",
    String(task.body ?? ""),
    "",
    "## 対象ファイル",
  ];
  // 文脈は予算へ決定的に切り取る（#2682）。対象箇所と関連テストへ絞り、
  // 入力処理と生成の時間切れ・打ち切りを減らす
  const budget = generationBudget(task);
  const context = trimTaskContext(task, budget);
  if (context.trimmed) {
    parts.push(
      "対象ファイルと関連テストは、関係する箇所だけを表示しています。",
      "「…（ここは中略。ファイルの本文ではない）…」の行は本文ではないので、変更前の行に書かないでください。",
      "変更前の行は、表示された行をそのまま使ってください。",
    );
  }
  for (const file of context.files) {
    parts.push("", `### ${file.path}`, "```", file.content, "```");
  }
  if (context.tests.length) {
    parts.push("", "## 関連テスト（変更しない）");
    for (const file of context.tests) {
      parts.push("", `### ${file.path}`, "```", file.content, "```");
    }
  }
  return { ok: true, reasons: [], prompt: parts.join("\n"), budget, trimmed: context.trimmed };
}

const STRUCTURAL_CHECKS = [
  [/^GIT binary patch/m, "バイナリ差分は受け入れない"],
  [/^Binary files .* differ/m, "バイナリ差分は受け入れない"],
  [/^new file mode/m, "ファイルの新規作成は受け入れない"],
  [/^deleted file mode/m, "ファイルの削除は受け入れない"],
  [/^(rename|copy) (from|to) /m, "名前変更・複製は受け入れない"],
  [/^old mode|^new mode/m, "ファイルモードの変更は受け入れない"],
];

function scanPatchLines(text) {
  const reasons = [];
  const files = [];
  let changedLines = 0;
  for (const line of text.split("\n")) {
    const header = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (header) {
      if (header[1] !== header[2]) reasons.push(`名前変更は受け入れない: ${header[1]}`);
      files.push(header[2]);
    } else if (/^[+-]/.test(line) && !/^(\+\+\+|---)/.test(line)) {
      changedLines += 1;
      if (line.startsWith("+") && SECRET_PATTERNS.some((pattern) => pattern.test(line))) {
        reasons.push("秘密情報らしき値を含む追加行がある");
      }
    }
  }
  return { reasons, files, changedLines };
}

function patchFileReasons(files, task) {
  const allowed = new Set(
    (Array.isArray(task && task.files) ? task.files : []).map((file) => file && file.path),
  );
  const reasons = [];
  if (files.length === 0) reasons.push("diffヘッダーが無い");
  if (files.length > MAX_FILES) {
    reasons.push(`変更ファイルが${MAX_FILES}件を超える（${files.length}件）`);
  }
  for (const filePath of files) {
    if (isForbiddenPath(filePath)) reasons.push(`変更禁止パス: ${filePath}`);
    else if (!allowed.has(filePath)) reasons.push(`対象外のファイル: ${filePath}`);
  }
  return reasons;
}

function validatePatch(diffText, task) {
  const text = String(diffText ?? "");
  if (text.trim() === "") return { accepted: false, reasons: ["パッチが空"], files: [] };
  const reasons = STRUCTURAL_CHECKS.filter(([pattern]) => pattern.test(text))
    .map(([, reason]) => reason);
  const scanned = scanPatchLines(text);
  reasons.push(...scanned.reasons, ...patchFileReasons(scanned.files, task));
  if (scanned.changedLines > MAX_PATCH_LINES) {
    reasons.push(`変更行数が上限を超える（${scanned.changedLines}行 > ${MAX_PATCH_LINES}行）`);
  }
  if (!/^@@ /m.test(text)) reasons.push("ハンクが無い");
  return {
    accepted: reasons.length === 0,
    reasons,
    files: scanned.files,
    changedLines: scanned.changedLines,
  };
}

const num = (value) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// シャドーモードの記録1件:
// { eligible, testPassed, durationMs, escalated, ciPassed(null可), claudeCostAvoidedUsd }
function summarizeResults(records) {
  const rows = Array.isArray(records) ? records : [];
  const eligible = rows.filter((row) => row && row.eligible === true);
  const succeeded = eligible.filter((row) => row.testPassed === true);
  const ciChecked = succeeded.filter((row) => typeof row.ciPassed === "boolean");
  const metrics = {
    total: rows.length,
    eligible: eligible.length,
    eligibleRate: rows.length ? eligible.length / rows.length : 0,
    succeeded: succeeded.length,
    successRate: eligible.length ? succeeded.length / eligible.length : 0,
    medianDurationMs: median(eligible.map((row) => num(row.durationMs))),
    escalatedRate: eligible.length
      ? eligible.filter((row) => row.escalated === true).length / eligible.length
      : 0,
    ciPassRate: ciChecked.length
      ? ciChecked.filter((row) => row.ciPassed === true).length / ciChecked.length
      : null,
    // 打ち切りと時間切れは、別の失敗段階として数える（#2682）
    truncated: eligible.filter((row) => row.stage === "generate-truncated").length,
    timedOut: eligible.filter((row) => row.stage === "generate-timeout").length,
    avoidedCalls: succeeded.length,
    avoidedCostUsd: succeeded.reduce((sum, row) => sum + num(row.claudeCostAvoidedUsd), 0),
  };
  // 種別ごとの成功率。どの種別までなら軽量モデルで足りるかを、数字で見るために出す
  const byKind = {};
  for (const row of eligible) {
    const kind = typeof row.kind === "string" ? row.kind : "(未指定)";
    byKind[kind] ??= { eligible: 0, succeeded: 0, successRate: 0 };
    byKind[kind].eligible += 1;
    if (row.testPassed === true) byKind[kind].succeeded += 1;
  }
  for (const entry of Object.values(byKind)) entry.successRate = entry.succeeded / entry.eligible;
  metrics.byKind = byKind;
  // 本投入の目安（#2402）: 成功率50%以上、中央値15分以内。
  // 成功率30%未満は見送り候補。標本が20件未満では判断しない
  let decision = "inconclusive";
  if (eligible.length < 20) decision = "insufficient-sample";
  else if (metrics.successRate < 0.3) decision = "no-go";
  else if (metrics.successRate >= 0.5 && metrics.medianDurationMs <= 15 * 60 * 1000) decision = "go";
  return { metrics, decision };
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

if (require.main === module) {
  const [command, first, second] = process.argv.slice(2);
  let exitCode = 0;
  if (command === "classify" && first) {
    const verdict = classifyTask(readJson(first));
    console.log(JSON.stringify(verdict));
    exitCode = verdict.eligible ? 0 : 2;
  } else if (command === "prompt" && first) {
    const built = buildPrompt(readJson(first));
    if (built.ok) console.log(built.prompt);
    else {
      console.error(JSON.stringify({ reasons: built.reasons }));
      exitCode = 2;
    }
  } else if (command === "validate" && first && second) {
    let diffText;
    try {
      diffText = fs.readFileSync(first, "utf8");
    } catch {
      diffText = "";
    }
    const verdict = validatePatch(diffText, readJson(second));
    console.log(JSON.stringify(verdict));
    exitCode = verdict.accepted ? 0 : 2;
  } else if (command === "summarize" && first) {
    const records = readJson(first);
    if (!Array.isArray(records)) {
      console.error("summarize の入力が読めません");
      exitCode = 1;
    } else {
      console.log(JSON.stringify(summarizeResults(records), null, 2));
    }
  } else {
    console.error(
      "使い方: local-llm-shadow.js classify|prompt <task.json> | validate <patch.diff> <task.json> | summarize <results.json>",
    );
    exitCode = 1;
  }
  process.exit(exitCode);
}

module.exports = {
  ALLOWED_KINDS,
  SHADOW_ONLY_KINDS,
  buildPrompt,
  classifyTask,
  generationBudget,
  isForbiddenPath,
  summarizeResults,
  validatePatch,
};
