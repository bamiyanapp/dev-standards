"use strict";

// 共通のCLAUDE.mdとスキルをClaudeが読めるよう、サブモジュールを既定で取得することを確かめる（dev-standards#2093）。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const workflowsDir = path.join(__dirname, "..", ".github", "workflows");

for (const name of ["reusable-claude.yml", "reusable-claude-pickup.yml"]) {
  test(`${name}は、Claudeを動かす前に、サブモジュールを既定で取得する`, () => {
    const workflow = yaml.load(fs.readFileSync(path.join(workflowsDir, name), "utf8"));
    const { type, default: defaultValue } = workflow.on.workflow_call.inputs.submodules;
    assert.deepEqual({ type, defaultValue }, { type: "boolean", defaultValue: true });

    const { steps } = workflow.jobs.claude;
    const checkout = steps.findIndex((step) => step.uses?.startsWith("actions/checkout@"));
    const claude = steps.findIndex((step) => step.uses?.startsWith("anthropics/claude-code-action@"));
    assert.ok(checkout >= 0 && checkout < claude);
    assert.equal(steps[checkout].with.submodules, "${{ inputs.submodules }}");
  });
}
