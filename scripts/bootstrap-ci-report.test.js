"use strict";

// BOT_TOKENが使えないことの警告と、修復が必要なリンクの一覧の出力を確かめる（dev-standards#2107）。
// reusable-ci.ymlの`standards-check` jobのrunを取り出し、参照側を模したgitリポジトリで、そのまま動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const ci = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-ci.yml"), "utf8"));
const job = ci.jobs["standards-check"];
const runSteps = job.steps.filter((step) => step.run?.includes("bootstrap.js"));

const LINK = "commitlint.config.cjs";
const TOKEN_WARNING = /^::warning::BOT_TOKENが使えません。ドリフトの自動修復・自動マージ後の連鎖・拾い直しが、動きません/m;

function git(cwd, ...args) {
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, stdio: "pipe" });
}

// 参照側のリポジトリ。リンク先のcommitlint.config.cjsは、setupで足さない限り、欠けている
function withConsumer(setup, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bootstrap-ci-report-"));
  const repo = path.join(dir, "repo");
  try {
    const dev = path.join(repo, "dev-standards");
    fs.mkdirSync(path.join(dev, "scripts"), { recursive: true });
    for (const name of ["bootstrap.js", "bootstrap-ci-report.js"]) {
      fs.copyFileSync(path.join(__dirname, name), path.join(dev, "scripts", name));
    }
    fs.writeFileSync(path.join(dev, LINK), "module.exports = {};\n");
    fs.writeFileSync(path.join(dev, "sync-manifest.json"), JSON.stringify({ symlinks: [{ source: LINK, target: LINK }] }));
    setup(repo);
    git(repo, "init", "--quiet");
    git(repo, "add", "-A");
    git(repo, "commit", "--quiet", "-m", "init");
    return body(repo, path.join(dir, "summary.md"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function runStep(step, repo, summaryFile, env) {
  fs.writeFileSync(summaryFile, "");
  const { stdout, status } = spawnSync("bash", ["-e", "-c", step.run], {
    cwd: repo,
    encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: process.env.HOME, GITHUB_STEP_SUMMARY: summaryFile, GITHUB_EVENT_NAME: "pull_request", ...env },
  });
  return { stdout, status, summary: fs.readFileSync(summaryFile, "utf8") };
}

const missingLink = () => {};
const linked = (repo) => fs.symlinkSync(path.join("dev-standards", LINK), path.join(repo, LINK));
const bootstrap = (setup, env) => withConsumer(setup, (repo, summary) => runStep(runSteps[0], repo, summary, env));

test("workflowは、BOT_TOKENの有無だけをjobのenvで渡し、最初の検査のステップでbootstrap.jsを動かす", () => {
  assert.equal(job.env.HAS_BOT_TOKEN, "${{ secrets.BOT_TOKEN != '' }}");
  const firstCheck = job.steps.find((step) => step.run && step.run !== "sleep 10");
  assert.equal(firstCheck, runSteps[0]);
});

test("BOT_TOKENが空のときは、修復が無くても、警告を出す", () => {
  const { stdout, summary } = bootstrap(linked, { HAS_BOT_TOKEN: "false" });
  assert.match(stdout, TOKEN_WARNING);
  assert.doesNotMatch(stdout, /::error::/);
  assert.equal(summary, "");
});

test("呼び出し側が別のOrganizationのときは、secrets: inheritでは渡らないことを、原因の候補として警告に書く", () => {
  const { stdout } = bootstrap(linked, { HAS_BOT_TOKEN: "false", GITHUB_REPOSITORY_OWNER: "other-org" });
  const warnings = stdout.split("\n").filter((line) => line.startsWith("::warning::"));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], TOKEN_WARNING);
  assert.match(warnings[0], /原因の候補.*other-org.*secrets: inherit/);
  assert.ok(warnings[0].includes("BOT_TOKEN: ${{ secrets.BOT_TOKEN }}"));
});

test("呼び出し側が同じOrganizationのときは、secrets: inheritを、原因の候補に挙げない", () => {
  const { stdout } = bootstrap(linked, { HAS_BOT_TOKEN: "false", GITHUB_REPOSITORY_OWNER: "bamiyanapp" });
  assert.match(stdout, TOKEN_WARNING);
  assert.doesNotMatch(stdout, /inherit/);
});

test("BOT_TOKENがあるときと、CIの外（変数が無い）では、警告を出さない", () => {
  for (const env of [{ HAS_BOT_TOKEN: "true" }, {}]) {
    assert.doesNotMatch(bootstrap(linked, env).stdout, /::warning::|::error::/);
  }
});

test("BOT_TOKENが空で、リンクが足りないときは、一覧と対処を、失敗の文面とJob Summaryに出す", () => {
  const { stdout, summary } = bootstrap(missingLink, { HAS_BOT_TOKEN: "false" });
  const error = stdout.split("\n").find((line) => line.startsWith("::error::"));
  for (const text of [error, summary]) {
    assert.match(text, /commitlint\.config\.cjs.*dev-standards\/commitlint\.config\.cjs/);
    assert.match(text, /BOT_TOKENを登録/);
    assert.match(text, /node dev-standards\/scripts\/bootstrap\.js/);
  }
});

test("BOT_TOKENがあるPRでは、自動修復に任せ、失敗の文面を出さない。Job Summaryには一覧を残す", () => {
  const { stdout, summary } = bootstrap(missingLink, { HAS_BOT_TOKEN: "true" });
  assert.doesNotMatch(stdout, /::error::/);
  assert.match(summary, /commitlint\.config\.cjs/);
});

test("PR以外の実行では、BOT_TOKENがあってもpushしないため、一覧を失敗の文面に出す", () => {
  const { stdout } = bootstrap(missingLink, { HAS_BOT_TOKEN: "true", GITHUB_EVENT_NAME: "push" });
  assert.match(stdout, /::error::.*commitlint\.config\.cjs/);
  assert.doesNotMatch(stdout, /BOT_TOKENが使えないため/);
});

test("実ファイルがあって自動で直せないときは、理由つきで一覧に出す", () => {
  const { stdout, summary } = bootstrap((repo) => fs.writeFileSync(path.join(repo, LINK), "own\n"), { HAS_BOT_TOKEN: "true" });
  assert.match(stdout, /::error::.*commitlint\.config\.cjs.*上書きしません/);
  assert.match(summary, /上書きしません/);
});

test("修復したものがgitの対象外（.gitignore）なら、jobは失敗しないため、失敗の文面を出さない", () => {
  const { stdout, summary } = bootstrap((repo) => fs.writeFileSync(path.join(repo, ".gitignore"), `/${LINK}\n`), { HAS_BOT_TOKEN: "false" });
  assert.doesNotMatch(stdout, /::error::/);
  assert.equal(summary, "");
});

test("後の--checkのステップでは、同じ警告と一覧を、繰り返さない", () => {
  const { stdout, summary, status } = withConsumer(missingLink, (repo, file) => runStep(runSteps[1], repo, file, { HAS_BOT_TOKEN: "false" }));
  assert.equal(status, 1);
  assert.doesNotMatch(stdout, /::warning::|::error::/);
  assert.equal(summary, "");
});
