"use strict";

// 質問への回答で再開する workflow の、権限の判定が、再利用 workflow の中にあることを確かめる（dev-standards#2794）。
// 参照側は、トリガーと uses: だけを書く。判定のスクリプトは、再利用 workflow が、参照中の版から取得する。
// 判定のステップは、gh を偽物に差し替えて、そのまま動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const load = (name) => yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", name), "utf8"));
const caller = load("claude-resume.yml");
const reusable = load("reusable-claude-resume.yml");
const steps = reusable.jobs.resume.steps;
const checkStep = steps.find((step) => step.id === "check");
const LIB = path.join(root, ".github", "actions", "lib", "resumeCommand.js");

test("呼び出し側は、トリガーと uses: だけで、スクリプトを読まない", () => {
  assert.deepEqual(Object.keys(caller.jobs), ["resume"]);
  const job = caller.jobs.resume;
  assert.equal(job.uses, "./.github/workflows/reusable-claude-resume.yml");
  assert.equal(job.steps, undefined);
  assert.equal(JSON.stringify(caller).includes("resumeCommand"), false);
  // 入口の絞り込み（回答・再開で始まる、needs-human が付く、Bot ではない、PR ではない）は、呼び出し側に残す
  for (const word of ["pull_request", "回答", "再開", "needs-human", "Bot"]) assert.ok(job.if.includes(word), word);
});

test("再利用 workflow は、権限を上げず、判定のスクリプトを参照中の版から取得する", () => {
  assert.deepEqual(reusable.permissions, { issues: "write" });
  const checkout = steps.find((step) => step.uses?.startsWith("actions/checkout@"));
  assert.equal(checkout.with.repository, "bamiyanapp/dev-standards");
  assert.ok(checkout.with.ref.includes("job.workflow_sha") && checkout.with.ref.includes("inputs.self_ref"));
  assert.equal(checkout.with["persist-credentials"], false);
  assert.equal(checkout.with["sparse-checkout"], ".github/actions/lib/resumeCommand.js");
  assert.ok(checkStep.env.RESUME_LIB.includes(`${checkout.with.path}/.github/actions/lib/resumeCommand.js`));
  assert.ok(reusable.on.workflow_call.inputs.self_ref, "self_ref の入力がある");
  assert.equal(reusable.on.workflow_call.inputs.self_ref.required, false);
});

test("判定のステップより後は、すべて、許可されたときだけ動く", () => {
  const after = steps.slice(steps.indexOf(checkStep) + 1);
  assert.ok(after.length >= 1);
  for (const step of after) assert.ok(String(step.if).includes("steps.check.outputs.authorized == 'true'"), step.name);
});

const FAKE_GH = `#!/usr/bin/env bash
if [ "$FAKE_LOOKUP" = "fail" ]; then exit 1; fi
echo "$FAKE_PERMISSION"
`;

function runCheck(env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "resume-check-"));
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, "gh"), FAKE_GH, { mode: 0o755 });
  const out = path.join(dir, "output");
  fs.writeFileSync(out, "");
  const result = spawnSync("bash", ["-c", checkStep.run], {
    env: { PATH: `${bin}:${process.env.PATH}`, GITHUB_OUTPUT: out, REPO: "o/r", RESUME_LIB: LIB, LABELS: '["needs-human"]', USER_TYPE: "User", ...env },
    encoding: "utf8",
  });
  const value = fs.readFileSync(out, "utf8").match(/authorized=(\w+)/)?.[1];
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: result.status, authorized: value, stdout: result.stdout };
}

test("管理者は、他人のイシューでも再開できる", () => {
  const r = runCheck({ AUTHOR: "owner", ISSUE_AUTHOR: "claude[bot]", FAKE_PERMISSION: "admin" });
  assert.deepEqual([r.status, r.authorized], [0, "true"]);
});

test("書き込み権限だけの人は、他人のイシューを再開できないが、自分のイシューは再開できる", () => {
  assert.equal(runCheck({ AUTHOR: "dev", ISSUE_AUTHOR: "owner", FAKE_PERMISSION: "write" }).authorized, "false");
  assert.equal(runCheck({ AUTHOR: "dev", ISSUE_AUTHOR: "dev", FAKE_PERMISSION: "write" }).authorized, "true");
});

test("権限の照会に失敗したら、権限なしとして扱う（起票者だけが再開できる）", () => {
  assert.equal(runCheck({ AUTHOR: "owner", ISSUE_AUTHOR: "claude[bot]", FAKE_LOOKUP: "fail" }).authorized, "false");
  assert.equal(runCheck({ AUTHOR: "owner", ISSUE_AUTHOR: "owner", FAKE_LOOKUP: "fail" }).authorized, "true");
});

test("Bot と、needs-human の無いイシューは、管理者でも再開できない", () => {
  assert.equal(runCheck({ AUTHOR: "bot", ISSUE_AUTHOR: "bot", USER_TYPE: "Bot", FAKE_PERMISSION: "admin" }).authorized, "false");
  assert.equal(runCheck({ AUTHOR: "owner", ISSUE_AUTHOR: "owner", LABELS: "[]", FAKE_PERMISSION: "admin" }).authorized, "false");
});

test("コメントの本文など、外から来る値を、シェルの式へ埋め込まない", () => {
  assert.equal(/\$\{\{/.test(checkStep.run), false);
});
