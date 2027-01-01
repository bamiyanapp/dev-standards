#!/usr/bin/env node
"use strict";

// Claudeの実行の記録（execution_file）から、呼び出し回数・ターン数・利用費・トークンを集計する（#2397）。
// 実験の前後で、呼び出し回数や利用費が抑えられたかを比較するための計測である。
//   summarize <execution_file> [ラベル]: 集計をJSONで出し、Job Summaryへ表を書く
//   compare <前.json> <後.json>: summarizeのJSON同士を比べ、増減を表で出す
// 呼び出し回数は、結果（type=result）の件数とする。1回の実行で結果が複数あれば、その分を数える。
// あわせて、ツールの使い方（探索・編集・実行のターン数）も集計する（#2700）。探索の割合が、軽量LLMで減らせる見込みの目安になる。

const fs = require("node:fs");

const num = (value) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

// ツールの呼び出しを、4つに分ける（#2700）。探索は、読む・探すだけのツールである。
// Bashは、探索にも編集にも使われるため、実行としてまとめる。探索の割合は、そのぶん少なめに出る
const EXPLORE_TOOLS = new Set(["Read", "Grep", "Glob", "LS"]);
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

function toolCategory(name) {
  if (EXPLORE_TOOLS.has(name)) return "explore";
  if (EDIT_TOOLS.has(name)) return "edit";
  return name === "Bash" ? "run" : "other";
}

// ターンの分類は、探索だけなら「探索」、編集を含めば「編集」、Bashを含めば「実行」、それ以外は「その他」
function turnCategory(categories) {
  if (categories.every((category) => category === "explore")) return "explore";
  if (categories.includes("edit")) return "edit";
  return categories.includes("run") ? "run" : "other";
}

const validToolUse = (block) => Boolean(block) && block.type === "tool_use" && typeof block.name === "string";
const nonEmptyString = (value) => (typeof value === "string" && value !== "" ? value : null);

const assistantMessage = (entry) => (entry && entry.type === "assistant" && entry.message ? entry.message : null);

// assistantの記録から、ターン（message.id）ごとのツールの分類を集める。
// 1つのターンが、複数の記録に分かれることがある。同じidのツール呼び出しは、1回だけ数える。
// ツールを使わないターン（文章だけ）は、集めない
function collectTurns(entries) {
  const byTurn = new Map();
  const seen = new Set();
  entries.forEach((entry, index) => {
    const message = assistantMessage(entry);
    if (!message || !Array.isArray(message.content)) return;
    const turnKey = nonEmptyString(message.id) ?? `#${index}`;
    for (const block of message.content.filter(validToolUse)) {
      const categories = byTurn.get(turnKey) ?? [];
      const callKey = nonEmptyString(block.id) ?? `${turnKey}:${categories.length}`;
      if (seen.has(callKey)) continue;
      seen.add(callKey);
      byTurn.set(turnKey, [...categories, toolCategory(block.name)]);
    }
  });
  return [...byTurn.values()];
}

function summarizeTools(entries) {
  const calls = { explore: 0, edit: 0, run: 0, other: 0 };
  const turns = { total: 0, explore: 0, edit: 0, run: 0, other: 0 };
  for (const categories of collectTurns(Array.isArray(entries) ? entries : [])) {
    for (const category of categories) calls[category] += 1;
    turns.total += 1;
    turns[turnCategory(categories)] += 1;
  }
  return { turns, calls, exploreShare: turns.total ? turns.explore / turns.total : 0 };
}

function summarizeEntries(entries, label = "") {
  const results = (Array.isArray(entries) ? entries : []).filter((entry) => entry && entry.type === "result");
  const models = {};
  for (const result of results) {
    const usage = result.modelUsage && typeof result.modelUsage === "object" ? result.modelUsage : {};
    for (const [model, values] of Object.entries(usage)) {
      const row = (models[model] ??= { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, costUSD: 0 });
      if (!values || typeof values !== "object") continue;
      row.inputTokens += num(values.inputTokens);
      row.outputTokens += num(values.outputTokens);
      row.cacheReadInputTokens += num(values.cacheReadInputTokens);
      row.cacheCreationInputTokens += num(values.cacheCreationInputTokens);
      row.costUSD += num(values.costUSD);
    }
  }
  const calls = results.length;
  const turns = results.reduce((sum, result) => sum + num(result.num_turns), 0);
  const costUsd = results.reduce((sum, result) => sum + num(result.total_cost_usd), 0);
  const durationMs = results.reduce((sum, result) => sum + num(result.duration_ms), 0);
  return {
    label,
    calls,
    turns,
    costUsd,
    durationMs,
    costPerCallUsd: calls ? costUsd / calls : 0,
    turnsPerCall: calls ? turns / calls : 0,
    errors: results.filter((result) => result.is_error === true).length,
    models,
    tools: summarizeTools(entries),
  };
}

