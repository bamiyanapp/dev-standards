"use strict";

// dev-standards#2656: リリースSBOMの添付は既定で有効にする。
// package-lock.jsonが無い参照側では、警告してスキップし、失敗にはしない。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const workflow = yaml.load(
  fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "reusable-cd.yml"), "utf8"),
);
const steps = workflow.jobs.release.steps;

test("enable_release_sbomは、既定で有効である", () => {
  const input = workflow.on.workflow_call.inputs.enable_release_sbom;
  assert.equal(input.type, "boolean");
  assert.equal(input.default, true);
  assert.match(input.description, /リリースアセットが1つ/);
  assert.match(input.description, /package-lock\.jsonが無い場合は、警告してスキップ/);
});

test("enable_changelog_jsonは、prepareCmd設定が前提のためopt-inのままである", () => {
  assert.equal(workflow.on.workflow_call.inputs.enable_changelog_json.default, false);
});

test("package-lock.jsonが無ければ、警告してスキップし、添付ステップは動かない", () => {
  const generate = steps.find((step) => step.id === "release-sbom");
  assert.ok(generate, "SBOM生成ステップが無い");
  assert.match(generate.if, /inputs\.enable_release_sbom/);
  assert.match(generate.run, /\[ ! -f "\$WORKTREE\/package-lock\.json" \]/);
  assert.match(generate.run, /::warning/);
  assert.match(generate.run, /generated=false/);
  assert.match(generate.run, /generated=true/);

  const upload = steps.find((step) => step.name === "SBOMをGitHub Releaseへ添付する");
  assert.ok(upload, "SBOM添付ステップが無い");
  assert.match(upload.if, /steps\.release-sbom\.outputs\.generated == 'true'/);
});
