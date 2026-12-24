"use strict";

// @claude応答で、モデルを選べることと、指定しないときに何も足さないことを確かめる（dev-standards#2131）。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const workflowsDir = path.join(__dirname, "..", ".github", "workflows");
const load = (name) => yaml.load(fs.readFileSync(path.join(workflowsDir, name), "utf8"));
const MODEL_ARG = "${{ inputs.model != '' && format('--model {0}', inputs.model) || '' }}";

test("reusable-claude.ymlのmodelは、既定が空で、必須ではない", () => {
  const { type, default: defaultValue, required } = load("reusable-claude.yml").on.workflow_call.inputs.model;
  assert.deepEqual({ type, defaultValue, required }, { type: "string", defaultValue: "", required: undefined });
});

for (const name of ["reusable-claude.yml", "reusable-claude-pickup.yml"]) {
  test(`${name}は、modelに値があるときだけ、--modelをclaude_argsへ渡す`, () => {
    const claude = load(name).jobs.claude.steps.find((step) => step.uses?.startsWith("anthropics/claude-code-action@"));
    assert.equal(claude.with.claude_args.split("--model").length, 2);
    assert.ok(claude.with.claude_args.includes(` ${MODEL_ARG} `));
  });
}
