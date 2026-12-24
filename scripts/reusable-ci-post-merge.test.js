"use strict";

// reusable-ci.ymlの`merge` jobの、マージ後のworkflow起動（dev-standards#1748）を、scriptを取り出して動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const ci = yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "reusable-ci.yml"), "utf8"));
const job = ci.jobs.merge;
const step = job.steps.find((s) => s.id === "merge-pr");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

async function run({ workflows = "", tokenKind, dispatchError = null }) {
  const dispatched = [];
  const warnings = [];
  const logs = [];
  const github = {
    rest: {
      pulls: { get: async () => ({ data: { state: "open" } }), merge: async () => ({ data: { sha: "merged" } }) },
      git: { deleteRef: async () => {} },
      actions: {
        createWorkflowDispatch: async (args) => {
          if (dispatchError) throw dispatchError;
          dispatched.push([args.workflow_id, args.ref]);
        },
      },
    },
  };
  const context = { repo: { owner: "o", repo: "r" }, payload: { pull_request: { number: 1, head: { ref: "feat", sha: "h" }, base: { ref: "main" } } } };
  const core = { setOutput() {}, warning: (message) => warnings.push(message) };
  const fakeProcess = { env: { INPUTS_POST_MERGE_WORKFLOWS: workflows, TOKEN_KIND: tokenKind } };
  const fakeConsole = { log: (message) => logs.push(message), error: (message) => logs.push(message) };
  await new AsyncFunction("github", "context", "core", "process", "console", step.with.script)(github, context, core, fakeProcess, fakeConsole);
  return { dispatched, warnings, logs };
}

test("merge jobは、permissionsを宣言しない（呼び出し側のactions: writeを引き継ぐ）", () => {
  assert.equal(job.permissions, undefined);
});

test("トークンの種別は、マージに使うトークンと同じ条件で決める", () => {
  assert.equal(step.env.TOKEN_KIND, "${{ secrets.BOT_TOKEN != '' && 'BOT_TOKEN' || 'GITHUB_TOKEN' }}");
  assert.equal(step.with["github-token"], "${{ secrets.BOT_TOKEN != '' && secrets.BOT_TOKEN || secrets.GITHUB_TOKEN }}");
});

test("マージに使ったトークンの種別を、ログへ出す（dev-standards#1698）", async () => {
  for (const tokenKind of ["BOT_TOKEN", "GITHUB_TOKEN"]) {
    const { logs } = await run({ tokenKind });
    assert.ok(logs.includes(`Attempting to merge PR #1（トークン: ${tokenKind}）`), tokenKind);
  }
});

test("GITHUB_TOKENでも、指定したworkflowを起動する", async () => {
  const { dispatched, warnings } = await run({ workflows: "cd.yml, notify.yml", tokenKind: "GITHUB_TOKEN" });
  assert.deepEqual(dispatched, [["cd.yml", "main"], ["notify.yml", "main"]]);
  assert.deepEqual(warnings, []);
});

test("権限不足（403）は、失敗にせず、必要な権限を警告に書く", async () => {
  const { warnings } = await run({ workflows: "cd.yml", tokenKind: "GITHUB_TOKEN", dispatchError: Object.assign(new Error("Resource not accessible by integration"), { status: 403 }) });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /actions: write/);
});

test("GITHUB_TOKENで、起動の指定が無いときだけ、配信が動かないことを警告する", async () => {
  const fallback = await run({ tokenKind: "GITHUB_TOKEN" });
  assert.equal(fallback.warnings.length, 1);
  assert.match(fallback.warnings[0], /on: push/);
  assert.deepEqual((await run({ tokenKind: "BOT_TOKEN" })).warnings, []);
});
