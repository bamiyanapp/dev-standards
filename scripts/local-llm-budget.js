"use strict";

// 軽量LLMの文脈量・出力上限・生成時間の予算計算と、文脈の決定的な切り取り（#2682）。
// 実測（#2402）: 入力の処理は毎秒約33トークン、生成は毎秒約3.5トークン。
// 出力上限2048固定では、小さい修正でも時間切れまで生成し続け、
// 大きい対象では閉じの印に届く前に切れる。対象の大きさと変更種別から予算を決める。

const INPUT_TOKENS_PER_SECOND = 33;
const OUTPUT_TOKENS_PER_SECOND = 3.5;
// 文脈は16kトークン程度に抑える。超えるものは対象から外し、Claudeへ回す
const MAX_CONTEXT_TOKENS = 16000;
const MIN_OUTPUT_TOKENS = 512;
const MIN_TIMEOUT_MS = 5 * 60 * 1000;
// 1件45分のジョブ上限の中で、生成に使える上限
const MAX_TIMEOUT_MS = 20 * 60 * 1000;
const TIMEOUT_MARGIN_SECONDS = 60;

// 種別ごとの予算。文言だけの修正は文脈も出力も小さく、
// テスト追加・小さなバグ修正は変更前後のブロックが長くなりやすい
const KIND_PROFILES = {
  "text-fix": { contextTokenLimit: 6000, outputCap: 1024, outputFactor: 0.25 },
  "doc-wording": { contextTokenLimit: 6000, outputCap: 1024, outputFactor: 0.25 },
  "textlint-fix": { contextTokenLimit: 6000, outputCap: 1024, outputFactor: 0.25 },
  "rename-followup": { contextTokenLimit: 9000, outputCap: 2048, outputFactor: 0.5 },
  "test-expectation": { contextTokenLimit: 9000, outputCap: 2048, outputFactor: 0.5 },
  "lint-fix": { contextTokenLimit: 9000, outputCap: 2048, outputFactor: 0.5 },
  "test-addition": { contextTokenLimit: 12000, outputCap: 3072, outputFactor: 0.75 },
  "small-fix": { contextTokenLimit: 12000, outputCap: 3072, outputFactor: 0.75 },
};
const DEFAULT_PROFILE = KIND_PROFILES["lint-fix"];

// 日本語混じりの文脈でも上限を超えないよう、保守的に見積もる
function estimateTokens(text) {
  return Math.ceil(String(text ?? "").length / 3);
}

