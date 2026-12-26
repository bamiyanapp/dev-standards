"use strict";

// 認証情報が無くて止まったときに、直し方が、通知とイシューの両方で分かることを確かめる（dev-standards#2183）。
// 着手の判定は、reusable-claude-pickup.ymlのrunを取り出し、ghを偽物に差し替えて、そのまま動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const { gate } = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-claude-pickup.yml"), "utf8")).jobs;

// コメントの一覧は、workflowが渡した--jqの式を、本物のjqで評価して返す
const FAKE_GH = `#!/usr/bin/env bash
case "$*" in
  *collaborators*) echo "$FAKE_PERM" ;;
  *"-X POST repos/o/r/issues/12/comments"*) [ -z "$FAKE_POST_FAILS" ] || exit 1; printf '%s' "\${6#body=}" > "$FAKE_COMMENT" ;;
  *issues/12/comments*) [ -z "$FAKE_LIST_FAILS" ] || exit 1; jq -r "\${@: -1}" <<<"$FAKE_COMMENTS" ;;
  *labels=auto-running*) echo 0 ;;
  *issues/events*) echo '[]' ;;
  "api repos/o/r/issues/12") echo "$FAKE_ISSUE" ;;
esac
`;

const issue = (labels = ["ready-for-auto"], login = "owner") =>
  JSON.stringify({ state: "open", user: { login }, labels: labels.map((name) => ({ name })), body: "" });

function judge(env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pickup-credentials-"));
  try {
    const at = (name) => path.join(dir, name);
    fs.writeFileSync(at("gh"), FAKE_GH, { mode: 0o755 });
    for (const name of ["summary", "output", "comment"]) fs.writeFileSync(at(name), "");
    const { status, stdout, stderr } = spawnSync("bash", ["-c", gate.steps.find((step) => step.id === "decide").run], {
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
        HAS_API_KEY: "false",
        HAS_OAUTH_TOKEN: "false",
        FAKE_PERM: "admin",
        FAKE_ISSUE: issue(),
        FAKE_COMMENTS: "[]",
        FAKE_LIST_FAILS: "",
        FAKE_POST_FAILS: "",
        FAKE_COMMENT: at("comment"),
        ...env,
      },
    });
    assert.equal(status, 0, stderr);
    const read = (name) => fs.readFileSync(at(name), "utf8");
    return { stdout, summary: read("summary"), output: read("output"), comment: read("comment") };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const notice = (stdout) => stdout.split("\n").find((line) => line.startsWith("::notice"));

test("認証情報が無いときは、注釈・Summary・イシューのすべてに、確認項目と文書へのリンクが出る", () => {
  const { stdout, summary, output, comment } = judge();
  assert.match(output, /go=false/);
  for (const text of [notice(stdout), summary, comment]) {
    assert.match(text, /認証情報がありません/);
    assert.match(text, /Repository secrets/);
    assert.match(text, /Dependabot・Codespaces・Environment/);
    assert.match(text, /ANTHROPIC_API_KEY.*CLAUDE_CODE_OAUTH_TOKEN.*完全に一致/);
    assert.match(text, /ラベルを付けたイシューと同じリポジトリ（o\/r）/);
    assert.match(text, /ready-for-auto を、一度外して、付け直す/);
    const [, doc] = /https:\/\/github\.com\/bamiyanapp\/dev-standards\/blob\/main\/(docs\/[\w/-]+\.md)/.exec(text);
    assert.ok(fs.existsSync(path.join(root, doc)), doc);
  }
  // 注釈は、改行をそのまま書くと、1行目で切れる
  assert.match(notice(stdout), /%0A/);
});

test("どの入力が空かを、ログに出す", () => {
  assert.match(judge().stdout, /ANTHROPIC_API_KEY=false.*CLAUDE_CODE_OAUTH_TOKEN=false/);
  assert.match(judge({ HAS_OAUTH_TOKEN: "true" }).stdout, /ANTHROPIC_API_KEY=false.*CLAUDE_CODE_OAUTH_TOKEN=true/);
});

test("すでに同じコメントがあれば、重ねて付けない。通知は出す", () => {
  const { comment: body } = judge();
  const posted = (login, text) => JSON.stringify([{ id: 1, user: { login }, body: text }]);
  const again = judge({ FAKE_COMMENTS: posted("github-actions[bot]", body) });
  assert.equal(again.comment, "");
  assert.match(again.summary, /Repository secrets/);
  // 関係の無いコメントや、他の人が引用したコメントは、数えない
  assert.notEqual(judge({ FAKE_COMMENTS: posted("github-actions[bot]", "待機します") }).comment, "");
  assert.notEqual(judge({ FAKE_COMMENTS: posted("someone", body) }).comment, "");
});

test("コメントの確認・投稿に失敗しても、判定は失敗にしない。確認できないときは、重複を避けて、付けない", () => {
  const listed = judge({ FAKE_LIST_FAILS: "1" });
  assert.equal(listed.comment, "");
  for (const { stdout, output } of [listed, judge({ FAKE_POST_FAILS: "1" })]) {
    assert.match(stdout, /::warning/);
    assert.match(output, /go=false/);
  }
});

test("認証のほかの理由でも止まるときは、その理由を出し、イシューにコメントしない", () => {
  const cases = [
    [{ SENDER_TYPE: "Bot" }, /人ではありません/],
    [{ FAKE_PERM: "write" }, /管理者（admin）ではありません/],
    [{ FAKE_ISSUE: issue(undefined, "someone") }, /イシューを投稿した人/],
    [{ FAKE_ISSUE: issue(["ready-for-auto", "needs-human"]) }, /needs-human/],
    [{ FAKE_ISSUE: issue(["ready-for-auto", "auto-running"]) }, /すでに作業中/],
  ];
  for (const [env, reason] of cases) {
    const { summary, comment } = judge(env);
    assert.match(summary, reason);
    assert.equal(comment, "");
  }
});

test("認証情報がどちらか1つでもあれば、着手する", () => {
  for (const env of [{ HAS_API_KEY: "true" }, { HAS_OAUTH_TOKEN: "true" }]) {
    const { output, comment } = judge(env);
    assert.match(output, /go=true/);
    assert.match(comment, /^自動で着手しました/);
  }
});
