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
