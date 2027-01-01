#!/usr/bin/env node
"use strict";

// 軽量LLMのモデル・量子化・生成設定を、同じケースで比べるための部品（issue #2683）。
// 比較条件の記録形式・結果の表・採用条件の機械判定だけを扱う。生成・検証は local-llm-run.js が行う。
// 実測が無い項目（メモリ・打ち切り）は、数値を作らず「未計測」として出す。
//
//   node scripts/local-llm-compare.js <input.json>
//     input.json は { baseline: { condition, records }, candidate: { condition, records } }。
//     比較表（Markdown）と採用判定を標準出力へ書く

const fs = require("node:fs");

// 比較条件の必須項目。条件を1つずつ変えて比べるため、差分もこの項目で数える
const CONDITION_KEYS = ["model", "quantization", "temperature", "seed", "maxTokens", "engine"];
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

// 比較条件を調べ、不正な理由の配列を返す（空なら使える）。
// seed は、生成側が種を送っていない間は null と明記する（省略と区別する）
function validateCondition(condition) {
  if (!condition || typeof condition !== "object") return ["比較条件が無い"];
  const reasons = [];
  for (const key of ["model", "quantization", "engine"]) {
    if (typeof condition[key] !== "string" || condition[key] === "") reasons.push(`${key} は空でない文字列にする`);
  }
  if (typeof condition.temperature !== "number" || Number.isNaN(condition.temperature) || condition.temperature < 0) {
    reasons.push("temperature は0以上の数値にする");
  }
  if (condition.seed !== null && !Number.isInteger(condition.seed)) {
    reasons.push("seed は整数か、送っていない場合は null にする");
  }
  if (!Number.isInteger(condition.maxTokens) || condition.maxTokens <= 0) {
    reasons.push("maxTokens は正の整数にする");
  }
  // 採用する場合は取得先とハッシュの固定が要るため、書くなら形式を検査する
  if (condition.sha256 !== undefined && !SHA256_PATTERN.test(condition.sha256)) {
    reasons.push("sha256 は小文字の16進64桁にする");
  }
  return reasons;
}

// 現行と候補で、変わっている条件の項目名を返す。2つ以上変わっていたら、切り分けができない
function changedKeys(baseline, candidate) {
  return CONDITION_KEYS.filter((key) => baseline?.[key] !== candidate?.[key]);
}

const num = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// 1条件分の記録（local-llm-run.js の record 形式）を、比較表の1行分へ集計する。
// メモリ（peakMemoryBytes）と打ち切り（truncated / finishReason）が記録に無ければ null（未計測）
function summarizeRun(condition, records) {
  const rows = Array.isArray(records) ? records : [];
  const eligible = rows.filter((row) => row && row.eligible === true);
  const succeeded = eligible.filter((row) => row.testPassed === true);
  const stageBreakdown = {};
  for (const row of eligible) {
    if (row.testPassed === true) continue;
    const stage = typeof row.stage === "string" ? row.stage : "(未指定)";
    stageBreakdown[stage] = (stageBreakdown[stage] ?? 0) + 1;
  }
  const memories = eligible.map((row) => num(row.peakMemoryBytes)).filter((value) => value !== null);
  const truncationKnown = eligible.some((row) => typeof row.truncated === "boolean" || typeof row.finishReason === "string");
  return {
    condition,
    caseIds: rows.map((row) => row?.id ?? null),
    eligible: eligible.length,
    succeeded: succeeded.length,
    successRate: eligible.length ? succeeded.length / eligible.length : null,
    stageBreakdown,
    medianDurationMs: median(eligible.map((row) => num(row.durationMs)).filter((value) => value !== null)),
    peakMemoryBytes: memories.length ? Math.max(...memories) : null,
    truncatedCount: truncationKnown
      ? eligible.filter((row) => row.truncated === true || row.finishReason === "length").length
      : null,
  };
}

