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

// @claude応答の既定も、pickup系と同じSonnetに寄せる（dev-standards#2657）。
// 明示した場合はその値を優先し、空を指定した場合はactionの既定に任せる。
test("reusable-claude.ymlのmodelの既定は、Sonnetである（Opusではない）", () => {
  const { type, default: defaultValue, required } = load("reusable-claude.yml").on.workflow_call.inputs.model;
  assert.deepEqual(
    { type, defaultValue, required },
    { type: "string", defaultValue: "claude-sonnet-5-6", required: undefined },
  );
});

// バッチ（自動着手・CIの失敗の直し）の既定は、利用枠を節約するためSonnetにする（dev-standards#2214）。
// 呼び出し側がmodelを指定すれば、その値が優先される。Opusに戻すときは、claude-opus-5-6を指定する。
for (const name of ["reusable-claude-pickup.yml", "reusable-claude-pr-watch.yml"]) {
  test(`${name}のmodelの既定は、Sonnetである（Opusではない）`, () => {
    const { type, default: defaultValue, required } = load(name).on.workflow_call.inputs.model;
    assert.deepEqual({ type, defaultValue, required }, { type: "string", defaultValue: "claude-sonnet-5-6", required: undefined });
  });
}

test("reusable-claude-pr-watch.ymlは、modelに値があるときだけ、--modelをclaude_argsへ渡す", () => {
  const steps = Object.values(load("reusable-claude-pr-watch.yml").jobs).flatMap((job) => job.steps ?? []);
  const claude = steps.find((step) => step.uses?.startsWith("anthropics/claude-code-action@"));
  assert.ok(claude, "claude-code-actionの工程が見つからない");
  assert.equal(claude.with.claude_args.split("--model").length, 2);
  assert.ok(claude.with.claude_args.includes(MODEL_ARG));
});

for (const name of ["reusable-claude.yml", "reusable-claude-pickup.yml"]) {
  test(`${name}は、modelに値があるときだけ、--modelをclaude_argsへ渡す`, () => {
    const claude = load(name).jobs.claude.steps.find((step) => step.uses?.startsWith("anthropics/claude-code-action@"));
    assert.equal(claude.with.claude_args.split("--model").length, 2);
    assert.ok(claude.with.claude_args.includes(` ${MODEL_ARG} `));
  });
}