const fmt = (value, digits = 4) => Number(value).toFixed(digits);

// 所要時間を「3分20秒」の形にする。1分未満は秒だけ。負・数でない値は0秒（#2445）
function formatDuration(ms) {
  const total = Math.max(0, Math.round(num(ms) / 1000));
  const minutes = Math.floor(total / 60);
  return minutes > 0 ? `${minutes}分${total % 60}秒` : `${total}秒`;
}

// 実行の記録から、1行の利用状況を作る（#2445）。結果が1件も無いときは、空文字を返す。
// 費用は、結果の記録にある目安であり、請求の額とは一致しない。そのため「約」を付ける
function renderLine(summary) {
  if (!summary || summary.calls === 0) return "";
  const names = Object.keys(summary.models).sort();
  const models = names.length > 0 ? names.join(", ") : "モデルの利用なし";
  const label = summary.label ? `（${summary.label}）` : "";
  return `利用状況${label}: ${summary.turns}ターン / ${formatDuration(summary.durationMs)} / 約 $${summary.costUsd.toFixed(2)} / ${models}`;
}

function renderSummary(summary) {
  const labelSuffix = summary.label ? `（${summary.label}）` : "";
  const line = renderLine(summary);
  const lines = [
    `### Claude利用量${labelSuffix}`,
    "",
    ...(line ? [line, ""] : []),
    "| 呼び出し回数 | ターン数 | 利用費 (USD) | 1回あたり利用費 | 1回あたりターン | エラー |",
    "|---:|---:|---:|---:|---:|---:|",
    `| ${summary.calls} | ${summary.turns} | ${fmt(summary.costUsd)} | ${fmt(summary.costPerCallUsd)} | ${fmt(summary.turnsPerCall, 1)} | ${summary.errors} |`,
  ];
  const { turns } = summary.tools;
  if (turns.total > 0) {
    lines.push("", `ツール内訳（ターン）: 探索 ${turns.explore} / 編集 ${turns.edit} / 実行 ${turns.run} / その他 ${turns.other}（探索の割合 ${Math.round(summary.tools.exploreShare * 100)}%）`);
  }
  const names = Object.keys(summary.models).sort();
  if (names.length) {
    lines.push("", "| モデル | 入力 | 出力 | キャッシュ読み | キャッシュ作成 | 費用 (USD) |", "|---|---:|---:|---:|---:|---:|");
    for (const name of names) {
      const m = summary.models[name];
      lines.push(`| ${name} | ${m.inputTokens} | ${m.outputTokens} | ${m.cacheReadInputTokens} | ${m.cacheCreationInputTokens} | ${fmt(m.costUSD)} |`);
    }
  }
  lines.push("", `<!-- claude-usage:${JSON.stringify(summary)} -->`);
  return lines.join("\n");
}

function compareSummaries(before, after) {
  const rows = [
    ["呼び出し回数", before.calls, after.calls, 0],
    ["ターン数", before.turns, after.turns, 0],
    ["利用費 (USD)", before.costUsd, after.costUsd, 4],
    ["1回あたり利用費 (USD)", before.costPerCallUsd, after.costPerCallUsd, 4],
    ["1回あたりターン", before.turnsPerCall, after.turnsPerCall, 1],
  ];
  const lines = ["### Claude利用量の比較", "", "| 項目 | 前 | 後 | 増減 | 増減率 |", "|---|---:|---:|---:|---:|"];
  for (const [name, a, b, digits] of rows) {
    const diff = b - a;
    const sign = diff >= 0 ? "+" : "";
    const rate = a ? `${sign}${fmt((diff / a) * 100, 1)}%` : "—";
    lines.push(`| ${name} | ${fmt(a, digits)} | ${fmt(b, digits)} | ${sign}${fmt(diff, digits)} | ${rate} |`);
  }
  return lines.join("\n");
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
  let text = null;
  if (command === "summarize" && first) {
    const summary = summarizeEntries(readJson(first), second ?? process.env.USAGE_LABEL ?? "");
    console.log(JSON.stringify(summary));
    text = renderSummary(summary);
  } else if (command === "compare" && first && second) {
    const before = readJson(first);
    const after = readJson(second);
    if (!before || !after) {
      console.error("compare の入力が読めません");
      process.exit(1);
    }
    text = compareSummaries(before, after);
    console.log(text);
  } else {
    console.error("使い方: claude-usage.js summarize <execution_file> [ラベル] | compare <前.json> <後.json>");
    process.exit(1);
  }
  if (process.env.GITHUB_STEP_SUMMARY && text) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

module.exports = { compareSummaries, formatDuration, renderLine, renderSummary, summarizeEntries };
