"use strict";

// 軽量LLMの台帳の集計（#2681）。未測定（null）は0として集計せず、
// 測定できた件数と未測定の件数を分けて返す。実測値と推定範囲も分ける。
// 成功件の回避量は、同じ種別のClaude着手の実測分布（基準分布と引き継ぎ実測）の
// 四分位範囲として推定する。純削減量は、回避量の推定範囲から引き継ぎのClaude実測費を
// 差し引いた範囲である（精緻化トークンは費に換算せず、実測として別に返す）。

const MAX_BASELINE = 200;
const UNMEASURED = "未測定";
const PR_OUTCOME = "PR作成";

const numOrNull = (value) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);
const clean = (value) => String(value ?? "").replace(/[|\n\r]/g, " ").trim();

// 基準分布の入力をそろえる。{kind, costUsd} の配列、または claude-usage.js の集計
// （{label, calls, costUsd}。labelを種別とし、1回あたりの費を1標本にする）の配列を受ける
function normalizeBaseline(input) {
  const rows = [];
  for (const item of Array.isArray(input) ? input : []) {
    if (!item || typeof item !== "object") continue;
    const kind = clean(item.kind ?? item.label);
    let costUsd = numOrNull(item.costUsd ?? item.costUSD);
    if (costUsd !== null && item.kind === undefined && numOrNull(item.calls) > 0) costUsd /= item.calls;
    if (kind && kind !== UNMEASURED && costUsd !== null) rows.push({ kind, costUsd });
  }
  return rows.slice(-MAX_BASELINE);
}

// 四分位（最近接順位）。標本が2件未満なら、範囲は出さない
function quartileRange(values) {
  if (values.length < 2) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (ratio) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(ratio * sorted.length) - 1))];
  return [at(0.25), at(0.75)];
}

const measured = (rows, pick) => rows.map(pick).filter((value) => value !== null && value !== undefined);
const sum = (values) => values.reduce((total, value) => total + value, 0);

// 同じ種別のClaude着手の実測分布: 基準分布と、引き継ぎ件のClaude実測費
function samplesByKind(rows, baseline) {
  const samples = new Map();
  const add = (kind, costUsd) => {
    if (kind && costUsd !== null && costUsd !== undefined) samples.set(kind, [...(samples.get(kind) ?? []), costUsd]);
  };
  for (const sample of normalizeBaseline(baseline)) add(sample.kind, sample.costUsd);
  for (const row of rows.filter((item) => item.handoff)) add(row.kind, row.claude?.costUsd ?? null);
  return samples;
}

function estimateAvoided(succeeded, samples) {
  let estimable = 0;
  const avoided = [0, 0];
  for (const row of succeeded) {
    const range = row.kind ? quartileRange(samples.get(row.kind) ?? []) : null;
    if (!range) continue;
    estimable += 1;
    avoided[0] += range[0];
    avoided[1] += range[1];
  }
  return { estimable, avoidedRangeUsd: estimable > 0 ? avoided : null };
}

function summarizeRows(rows, baseline = []) {
  const total = rows.length;
  const succeeded = rows.filter((row) => row.outcome === PR_OUTCOME);
  const handoffs = rows.filter((row) => row.handoff);
  const prRows = rows.filter((row) => row.prNumber !== null);
  const mergedKnown = prRows.filter((row) => typeof row.merged === "boolean");
  const durations = measured(rows, (row) => row.durationMs);
  const handoffCosts = measured(handoffs, (row) => row.claude?.costUsd ?? null);
  const refinement = measured(rows, (row) => row.refinementTokens);
  const { estimable, avoidedRangeUsd } = estimateAvoided(succeeded, samplesByKind(rows, baseline));
  const handoffCostUsd = handoffCosts.length ? sum(handoffCosts) : null;
  return {
    total,
    succeeded: succeeded.length,
    successRate: total ? succeeded.length / total : null,
    handoffs: handoffs.length,
    handoffRate: total ? handoffs.length / total : null,
    prMerged: mergedKnown.filter((row) => row.merged).length,
    prMergedKnown: mergedKnown.length,
    prMergeRate: mergedKnown.length ? mergedKnown.filter((row) => row.merged).length / mergedKnown.length : null,
    prMergedUnmeasured: prRows.length - mergedKnown.length,
    durationMeasured: durations.length,
    durationUnmeasured: total - durations.length,
    meanDurationMs: durations.length ? sum(durations) / durations.length : null,
    handoffCostMeasured: handoffCosts.length,
    handoffCostUnmeasured: handoffs.length - handoffCosts.length,
    handoffCostUsd,
    refinementMeasured: refinement.length,
    refinementUnmeasured: total - refinement.length,
    refinementTokens: refinement.length ? sum(refinement) : null,
    estimable,
    avoidedRangeUsd,
    netRangeUsd: avoidedRangeUsd ? [avoidedRangeUsd[0] - sum(handoffCosts), avoidedRangeUsd[1] - sum(handoffCosts)] : null,
    partialEstimate: avoidedRangeUsd !== null && (estimable < succeeded.length || handoffCosts.length < handoffs.length),
  };
}

module.exports = { UNMEASURED, clean, normalizeBaseline, numOrNull, quartileRange, summarizeRows };
