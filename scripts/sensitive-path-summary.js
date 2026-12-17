"use strict";

// dev-standards更新PRで、波及の大きい経路（.claude/・workflow・default.json）の
// 変更を要約する（issue #1755）。使い方:
//   git diff --name-only origin/main...HEAD | node scripts/sensitive-path-summary.js
// GITHUB_STEP_SUMMARYがあれば、そこへも追記する。

const fs = require("node:fs");

const SENSITIVE = [
  {
    label: "AI設定（.claude/・CLAUDE.md・AGENTS.md・GEMINI.md・.cursor/・.gemini/・.vscode/）",
    test: (file) =>
      file.startsWith(".claude/") ||
      file.startsWith(".cursor/") ||
      file.startsWith(".gemini/") ||
      file.startsWith(".vscode/") ||
      ["CLAUDE.md", "AGENTS.md", "GEMINI.md"].includes(file),
  },
  { label: "CI/CD（.github/workflows/・actions/）", test: (file) => file.startsWith(".github/workflows/") || file.startsWith(".github/actions/") },
  { label: "Renovate共有プリセット（default.json）", test: (file) => file === "default.json" },
  { label: "依存更新の経路（renovate.json）", test: (file) => file === "renovate.json" },
  // shared/は参照側へsymlink・コピーで配布され、全プロダクトの実行コードになる
  { label: "共有コード（shared/）", test: (file) => file.startsWith("shared/") },
];

function summarize(files) {
  return SENSITIVE
    .map(({ label, test }) => ({ label, files: files.filter(test) }))
    .filter((group) => group.files.length > 0);
}

function render(groups) {
  if (groups.length === 0) return "波及の大きい経路の変更はありません。\n";
  const lines = ["## 変更レビュー（波及の大きい経路）", ""];
  for (const group of groups) {
    lines.push(`### ${group.label}`, "", ...group.files.map((file) => `- \`${file}\``), "");
  }
  lines.push("マージ前に、上記の差分を確認してください。");
  return lines.join("\n") + "\n";
}

function main() {
  const input = fs.readFileSync(0, "utf8");
  const files = input.split("\n").map((line) => line.trim()).filter(Boolean);
  const markdown = render(summarize(files));
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

if (require.main === module) main();

module.exports = { summarize, render };
