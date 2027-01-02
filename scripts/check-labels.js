#!/usr/bin/env node
"use strict";

// ラベルとイシューテンプレートの正（.github/labels.json）と、
// 参照側の実状態の同期ずれを出す（dev-standards#2266）。
// 正に無い名前のラベルは、「余分（名前違いの疑い）」として、欠落とは分けて出す。
// 作成・更新の自動化はしない。レポートに留める。
// 設定の変更は、人の作業である（スマホのGitHubでラベルを足せる）。
//
// 使い方: node scripts/check-labels.js <owner/repo> [...]

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

// expected: [{ name, color, description }]。actual: GitHub APIのラベル一覧
// 戻り値: issues は欠落・色違い・説明違いの文。extras は正に無いラベルの名前
function compareLabels(expected, actual) {
  const byName = new Map(actual.map((label) => [label.name, label]));
  const issues = [];
  for (const want of expected) {
    const got = byName.get(want.name);
    if (!got) {
      issues.push(`${want.name}: ありません`);
      continue;
    }
    if (String(got.color).toLowerCase() !== want.color.toLowerCase()) {
      issues.push(`${want.name}: 色が違います（正: ${want.color}、実際: ${got.color}）`);
    }
    if ((got.description || "") !== want.description) {
      issues.push(`${want.name}: 説明が違います（正: ${want.description}、実際: ${got.description || "なし"}）`);
    }
  }
  const expectedNames = new Set(expected.map((label) => label.name));
  const extras = actual.map((label) => label.name).filter((name) => !expectedNames.has(name));
  return { issues, extras };
}

// 余分は、プロダクト固有のラベルも含みうる。そのため、出すだけで、終了コードは変えない
function formatReport(repo, { issues, extras }) {
  const summary = issues.length === 0 ? "ずれはありません" : `${issues.length}件のずれ`;
  const lines = [`${repo}: ${summary}、余分${extras.length}件`, ...issues.map((issue) => `- ${issue}`)];
  if (extras.length > 0) {
    lines.push("余分（正に無い名前。名前違いの疑い）:", ...extras.map((name) => `- ${name}`));
  }
  return lines;
}

function fetchLabels(repo) {
  const out = execFileSync("gh", ["api", `repos/${repo}/labels`, "--paginate"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(out);
}

function main(argv) {
  const definition = JSON.parse(fs.readFileSync(path.join(ROOT, ".github/labels.json"), "utf8"));
  const repos = argv.length > 0 ? argv : ["bamiyanapp/dev-standards"];
  let failed = false;
  for (const repo of repos) {
    const result = compareLabels(definition.labels, fetchLabels(repo));
    console.log(formatReport(repo, result).join("\n"));
    if (result.issues.length > 0) failed = true;
  }
  if (failed) process.exitCode = 1;
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { compareLabels, formatReport };
