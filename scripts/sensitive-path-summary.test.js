"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, render } = require("./sensitive-path-summary.js");

test("波及の大きい経路だけを分類する", () => {
  const groups = summarize([".claude/settings.json", ".github/workflows/ci.yml", "default.json", "docs/foo.md"]);
  assert.deepEqual(groups.map((g) => g.files), [[".claude/settings.json"], [".github/workflows/ci.yml"], ["default.json"]]);
  assert.match(render(groups), /変更レビュー/);
  assert.match(render([]), /ありません/);
});

test("AI設定ファイルと共有コードも波及の大きい経路として拾う（#1755）", () => {
  const groups = summarize([
    "CLAUDE.md",
    ".vscode/tasks.json",
    ".cursor/rules/x.mdc",
    "shared/pwa/UpdateNotifier.jsx",
    "docs/foo.md",
  ]);
  assert.deepEqual(groups.map((g) => g.files), [
    ["CLAUDE.md", ".vscode/tasks.json", ".cursor/rules/x.mdc"],
    ["shared/pwa/UpdateNotifier.jsx"],
  ]);
});
