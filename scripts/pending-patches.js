#!/usr/bin/env node
"use strict";

// 未適用のpending workflow patchの一覧と鮮度を出す（dev-standards#2275）。
// パッチごとに、現在のmainに当たるか（git apply --check）と、
// 対応するイシューが開いているかを出す。
// 警告は、当たらない場合と、イシューが閉じているのに残っている場合である。
// パッチの適用は、手動確認に残す。
//
// 使い方:
//   node scripts/pending-patches.js [--check-issues] [--markdown]
// --check-issues は、ghコマンドでイシューの状態を読む。
// --markdown は、PR本文の末尾に貼れる表を出す。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

// ファイル名（<イシュー番号>.patch）から番号を取り出す。数字でなければnull
function issueNumberOf(fileName) {
  const match = /^(\d+)\.patch$/.exec(fileName);
  return match ? Number(match[1]) : null;
}

// patches: [{ file, issue, applies }]。issueStates: { 番号: "open" | "closed" }
function classify(patches, issueStates = {}) {
  return patches.map((patch) => {
    const state = patch.issue ? (issueStates[patch.issue] ?? null) : null;
    const warnings = [];
    if (!patch.applies) warnings.push("現在のmainに当たらない");
    if (state === "closed") warnings.push("イシューが閉じているのに残っている");
    if (!patch.issue) warnings.push("ファイル名がイシュー番号ではない");
    return { ...patch, state, warnings };
  });
}

function issueLabel(row) {
  if (!row.issue) return "不明";
  return "#" + row.issue + (row.state ? "（" + row.state + "）" : "");
}

function renderMarkdown(rows) {
  const lines = ["| パッチ | イシュー | mainに当たるか | 警告 |", "|---|---|---|---|"];
  for (const row of rows) {
    const applies = row.applies ? "当たる" : "当たらない";
    lines.push(`| ${row.file} | ${issueLabel(row)} | ${applies} | ${row.warnings.join("、") || "なし"} |`);
  }
  return lines.join("\n");
}

function listPatches(root = ROOT) {
  const dir = path.join(root, ".github", "pending-workflow-patches");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".patch"))
    .sort()
    .map((file) => {
      let applies = true;
      try {
        execFileSync("git", ["apply", "--check", path.join(dir, file)], { cwd: root, stdio: "pipe" });
      } catch {
        applies = false;
      }
      return { file, issue: issueNumberOf(file), applies };
    });
}

function fetchIssueStates(issues) {
  const states = {};
  for (const issue of issues) {
    try {
      const out = execFileSync("gh", ["api", `repos/{owner}/{repo}/issues/${issue}`, "--jq", ".state"], {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      states[issue] = out.trim();
    } catch {
      states[issue] = null;
    }
  }
  return states;
}

function printRows(rows) {
  for (const row of rows) {
    const warning = row.warnings.length ? " ⚠ " + row.warnings.join("、") : "";
    const issue = row.issue ? "#" + row.issue : "不明";
    console.log(`${row.file}: イシュー${issue}、mainに${row.applies ? "当たる" : "当たらない"}${warning}`);
  }
}

function main(argv) {
  const patches = listPatches();
  const states = argv.includes("--check-issues")
    ? fetchIssueStates(patches.map((patch) => patch.issue).filter(Boolean))
    : {};
  const rows = classify(patches, states);
  if (argv.includes("--markdown")) {
    console.log(renderMarkdown(rows));
  } else if (rows.length === 0) {
    console.log("未適用のpending patchはありません");
  } else {
    printRows(rows);
  }
  if (rows.some((row) => row.warnings.length > 0)) process.exitCode = 1;
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { issueNumberOf, classify, renderMarkdown, listPatches };
