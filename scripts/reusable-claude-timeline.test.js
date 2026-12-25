"use strict";

// 着手のコメントに日時と目印が付き、見届けのworkflowが、それに書き足せることを確かめる（dev-standards#2185）。
// 着手の判定は、reusable-claude-pickup.ymlのrunを取り出し、ghを偽物に差し替えて、そのまま動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");
const { formatJst, updateTimeline } = require("./claude-timeline.js");

const load = (name) => yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", name), "utf8"));
const { gate } = load("reusable-claude-pickup.yml").jobs;
const { timeline } = load("reusable-claude-pr-watch.yml").jobs;

const FAKE_GH = `#!/usr/bin/env bash
case "$*" in
  *collaborators*) echo admin ;;
  *issues/12/comments*) printf '%s' "\${6#body=}" > "$FAKE_COMMENT" ;;
  *labels=auto-running*) echo 0 ;;
  *issues/events*) echo '[]' ;;
  "api repos/o/r/issues/12") echo '{"state":"open","user":{"login":"owner"},"labels":[{"name":"ready-for-auto"}],"body":""}' ;;
esac
`;

function startComment() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pickup-timeline-"));
  try {
    const at = (name) => path.join(dir, name);
    fs.writeFileSync(at("gh"), FAKE_GH, { mode: 0o755 });
    for (const name of ["summary", "output"]) fs.writeFileSync(at(name), "");
    const { status, stderr } = spawnSync("bash", ["-c", gate.steps.find((step) => step.id === "decide").run], {
      encoding: "utf8",
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        GITHUB_STEP_SUMMARY: at("summary"),
        GITHUB_OUTPUT: at("output"),
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_RUN_ID: "1",
        REPO: "o/r",
        NUMBER: "12",
        SENDER: "owner",
        SENDER_TYPE: "User",
        LABEL: "ready-for-auto",
        DAILY_LIMIT: "100",
        HAS_API_KEY: "true",
        HAS_OAUTH_TOKEN: "false",
        FAKE_COMMENT: at("comment"),
      },
    });
    assert.equal(status, 0, stderr);
    assert.match(fs.readFileSync(at("output"), "utf8"), /go=true/);
    return fs.readFileSync(at("comment"), "utf8");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("着手のコメントに、日本時間の着手の日時が付く。そのコメントへ、PR作成の日時を書き足せる", () => {
  const before = Date.now();
  const body = startComment();
  const minutes = [before, Date.now()].map((time) => formatJst(new Date(time).toISOString()));
  assert.match(body, /^自動で着手しました/);
  assert.ok(minutes.includes(/\n- 着手: (.+)$/.exec(body)[1]), body);

  const startedAt = new Date(before).toISOString();
  const createdAt = new Date(before + 600_000).toISOString();
  let updated = "";
  const gh = (args) => {
    if (args.includes("PATCH")) updated = args.at(-1).replace(/^body=/, "");
    else if (args[1].includes("/pulls?")) return JSON.stringify([{ number: 34, created_at: createdAt }]);
    else if (args[1].includes("/comments?")) return JSON.stringify([[{ id: 1, user: { login: "github-actions[bot]" }, created_at: startedAt, body }]]);
    return "[[]]";
  };
  updateTimeline({ REPO: "o/r", HEAD_BRANCH: "claude/issue-12-20261224-1656", BRANCH_PREFIX: "claude/issue-" }, gh);
  // 見出しと着手の行の書式は、着手側と同じである。行を1つ足すだけになる
  const startedLine = `着手: ${formatJst(startedAt)}`;
  assert.equal(updated, `${body.replace(/着手: .+$/, startedLine)}\n- PR作成: ${formatJst(createdAt)}（#34）`);
});

test("日時の記録は、自動着手のブランチだけで動き、失敗しても、見届けを失敗にしない", () => {
  assert.match(timeline.if, /startsWith\(github\.event\.workflow_run\.head_branch, inputs\.branch_prefix\)/);
  assert.match(timeline.if, /head_repository\.full_name == github\.repository/);
  assert.equal(timeline["continue-on-error"], true);
});
