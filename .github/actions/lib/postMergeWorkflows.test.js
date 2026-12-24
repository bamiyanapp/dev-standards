"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseWorkflowList, startPostMergeWorkflows } = require("./postMergeWorkflows.js");

const context = { repo: { owner: "o", repo: "r" } };

function fake({ failWith = {} } = {}) {
  const dispatched = [];
  const warnings = [];
  const github = {
    rest: {
      actions: {
        createWorkflowDispatch: async (args) => {
          if (failWith[args.workflow_id]) throw failWith[args.workflow_id];
          dispatched.push(args);
        },
      },
    },
  };
  return { github, core: { warning: (message) => warnings.push(message) }, dispatched, warnings };
}

test("parseWorkflowList: カンマ区切りを配列にする。空白と空の要素は除く", () => {
  assert.deepEqual(parseWorkflowList(" cd.yml, notify.yml ,,"), ["cd.yml", "notify.yml"]);
  assert.deepEqual(parseWorkflowList(""), []);
  assert.deepEqual(parseWorkflowList(undefined), []);
});

test("startPostMergeWorkflows: 指定したworkflowを、マージ先のブランチで起動する", async () => {
  const { github, core, dispatched, warnings } = fake();
  await startPostMergeWorkflows({ github, context, core, workflows: ["cd.yml", "notify.yml"], ref: "main", tokenKind: "GITHUB_TOKEN" });
  assert.deepEqual(dispatched, [
    { owner: "o", repo: "r", workflow_id: "cd.yml", ref: "main" },
    { owner: "o", repo: "r", workflow_id: "notify.yml", ref: "main" },
  ]);
  assert.deepEqual(warnings, []);
});

test("startPostMergeWorkflows: 権限不足（403）は、例外にせず、必要な権限を警告に書き、残りを起動する", async () => {
  const forbidden = Object.assign(new Error("Resource not accessible by integration"), { status: 403 });
  const { github, core, dispatched, warnings } = fake({ failWith: { "cd.yml": forbidden } });
  await startPostMergeWorkflows({ github, context, core, workflows: ["cd.yml", "notify.yml"], ref: "main", tokenKind: "GITHUB_TOKEN" });
  assert.deepEqual(dispatched.map((d) => d.workflow_id), ["notify.yml"]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /cd\.yml/);
  assert.match(warnings[0], /actions: write/);
});

test("startPostMergeWorkflows: 権限以外の失敗（404等）では、権限の案内を出さない", async () => {
  const notFound = Object.assign(new Error("Not Found"), { status: 404 });
  const { github, core, warnings } = fake({ failWith: { "cd.yml": notFound } });
  await startPostMergeWorkflows({ github, context, core, workflows: ["cd.yml"], ref: "main", tokenKind: "GITHUB_TOKEN" });
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings[0], /actions: write/);
});

test("startPostMergeWorkflows: GITHUB_TOKENでマージし、起動の指定も無ければ、配信が動かないことを警告する", async () => {
  const { github, core, dispatched, warnings } = fake();
  await startPostMergeWorkflows({ github, context, core, workflows: [], ref: "main", tokenKind: "GITHUB_TOKEN" });
  assert.deepEqual(dispatched, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /on: push/);
  assert.match(warnings[0], /BOT_TOKEN/);
});

test("startPostMergeWorkflows: BOT_TOKENのとき、または種別が不明なときは、指定が無くても警告しない", async () => {
  for (const tokenKind of ["BOT_TOKEN", "", undefined]) {
    const { github, core, warnings } = fake();
    await startPostMergeWorkflows({ github, context, core, workflows: [], ref: "main", tokenKind });
    assert.deepEqual(warnings, [], String(tokenKind));
  }
});
