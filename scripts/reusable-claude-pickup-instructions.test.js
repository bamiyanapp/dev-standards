"use strict";

// 自動着手の追加指示（--append-system-prompt）と、パッチで残す場合の規約の食い違いを防ぐ（dev-standards#2721）。
// 規約（docs/ai-ops/auto-pickup/claude-auto-pickup-workflow-issues.md）は、workflowの差分をパッチで残すPRに、
// Closesではなく、Refsを書くよう定める。追加指示が常にClosesを指示すると、依頼の無いイシューで、
// パッチが適用されないまま、イシューが閉じる。
// 実行: node --test scripts/reusable-claude-pickup-instructions.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const file = path.join(__dirname, "..", ".github", "workflows", "reusable-claude-pickup.yml");
const workflow = yaml.load(fs.readFileSync(file, "utf8"));
const claudeStep = workflow.jobs.claude.steps.find((step) => step.uses?.startsWith("anthropics/claude-code-action@"));
const args = String(claudeStep.with.claude_args);

test("追加指示は、通常のPRの本文に、Closesを書くよう指示する", () => {
  assert.match(args, /Closes #\$\{\{ needs\.gate\.outputs\.number \}\}/);
});

test("追加指示は、workflowをパッチで残す場合は、ClosesではなくRefsを書くよう指示する", () => {
  assert.match(args, /\.github\/workflows\/.{0,40}パッチ/);
  assert.match(args, /Closes.{0,20}ではなく.{0,10}Refs #\$\{\{ needs\.gate\.outputs\.number \}\}/);
});

test("追加指示は、Refsを書く理由（パッチを適用するまで、イシューを閉じない）を含む", () => {
  assert.match(args, /パッチ.{0,30}適用.{0,30}(閉じ|クローズ)/);
});
