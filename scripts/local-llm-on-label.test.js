"use strict";

// ラベル local-llm-ok の付与で、軽量LLMが動く仕組み（#2499）の、workflowの組み立てを固定する。
// 実際の起動は、マージ後でないと確かめられない。ここでは、取り違えると動かなくなる所だけを見る。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const WORKFLOWS = path.join(__dirname, "..", ".github", "workflows");
const load = (name) => yaml.load(fs.readFileSync(path.join(WORKFLOWS, name), "utf8"));
const triggers = (doc) => doc.on ?? doc[true];

const onLabel = load("local-llm-on-label.yml");
const shadow = load("local-llm-shadow.yml");

test("ラベルでの起動は、issuesのlabeledだけで、ラベル local-llm-ok のときだけ動く", () => {
  assert.deepEqual(Object.keys(triggers(onLabel)), ["issues"]);
  assert.deepEqual(triggers(onLabel).issues.types, ["labeled"]);
  assert.match(onLabel.jobs.run.if, /github\.event\.label\.name == 'local-llm-ok'/);
  assert.match(onLabel.jobs.report.if, /github\.event\.label\.name == 'local-llm-ok'/);
});

test("そのイシュー1件の番号を、本体へ渡す。BOT_TOKENも渡す", () => {
  const run = onLabel.jobs.run;
  assert.equal(run.uses, "./.github/workflows/local-llm-shadow.yml");
  assert.equal(run.with.issue_numbers, "${{ github.event.issue.number }}");
  assert.equal(run.secrets.BOT_TOKEN, "${{ secrets.BOT_TOKEN }}");
});

test("同じイシューの実行は、イシュー番号ごとに、1件ずつにする", () => {
  assert.match(onLabel.concurrency.group, /github\.event\.issue\.number/);
  assert.equal(onLabel.concurrency["cancel-in-progress"], false);
});

test("呼び出し側の権限は、呼ばれる側のjobが使う権限を、すべて含む", () => {
  const granted = onLabel.jobs.run.permissions;
  const rank = { none: 0, read: 1, write: 2 };
  for (const [jobName, job] of Object.entries(shadow.jobs)) {
    for (const [scope, level] of Object.entries(job.permissions ?? {})) {
      assert.ok(
        rank[granted[scope] ?? "none"] >= rank[level],
        `${jobName} の ${scope}: ${level} を、呼び出し側が与えていない`,
      );
    }
  }
});

test("本体は、手動起動と呼び出しで、同じ入力を受け取る", () => {
  const dispatch = Object.keys(triggers(shadow).workflow_dispatch.inputs).sort();
  const call = triggers(shadow).workflow_call;
  assert.deepEqual(Object.keys(call.inputs).sort(), dispatch);
  assert.ok("BOT_TOKEN" in call.secrets);
  for (const input of Object.values(call.inputs)) assert.equal(input.type, "string");
});

test("実行が成功以外で終わったら、イシューへ知らせる（キャンセルも含む）", () => {
  const report = onLabel.jobs.report;
  assert.equal(report.needs, "run");
  assert.match(report.if, /always\(\)/);
  assert.match(report.if, /needs\.run\.result != 'success'/);
  assert.equal(report.permissions.issues, "write");
});
