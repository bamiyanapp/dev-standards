"use strict";

// CIの失敗を、着手の外の新しい作業で直すこと（dev-standards#2137）を、workflowの定義で確かめる。
// 判定と、直しの前後の動きは、pr-watch-judge.test.js と pr-watch-steps.test.js で確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const load = (name) => yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", name), "utf8"));
const watch = load("reusable-claude-pr-watch.yml");
const pickup = load("reusable-claude-pickup.yml");
const claudeOf = (job) => job.steps.find((step) => step.uses?.startsWith("anthropics/claude-code-action@")).with;
const listOf = (args, flag) => new RegExp(`--${flag} "([^"]*)"`).exec(args)[1];
const fixer = claudeOf(watch.jobs.fix);
const picker = claudeOf(pickup.jobs.claude);

test("直す回数の既定は、2回である", () => {
  assert.equal(watch.on.workflow_call.inputs.max_fix_attempts.default, "2");
});

test("直しと着手は、同じ待ち行列で1件ずつ動き、待つ分を取り消さない。1日の上限の既定も同じ", () => {
  assert.deepEqual(watch.jobs.fix.concurrency, pickup.jobs.claude.concurrency);
  assert.equal(watch.jobs.fix.concurrency["cancel-in-progress"], false);
  assert.equal(watch.jobs.fix.concurrency.queue, "max");
  assert.equal(watch.on.workflow_call.inputs.daily_limit.default, pickup.on.workflow_call.inputs.daily_limit.default);
});

test("Botが起動した扱いでも動き、編集・コミット・pushができる", () => {
  assert.match(fixer.allowed_bots, /\bclaude\b/);
  assert.match(fixer.claude_args, /--permission-mode acceptEdits/);
  const allowed = listOf(fixer.claude_args, "allowedTools").split(",");
  for (const tool of ["Bash(git add:*)", "Bash(git commit -m:*)", "Bash(git push origin HEAD)"]) assert.ok(allowed.includes(tool), tool);
  const checkout = watch.jobs.fix.steps.find((step) => step.with?.ref?.includes("head_branch"));
  assert.equal(checkout.with["persist-credentials"], false);
});

test("承認・マージ・クローズの禁止は、着手と同じである", () => {
  const denied = listOf(fixer.claude_args, "disallowedTools");
  assert.equal(denied, listOf(picker.claude_args, "disallowedTools"));
  assert.match(denied, /gh pr merge.*gh pr review.*gh pr close.*gh issue close/);
});

test("プロンプトには、失敗のログを渡し、PRの題名・本文・コメントは、渡さない", () => {
  assert.match(fixer.prompt, /steps\.prepare\.outputs\.log/);
  assert.doesNotMatch(fixer.prompt, /\.title|\.body|comments/);
  assert.doesNotMatch(fixer.claude_args, /gh pr view/);
});

test("後片付けは、直しが失敗・取り消しでも動く", () => {
  assert.match(watch.jobs.finish.if, /^always\(\) && needs\.watch\.outputs\.state == 'fix'$/);
});

test("着手の作業は、CIの完了を待たない", () => {
  assert.doesNotMatch(picker.claude_args, /gh run watch|見届ける/);
  assert.match(picker.claude_args, /CIの完了は、待たない/);
});

test("着手の後片付けは、見届けがあれば、CIの失敗を任せる。無ければ、人の判断に回す", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pickup-watch-"));
  const at = (name) => path.join(dir, name);
  const cleanup = (watchExit) => {
    fs.writeFileSync(
      at("gh"),
      `#!/usr/bin/env bash
case "$*" in
  *actions/workflows/claude-pr-watch.yml*) exit ${watchExit} ;;
  *pulls?state=all*) echo 1 ;;
  *pulls?state=open*) echo sha ;;
  *action_required*) ;;
  *actions/runs?head_sha*) echo 1 ;;
  *) echo "$*" >> "$FAKE_LOG" ;;
esac
`,
      { mode: 0o755 },
    );
    for (const name of ["summary", "log"]) fs.writeFileSync(at(name), "");
    const env = { REPO: "o/r", NUMBER: "1", RESULT: "success", OVER_TURNS: "", MAX_TURNS: "100", GITHUB_SERVER_URL: "https://github.com", GITHUB_RUN_ID: "1" };
    const { status, stderr } = spawnSync("bash", ["-c", pickup.jobs.finish.steps.find((step) => step.name.startsWith("作業中の印を外し")).run], {
      encoding: "utf8",
      env: { ...env, PATH: `${dir}:${process.env.PATH}`, WATCH_WORKFLOW: "claude-pr-watch.yml", GITHUB_STEP_SUMMARY: at("summary"), FAKE_LOG: at("log") },
    });
    assert.equal(status, 0, stderr);
    return fs.readFileSync(at("log"), "utf8");
  };
  try {
    assert.doesNotMatch(cleanup(0), /needs-human/);
    assert.match(cleanup(1), /needs-human/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