// 採用条件（#2683）: 成功率が現行以上で、所要時間の中央値が悪化しないこと。
// 同じケースで比べていない・標本が無い場合は、採用とも不採用とも判定しない
function judgeAdoption(baseline, candidate) {
  const reasons = [];
  const sameCases =
    baseline.caseIds.length === candidate.caseIds.length &&
    baseline.caseIds.every((id, at) => id !== null && id === candidate.caseIds[at]);
  if (!sameCases) reasons.push("同じケース（同じid・同じ順）で比べていない");
  if (!baseline.eligible || !candidate.eligible) reasons.push("対象ケースが無い条件がある");
  if (reasons.length) return { decision: "inconclusive", reasons };

  const rateOk = candidate.successRate >= baseline.successRate;
  const durationOk =
    baseline.medianDurationMs !== null &&
    candidate.medianDurationMs !== null &&
    candidate.medianDurationMs <= baseline.medianDurationMs;
  if (!rateOk) reasons.push(`成功率が現行未満（候補 ${candidate.successRate} < 現行 ${baseline.successRate}）`);
  if (!durationOk) reasons.push("所要時間の中央値が悪化している、または未計測である");
  return { decision: rateOk && durationOk ? "adopt" : "reject", reasons };
}

const show = (value, format = String) => (value === null || value === undefined ? "未計測" : format(value));
const conditionLabel = (condition) =>
  `${condition.model} / ${condition.quantization} / 温度${condition.temperature} / 種${condition.seed ?? "なし"} / ` +
  `出力上限${condition.maxTokens} / ${condition.engine}`;

// 比較表（Markdown）。文書へそのまま貼れる形にする
function renderComparisonTable(summaries) {
  const lines = [
    "| 条件 | 成功率 | 失敗段階の内訳 | 所要時間の中央値 | メモリ使用量（最大） | 打ち切り |",
    "|---|---|---|---|---|---|",
  ];
  for (const summary of summaries) {
    const stages = Object.entries(summary.stageBreakdown)
      .map(([stage, count]) => `${stage}: ${count}`)
      .join("、") || "なし";
    const rate = show(summary.successRate, (value) => summary.succeeded + "/" + summary.eligible + "（" + (value * 100).toFixed(1) + "%）");
    const duration = show(summary.medianDurationMs, (ms) => Math.round(ms) + "ms");
    const memory = show(summary.peakMemoryBytes, (bytes) => bytes + " bytes");
    const truncated = show(summary.truncatedCount, (count) => count + "件");
    lines.push(`| ${conditionLabel(summary.condition)} | ${rate} | ${stages} | ${duration} | ${memory} | ${truncated} |`);
  }
  return lines.join("\n");
}

function main(argv) {
  const [file] = argv;
  if (!file) {
    console.error("使い方: local-llm-compare.js <input.json>");
    return 1;
  }
  const input = JSON.parse(fs.readFileSync(file, "utf8"));
  const summaries = {};
  for (const side of ["baseline", "candidate"]) {
    const reasons = validateCondition(input?.[side]?.condition);
    if (reasons.length) {
      console.error(`::error::${side} の比較条件が不正です: ${reasons.join(" / ")}`);
      return 1;
    }
    summaries[side] = summarizeRun(input[side].condition, input[side].records);
  }
  const changed = changedKeys(input.baseline.condition, input.candidate.condition);
  const verdict = judgeAdoption(summaries.baseline, summaries.candidate);
  console.log(renderComparisonTable([summaries.baseline, summaries.candidate]));
  console.log("");
  console.log(`変わっている条件: ${changed.length ? changed.join(", ") : "なし"}`);
  if (changed.length > 1) console.log("注意: 条件が2つ以上変わっているため、差の原因を切り分けられない");
  const detail = verdict.reasons.length ? "（" + verdict.reasons.join(" / ") + "）" : "";
  console.log(`採用判定: ${verdict.decision}${detail}`);
  return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = { changedKeys, judgeAdoption, main, renderComparisonTable, summarizeRun, validateCondition };
