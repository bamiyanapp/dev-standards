"use strict";

// site/scripts/open-apps-pr.js（issue #2083）を、手元のgitリポジトリと偽のghで固定する。
// 変更が無いときはPRを作らないこと、開いているPRを重複させないことを確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { BRANCH, openAppsPr } = require("../site/scripts/open-apps-pr.js");

// 手元のgitの設定（safe.bareRepository）に左右されないよう、bareリポジトリは--git-dirで指す
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf-8", stdio: "pipe" }).trim();

function write(root, file, content) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), content);
}

// originを手元のbareリポジトリにして、pushの結果まで確かめる
function setup(t, { openPrs = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "open-apps-pr-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const origin = path.join(dir, "origin.git");
  const work = path.join(dir, "work");
  git(dir, "init", "--quiet", "--bare", origin);
  git(dir, "init", "--quiet", "--initial-branch=main", work);
  git(work, "remote", "add", "origin", origin);
  git(work, "config", "user.name", "test");
  git(work, "config", "user.email", "test@example.com");
  write(work, "README.md", "old\n");
  write(work, "site/fetched.json", "{}\n");
  write(work, "site/icons/a.png", "a");
  git(work, "add", ".");
  git(work, "commit", "--quiet", "-m", "init");
  git(work, "push", "--quiet", "origin", "main");

  const ghCalls = [];
  const run = (command, args) => {
    if (command === "git") return git(work, ...args);
    ghCalls.push(args);
    return args[1] === "list" ? JSON.stringify(openPrs) : "https://github.com/o/r/pull/9";
  };
  return { origin, work, ghCalls, run };
}

test("変更が無いときは、pushもPRの作成もしない", (t) => {
  const { origin, work, ghCalls, run } = setup(t);
  // 対象外のファイルの変更は、数えない
  write(work, "other.txt", "x");
  assert.equal(openAppsPr({ run }), null);
  assert.deepEqual(ghCalls, []);
  assert.equal(git(work, "--git-dir", origin, "branch", "--list", BRANCH), "");
});

test("変更があれば、対象のファイルだけをpushし、PRを作る", (t) => {
  const { origin, work, ghCalls, run } = setup(t);
  write(work, "site/fetched.json", '{"apps":{}}\n');
  write(work, "site/icons/b.png", "b");
  fs.rmSync(path.join(work, "site/icons/a.png"));
  write(work, "other.txt", "x");
  assert.equal(openAppsPr({ run, runUrl: "https://example.com/run" }), "https://github.com/o/r/pull/9");
  assert.deepEqual(git(work, "--git-dir", origin, "diff", "--name-only", "--no-renames", "main", BRANCH).split("\n"), [
    "site/fetched.json",
    "site/icons/a.png",
    "site/icons/b.png",
  ]);
  const create = ghCalls.find((args) => args[1] === "create");
  assert.equal(create[create.indexOf("--base") + 1], "main");
  assert.equal(create[create.indexOf("--head") + 1], BRANCH);
  assert.match(create[create.indexOf("--body") + 1], /https:\/\/example\.com\/run/);
});

test("開いているPRがあれば、同じブランチを最新の結果で置き換え、新しいPRを作らない", (t) => {
  const { origin, work, ghCalls, run } = setup(t, { openPrs: [{ url: "https://github.com/o/r/pull/5" }] });
  git(work, "push", "--quiet", "origin", `main:refs/heads/${BRANCH}`);
  write(work, "README.md", "new\n");
  assert.equal(openAppsPr({ run }), "https://github.com/o/r/pull/5");
  assert.ok(!ghCalls.some((args) => args[1] === "create"));
  assert.equal(git(work, "--git-dir", origin, "show", `${BRANCH}:README.md`), "new");
});
