"use strict";

// status-digestの配線の契約を守る（#2586）。集計そのものは、scripts/status-digest.test.jsで確かめる。
// ここでは、他のリポジトリから呼んでも動く形かを、action.ymlの構造で確かめる
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const action = yaml.load(fs.readFileSync(path.join(__dirname, "action.yml"), "utf8"));
const step = action.runs.steps.find((item) => /status-digest\.js/.test(item.run ?? ""));

test("github-tokenは必須で、ほかの入力には既定値がある", () => {
  assert.equal(action.inputs["github-token"].required, true);
  assert.equal(action.inputs.label.default, "status-digest");
  assert.equal(action.inputs.workflows.default, "");
  assert.equal(action.inputs["local-llm-report"].default, "false", "軽量LLMの候補は、dev-standards向けのため、既定では出さない");
});

test("スクリプトは、このactionのリポジトリから実行する（呼び出し側の相対パスに頼らない）", () => {
  assert.equal(step.env.ACTION_PATH, "${{ github.action_path }}");
  assert.match(step.run, /node "\$ACTION_PATH\/\.\.\/\.\.\/\.\.\/scripts\/status-digest\.js"/);
  // 3つ上が、リポジトリのルート（このファイルは.github/actions/status-digest/にある）
  assert.ok(fs.existsSync(path.resolve(__dirname, "..", "..", "..", "scripts", "status-digest.js")));
});

test("呼び出し元のリポジトリを対象にし、入力は環境変数で渡す（スクリプトに直接埋めない）", () => {
  assert.equal(step.env.REPO, "${{ github.repository }}");
  assert.equal(step.env.GH_TOKEN, "${{ inputs.github-token }}");
  assert.equal(step.env.DIGEST_LABEL, "${{ inputs.label }}");
  assert.equal(step.env.DIGEST_WORKFLOWS, "${{ inputs.workflows }}");
  // 'true' のときだけ出す。空文字や打ち間違いは、false にする
  assert.equal(step.env.DIGEST_LOCAL_LLM_REPORT, "${{ inputs.local-llm-report == 'true' }}");
  assert.doesNotMatch(step.run, /\$\{\{/);
});

test("失敗を隠さずに、実行の記録（Job Summary）へも出す", () => {
  // shell: bash は、pipefail が有効になる
  assert.equal(step.shell, "bash");
  assert.match(step.run, /\| tee -a "\$GITHUB_STEP_SUMMARY"/);
});
