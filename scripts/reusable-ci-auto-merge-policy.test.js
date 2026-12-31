"use strict";

// reusable-ci.ymlの`merge` jobの、自動マージ方針の判定（dev-standards#1870）を、scriptを取り出して動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");
const { MANUAL_REVIEW_MARKER } = require("../.github/actions/lib/autoMergePolicy.js");

const root = path.join(__dirname, "..");
const ci = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-ci.yml"), "utf8"));
const { steps } = ci.jobs.merge;
const step = steps.find((s) => s.id === "auto-merge-policy");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

// checkoutのstepが作る配置（.dev-standards-actions）を、一時ディレクトリに再現する
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "auto-merge-policy-"));
fs.symlinkSync(root, path.join(workspace, ".dev-standards-actions"));
test.after(() => fs.rmSync(workspace, { recursive: true, force: true }));

async function run({ selfRef = "v1.0.0", authors = "", paths = "", pr = {}, files = ["docs/a.md"], comments = [] } = {}) {
  const outputs = {};
  const posted = [];
  const github = {
    paginate: async (fn) => (fn === github.rest.pulls.listFiles ? files.map((filename) => ({ filename })) : comments),
    rest: {
      pulls: {
        listFiles: () => {},
        get: async () => ({ data: { number: 1, state: "open", user: { login: "owner" }, labels: [], changed_files: files.length, ...pr } }),
      },
      issues: {
        listComments: () => {},
        createComment: async (args) => posted.push(["create", args.body]),
        updateComment: async (args) => posted.push(["update", args.body]),
      },
    },
  };
  const summary = { addRaw: () => summary, write: async () => {} };
  const core = { summary, warning() {}, setOutput: (name, value) => { outputs[name] = value; } };
  const context = { repo: { owner: "o", repo: "r" }, payload: { pull_request: { number: 1 } } };
  const fakeProcess = { env: { GITHUB_WORKSPACE: workspace, INPUTS_SELF_REF: selfRef, INPUTS_ALLOWED_AUTHORS: authors, INPUTS_MANUAL_REVIEW_PATHS: paths } };
  await new AsyncFunction("github", "context", "core", "process", "require", step.with.script)(github, context, core, fakeProcess, require);
  return { allow: outputs.allow, posted };
}

test("マージのstepは、方針の判定が通ったときだけ動く", () => {
  assert.match(steps.find((s) => s.id === "merge-pr").if, /steps\.auto-merge-policy\.outputs\.allow == 'true'/);
});

test("対象に当たらないPRは、止めず、コメントもしない", async () => {
  assert.deepEqual(await run({ authors: "owner" }), { allow: "true", posted: [] });
});

test("risk: high・workflowの変更・許可リスト外・参照側の指定パスは、止めて、理由をコメントする", async () => {
  for (const over of [
    { pr: { labels: [{ name: "risk: high" }] } },
    { files: [".github/workflows/ci.yml"] },
    { authors: "someone-else" },
    { paths: "^docs/", files: ["docs/a.md"] },
  ]) {
    const { allow, posted } = await run(over);
    assert.equal(allow, "false", JSON.stringify(over));
    assert.equal(posted.length, 1);
    assert.ok(posted[0][1].startsWith(MANUAL_REVIEW_MARKER));
  }
});

// #2653: auto_merge_allowed_authorsが空でも、所有者（context.repo.owner）と既定botは通し、他は止める
test("許可リストが空のときは、所有者と既定botを導出する（#2653）", async () => {
  assert.deepEqual(await run({ pr: { user: { login: "o" } } }), { allow: "true", posted: [] });
  assert.deepEqual(await run({ pr: { user: { login: "claude[bot]" } } }), { allow: "true", posted: [] });
  const denied = await run({ pr: { user: { login: "someone-else" } } });
  assert.equal(denied.allow, "false");
  assert.match(denied.posted[0][1], /許可リスト/);
});

test("参照中の版を特定できないときは、止めて、既存のコメントを更新する（#2651）", async () => {
  const { allow, posted } = await run({ selfRef: "", comments: [{ id: 3, body: MANUAL_REVIEW_MARKER }] });
  assert.equal(allow, "false");
  assert.equal(posted[0][0], "update");
  assert.ok(posted[0][1].startsWith(MANUAL_REVIEW_MARKER));
  assert.match(posted[0][1], /job\.workflow_sha/);
});

test("閉じたPRには、コメントしない", async () => {
  assert.deepEqual(await run({ pr: { state: "closed" }, files: [".github/workflows/ci.yml"] }), { allow: "true", posted: [] });
});
