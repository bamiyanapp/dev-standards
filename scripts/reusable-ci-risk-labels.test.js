"use strict";

// reusable-ci.ymlの「Risk Summaryを作成して投稿する」が、risk:ラベルを付け替える配線を確かめる（dev-standards#2284）。
// 付けるべき集合の決め方と、付け外しは、.github/actions/lib/riskLabels.test.js が確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const workflow = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-ci.yml"), "utf8"));
const job = workflow.jobs["dependency-risk-summary"];
const steps = job.steps;
const indexOf = (name) => steps.findIndex((step) => step.name === name);
const SUMMARY = "Risk Summaryを作成して投稿する";
const CHECKOUT = "dev-standardsをチェックアウトする（ローカルスクリプト用）";
const script = steps[indexOf(SUMMARY)].with.script;
const LIB = ".dev-standards-actions/.github/actions/lib/riskLabels.js";

test("Risk Summaryの工程は、dev-standardsをチェックアウトした後にあり、ラベルを付け外しできる権限がある", () => {
  assert.ok(indexOf(CHECKOUT) >= 0 && indexOf(SUMMARY) > indexOf(CHECKOUT));
  assert.equal(steps[indexOf(CHECKOUT)].with.path, ".dev-standards-actions");
  assert.equal(job.permissions.issues, "write");
  assert.equal(job.permissions["pull-requests"], "write");
  assert.ok(fs.existsSync(path.join(root, ".github", "actions", "lib", "riskLabels.js")));
});

test("ラベルの付け替えは、libのsyncRiskLabelsに任せる。工程の中に、ラベルの付与を直接書かない", () => {
  assert.ok(script.includes(LIB), "riskLabels.jsを、チェックアウトしたパスから読んでいない");
  assert.ok(!script.includes("addLabels") && !script.includes("createLabel"), "ラベルの付与が、工程の中に残っている");
  const calls = script.split("syncRiskLabels({").length - 1;
  assert.equal(calls, 2, "付け替えは、通常の経路と、報告すべきリスクが無い経路の2か所で呼ぶ");
});

// riskLabels.jsは、risk: highを付けたのがgithub-actions[bot]のときだけ外す（dev-standards#2633）。
// 別のトークン（BOT_TOKEN等）で付けると、判定が付けたラベルも、外れなくなる
test("Risk Summaryの工程は、既定のGITHUB_TOKENでラベルを付ける（トークンを差し替えない）", () => {
  assert.equal(steps[indexOf(SUMMARY)].with["github-token"], undefined);
});

// 工程のスクリプトを、実際に動かす。GitHubの式（${{ }}）は、値に置き換える
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const compiled = (code) => new AsyncFunction("github", "context", "core", "require", "process", code.replace(/\$\{\{[^}]*\}\}/g, "false"));

test("工程のスクリプトは、構文として読める", () => {
  assert.doesNotThrow(() => compiled(script));
});

test("報告すべきリスクが無いPRでは、前の判定のラベルが残らないよう、LowとLowでsyncRiskLabelsを呼んで終わる", async () => {
  const calls = [];
  const fakeRequire = (name) => {
    if (name === "fs") return { existsSync: () => false, readFileSync: () => "" };
    if (name.endsWith(LIB)) return { syncRiskLabels: async (args) => calls.push(args) };
    throw new Error(`想定外のrequire: ${name}`);
  };
  const processStub = { env: { GITHUB_WORKSPACE: "/work" } };
  const github = { rest: { issues: { createComment: async () => assert.fail("コメントは投稿しない") } } };
  await compiled(script)(github, {}, {}, fakeRequire, processStub);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0].riskResult, calls[0].staleRiskResult], [{ level: "low" }, { level: "low" }]);
});