function sumTokens(items) {
  return (Array.isArray(items) ? items : []).reduce(
    (total, file) => total + estimateTokens(file && file.content),
    0,
  );
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// 対象ファイルの大きさと変更種別から、文脈量・出力上限・生成の時間上限を決める。
// 出力は変更前・変更後のブロックだけなので、対象全体ではなく変更箇所に比例する分を見込む
function generationBudget(task) {
  const profile = KIND_PROFILES[task && task.kind] ?? DEFAULT_PROFILE;
  const fileTokens = sumTokens(task && task.files);
  const testTokens = sumTokens(task && task.tests);
  const contextTokens =
    estimateTokens(task && task.title) + estimateTokens(task && task.body) + fileTokens + testTokens;
  const wanted = 256 + Math.ceil(fileTokens * profile.outputFactor);
  const maxOutputTokens = clamp(Math.ceil(wanted / 256) * 256, MIN_OUTPUT_TOKENS, profile.outputCap);
  // 切り取り後の文脈で入力処理の時間を見積もる
  const promptTokens = Math.min(contextTokens, profile.contextTokenLimit);
  const seconds =
    promptTokens / INPUT_TOKENS_PER_SECOND +
    maxOutputTokens / OUTPUT_TOKENS_PER_SECOND +
    TIMEOUT_MARGIN_SECONDS;
  return {
    contextTokens,
    contextTokenLimit: profile.contextTokenLimit,
    fileTokens,
    testTokens,
    maxOutputTokens,
    timeoutMs: clamp(Math.ceil(seconds) * 1000, MIN_TIMEOUT_MS, MAX_TIMEOUT_MS),
    trimmed: contextTokens > profile.contextTokenLimit,
  };
}

// イシュー本文から、対象箇所の手がかりになる語を取り出す（引用・識別子・目印）。
// 出現順に決定的に集め、多くても40語までにする
function anchorTerms(task) {
  const text = `${task && task.title ? task.title : ""}\n${task && task.body ? task.body : ""}`;
  const terms = [];
  const add = (term) => {
    const value = String(term ?? "").trim();
    if (value.length >= 3 && value.length <= 80 && !terms.includes(value)) terms.push(value);
  };
  for (const pattern of [/`([^`\n]{1,80})`/g, /「([^」\n]{1,80})」/g, /"([^"\n]{1,80})"/g]) {
    for (const match of text.matchAll(pattern)) add(match[1]);
  }
  for (const mark of Array.isArray(task && task.marks) ? task.marks : []) add(mark);
  for (const match of text.matchAll(/[A-Za-z_$][A-Za-z0-9_$]{3,}/g)) add(match[0]);
  return terms.slice(0, 40);
}

const OMISSION = "…（ここは中略。ファイルの本文ではない）…";

// 行の範囲（[開始, 終了)）を、重なりをまとめて返す
function mergeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  return merged;
}

// 範囲の行を予算（文字数）まで順に詰め、中略の印を挟んで返す
function renderRanges(lines, ranges, charBudget) {
  const parts = [];
  let used = 0;
  let previousEnd = 0;
  for (const [start, end] of ranges) {
    if (start > previousEnd) {
      if (used + OMISSION.length + 1 > charBudget) break;
      parts.push(OMISSION);
      used += OMISSION.length + 1;
    }
    for (let index = start; index < end; index += 1) {
      const line = lines[index];
      if (used + line.length + 1 > charBudget) return parts.join("\n");
      parts.push(line);
      used += line.length + 1;
    }
    previousEnd = end;
  }
  if (previousEnd < lines.length && used + OMISSION.length + 1 <= charBudget) parts.push(OMISSION);
  return parts.join("\n");
}

// 本文を文字数予算へ決定的に切り取る。手がかりの語がある行の前後を残し、
// 無ければ先頭と末尾を残す。残す行は原文のままなので、変更前の行としてそのまま使える
function trimContent(content, charBudget, terms = []) {
  const text = String(content ?? "");
  if (text.length <= charBudget) return { text, trimmed: false };
  const lines = text.split("\n");
  const hits = [];
  lines.forEach((line, index) => {
    if (terms.some((term) => line.includes(term))) hits.push(index);
  });
  let ranges;
  if (hits.length > 0) {
    // 先頭（importや見出し）と、手がかりの前後15行を残す
    ranges = mergeRanges([
      [0, Math.min(10, lines.length)],
      ...hits.map((index) => [Math.max(0, index - 15), Math.min(lines.length, index + 16)]),
    ]);
  } else {
    // 手がかりが無ければ、先頭6割・末尾4割の行数で分ける
    const longest = Math.max(1, ...lines.map((line) => line.length + 1));
    const keepLines = Math.max(
      2,
      Math.floor((charBudget - OMISSION.length - 1) / longest),
    );
    const head = Math.min(lines.length, Math.ceil(keepLines * 0.6));
    const tail = Math.min(lines.length - head, keepLines - head);
    ranges = mergeRanges([
      [0, head],
      [lines.length - tail, lines.length],
    ]);
  }
  return { text: renderRanges(lines, ranges, charBudget), trimmed: true };
}

// 文脈の予算を、対象ファイルと関連テストへ割り振る。
// テストは予算の3分の1まで、残りを対象ファイルへ大きさ比例で配る
function trimTaskContext(task, budget) {
  const terms = anchorTerms(task);
  const overhead =
    estimateTokens(task && task.title) + estimateTokens(task && task.body) + 300;
  const remaining = Math.max(1000, budget.contextTokenLimit - overhead);
  const testBudget = Math.min(budget.testTokens, Math.floor(remaining / 3));
  const fileBudget = Math.max(0, remaining - testBudget);
  const allocate = (items, totalTokens, tokenBudget) =>
    (Array.isArray(items) ? items : []).map((file) => {
      const tokens = estimateTokens(file && file.content);
      const share =
        totalTokens > 0 ? Math.floor((tokenBudget * tokens) / totalTokens) : tokenBudget;
      const { text, trimmed } = trimContent(file && file.content, share * 3, terms);
      return { path: file && file.path, content: text, trimmed };
    });
  const files = allocate(task && task.files, budget.fileTokens, fileBudget);
  const tests = allocate(task && task.tests, budget.testTokens, testBudget);
  return { files, tests, trimmed: [...files, ...tests].some((file) => file.trimmed) };
}

const BLOCK_START = /^<{5,9}\s*SEARCH\s*$/;
const BLOCK_MIDDLE = /^={5,9}\s*$/;
const BLOCK_END = /^>{5,9}\s*REPLACE\s*$/;

// 出力がブロックの途中で切れているかを見る（#2682）。
// 開始の印があるのに終了の印が無い出力は、書式の崩れではなく生成の打ち切りとして分ける
function outputTruncated(raw) {
  let state = "out";
  for (const source of String(raw ?? "").replace(/\r\n/g, "\n").split("\n")) {
    const line = source.trimEnd();
    if (state === "out" && BLOCK_START.test(line)) state = "search";
    else if (state === "search" && BLOCK_MIDDLE.test(line)) state = "replace";
    else if (state === "replace" && BLOCK_END.test(line)) state = "out";
  }
  return state !== "out";
}

// 生成結果を、本文と打ち切りの有無へ分ける。ブロックが閉じていない出力は、
// 書式の崩れではなく生成の打ち切りとして、失敗段階を分けて返す（#2682）
function generationOutcome(generated, budget) {
  const raw = typeof generated === "string" ? generated : generated && generated.text;
  const finishReason = typeof generated === "string" ? null : generated && generated.finishReason;
  const truncated = finishReason === "length" || outputTruncated(raw);
  const failure = outputTruncated(raw)
    ? {
        stage: "generate-truncated",
        reasons: [
          `生成が出力上限（${budget.maxOutputTokens}トークン）で打ち切られ、ブロックが閉じていない`,
        ],
      }
    : null;
  return { raw: String(raw ?? ""), truncated, failure };
}

// 生成の失敗の段階。時間上限で止めたものは、他の生成失敗と分ける
function generationErrorStage(error) {
  return error.stage ?? (error.name === "AbortError" ? "generate-timeout" : "generate");
}

module.exports = {
  INPUT_TOKENS_PER_SECOND,
  MAX_CONTEXT_TOKENS,
  MAX_TIMEOUT_MS,
  OUTPUT_TOKENS_PER_SECOND,
  anchorTerms,
  estimateTokens,
  generationBudget,
  generationErrorStage,
  generationOutcome,
  outputTruncated,
  trimContent,
  trimTaskContext,
};
