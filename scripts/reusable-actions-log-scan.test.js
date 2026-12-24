"use strict";

// reusable-actions-log-scan.yml（dev-standards#1959）の権限と、呼び出すスクリプトを確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const load = (name) => yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", name), "utf8"));
const reusable = load("reusable-actions-log-scan.yml");
const caller = load("actions-log-scan.yml");

test("権限は、実行ログの読み取りだけにし、呼び出し側も同じ権限を渡す", () => {
  assert.deepEqual(reusable.permissions, {});
  assert.deepEqual(reusable.jobs.scan.permissions, { actions: "read" });
  assert.deepEqual(caller.jobs.scan.permissions, reusable.jobs.scan.permissions);
});

test("実在するスクリプトを実行し、入力は環境変数で渡す", () => {
  const { run, env } = reusable.jobs.scan.steps.at(-1);
  const [, script] = run.match(/^node \.dev-standards-actions\/(\S+) /);
  assert.ok(fs.existsSync(path.join(root, script)), script);
  assert.doesNotMatch(run, /\$\{\{/);
  assert.equal(env.INPUTS_RUNS_PER_WORKFLOW, "${{ inputs.runs_per_workflow }}");
});
