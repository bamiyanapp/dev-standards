"use strict";

// ローカルモデルが失敗したとき、Sonnetへ渡す引き継ぎデータの生成・表示・保存（issue #2402）。
// 実行器（local-llm-run.js）から分けた。送信はしない（sent: false）。

const fs = require("node:fs");
const path = require("node:path");

const MAX_HANDOFF_PATCH_CHARS = 8000;
const MAX_HANDOFF_OUTPUT_CHARS = 4000;

function tail(text, limit) {
  const value = String(text ?? "");
  return value.length > limit ? `…（先頭を省略）\n${value.slice(-limit)}` : value;
}

// ローカルモデルが失敗したとき、Sonnetへ渡す材料。送信はしない（`sent: false`）
function buildHandoff({ task, stage, reasons, patchText, testOutput }) {
  const leaksSecret = reasons.some((reason) => /秘密情報/.test(reason));
  return {
    version: 1,
    target: "claude",
    sent: false,
    stage,
    reasons,
    issue: { title: String(task.title ?? ""), body: String(task.body ?? "") },
    files: (Array.isArray(task.files) ? task.files : []).map((file) => file.path),
    // 秘密情報らしき値を含むパッチは、引き継ぎにも載せない
    failedPatch: leaksSecret ? "" : String(patchText ?? "").slice(0, MAX_HANDOFF_PATCH_CHARS),
    testOutputTail: tail(testOutput, MAX_HANDOFF_OUTPUT_CHARS),
    guidance:
      "ローカルモデルが1回だけ試して失敗した。失敗パッチは参考で、そのまま使わない。" +
      "同じ範囲（対象ファイルだけ）で、最小の修正を作り直す。",
  };
}

function renderHandoffMarkdown(handoff) {
  const lines = [
    `## ローカルモデルの失敗（${handoff.stage}）`,
    "",
    ...handoff.reasons.map((reason) => `- ${reason}`),
    "",
    handoff.guidance,
    "",
    `## イシュー: ${handoff.issue.title}`,
    "",
    handoff.issue.body,
    "",
    `対象ファイル: ${handoff.files.join(", ")}`,
  ];
  if (handoff.failedPatch) lines.push("", "## 失敗したパッチ", "```diff", handoff.failedPatch.trimEnd(), "```");
  if (handoff.testOutputTail) lines.push("", "## テストの出力（末尾）", "```", handoff.testOutputTail.trimEnd(), "```");
  return `${lines.join("\n")}\n`;
}

function writeHandoffs(handoffDir, handoffs) {
  fs.mkdirSync(handoffDir, { recursive: true });
  for (const { index, handoff } of handoffs) {
    fs.writeFileSync(path.join(handoffDir, `case-${index}.json`), `${JSON.stringify(handoff, null, 2)}\n`);
    fs.writeFileSync(path.join(handoffDir, `case-${index}.md`), renderHandoffMarkdown(handoff));
  }
}

module.exports = { buildHandoff, renderHandoffMarkdown, tail, writeHandoffs };
