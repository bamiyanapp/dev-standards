"use strict";

// build-docs-siteの配線の契約を守る（issue #2518）。実際の生成は、
// scripts/site-docs-standalone.test.jsで確かめる。ここでは、action.ymlの構造だけを検証する
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const action = yaml.load(fs.readFileSync(path.join(__dirname, "action.yml"), "utf8"));
const steps = action.runs.steps;

test("configとout-dirが必須で、node-versionには既定値がある", () => {
  assert.equal(action.inputs.config.required, true);
  assert.equal(action.inputs["out-dir"].required, true);
  assert.equal(action.inputs["node-version"].required, false);
  assert.equal(action.inputs["node-version"].default, "24");
});

test("依存は、このactionのリポジトリのsite/で入れる（呼び出し側のリポジトリではない）", () => {
  const install = steps.find((step) => /dependencies/.test(step.name));
  assert.equal(install.run, "npm ci --no-audit --no-fund");
  assert.equal(install["working-directory"], "${{ github.action_path }}/../../../site");
  // 3つ上が、リポジトリのルート（このファイルは.github/actions/build-docs-site/にある）
  assert.ok(fs.existsSync(path.resolve(__dirname, "..", "..", "..", "site", "package-lock.json")));
});

test("生成は、呼び出し側のworkspaceで実行し、入力を環境変数経由で渡す（スクリプトに直接埋めない）", () => {
  const build = steps.find((step) => step.id === "build");
  assert.equal(build["working-directory"], "${{ github.workspace }}");
  assert.equal(build.env.INPUTS_CONFIG, "${{ inputs.config }}");
  assert.equal(build.env.INPUTS_OUT_DIR, "${{ inputs.out-dir }}");
  assert.doesNotMatch(build.run, /\$\{\{\s*inputs\./);
  assert.match(build.run, /site\/scripts\/build-docs-site\.js/);
});

test("出力のout-dirは、buildのstepの出力である", () => {
  assert.equal(action.outputs["out-dir"].value, "${{ steps.build.outputs.out-dir }}");
});
