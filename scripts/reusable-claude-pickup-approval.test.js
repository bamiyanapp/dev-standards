"use strict";

// 自動着手のPRのCIが承認待ちにならないことと、なったときにイシューで気づけることを確かめる（dev-standards#2136）。
// 後片付けは、reusable-claude-pickup.ymlのrunを取り出し、ghを偽物に差し替えて、そのまま動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const file = path.join(__dirname, "..", ".github", "workflows", "reusable-claude-pickup.yml");
const { claude, finish } = yaml.load(fs.readFileSync(file, "utf8")).jobs;

// 実行の一覧は、workflowが渡した--jqの式を、本物のjqで評価して返す
const FAKE_GH = `#!/usr/bin/env bash
case "$*" in
  *pulls?state=all*) echo "$FAKE_PRS" ;;
  *pulls?state=open*) echo "$FAKE_SHA" ;;
  *"actions/runs?head_sha=$FAKE_SHA&"*) jq -r "\${@: -1}" <<<"$FAKE_RUNS" ;;
  *) echo "$*" >> "$FAKE_LOG" ;;
esac
`;

const run = (name, conclusion) => ({ name, conclusion, html_url: `https://github.com/o/r/actions/runs/${name}` });

function cleanup(runs, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pickup-approval-"));
  try {
    const at = (name) => path.join(dir, name);
    fs.writeFileSync(at("gh"), FAKE_GH, { mode: 0o755 });
    for (const name of ["summary", "log"]) fs.writeFileSync(at(name), "");
    const { status, stderr } = spawnSync("bash", ["-c", finish.steps.find((step) => step.name.startsWith("作業中の印を外し")).run], {
      encoding: "utf8",
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        GITHUB_STEP_SUMMARY: at("summary"),
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_RUN_ID: "1",
        REPO: "o/r",
        NUMBER: "1",
        RESULT: "success",
        OVER_TURNS: "",
        MAX_TURNS: "100",
        FAKE_PRS: "1",
        FAKE_SHA: "abc",
        FAKE_RUNS: JSON.stringify({ workflow_runs: runs }),
        FAKE_LOG: at("log"),
        ...env,
      },
    });
    assert.equal(status, 0, stderr);
    return { log: fs.readFileSync(at("log"), "utf8"), summary: fs.readFileSync(at("summary"), "utf8") };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("チェックアウトは、GITHUB_TOKENを残さない（残ると、pushがgithub-actionsになり、CIが承認待ちになる）", () => {
  const checkout = claude.steps.find((step) => step.uses?.startsWith("actions/checkout@"));
  assert.equal(checkout.with["persist-credentials"], false);
});

test("承認待ちの実行があれば、イシューに、すべての実行へのリンクを書く", () => {
  const { log, summary } = cleanup([run("CI", "action_required"), run("Consumer", "action_required"), run("Other", "success")]);
  assert.match(log, /repos\/o\/r\/issues\/1\/comments/);
  assert.match(log, /承認待ち/);
  assert.match(log, /\[CI\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/CI\)/);
  assert.match(log, /\[Consumer\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/Consumer\)/);
  assert.doesNotMatch(log, /runs\/Other/);
  assert.match(summary, /承認待ち/);
});

test("承認待ちの実行が無ければ、何も書かない（実行中を含む）", () => {
  for (const runs of [[], [run("CI", "success"), run("Consumer", null)]]) {
    const { log, summary } = cleanup(runs);
    assert.doesNotMatch(log, /comments|needs-human/);
    assert.doesNotMatch(summary, /承認待ち/);
  }
});

test("承認待ちと失敗が両方あれば、両方を知らせる", () => {
  const { log } = cleanup([run("CI", "failure"), run("Consumer", "action_required")]);
  assert.match(log, /承認待ち/);
  assert.match(log, /CIが失敗したまま/);
  assert.match(log, /needs-human/);
});

test("開いているPRが無ければ、承認待ちを調べない", () => {
  const { log } = cleanup([run("CI", "action_required")], { FAKE_SHA: "" });
  assert.doesNotMatch(log, /承認待ち/);
});
