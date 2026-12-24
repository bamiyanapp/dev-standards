#!/usr/bin/env node
"use strict";

// `npm run fetch:apps`・`npm run generate:apps`の結果に変更があれば、PRとして出す（issue #2083）。
// GitHub Actionsから動かす。
// commit-via-pr actionを使わないのは、CIを待たずに、直接pushやマージまで進むため。ここではPRを出すだけにし、
// マージは、リポジトリの通常の仕組み（CI・承認）に任せる。

const { execFileSync } = require("child_process");

const PATHS = ["site/fetched.json", "site/icons", "README.md"];
const BASE_BRANCH = "main";
// 固定の名前にして、前回のPRが開いたままでも、PRを増やさずに最新の結果へ置き換える
const BRANCH = "chore/fetch-apps";
const TITLE = "chore(site): アプリの概要・アイコンの取得結果を更新する";

function runCommand(command, args) {
  return execFileSync(command, args, { encoding: "utf-8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

// 戻り値: PRのURL。変更が無ければnull
function openAppsPr({ run = runCommand, runUrl = "" } = {}) {
  if (!run("git", ["status", "--porcelain", "--", ...PATHS])) return null;

  run("git", ["checkout", "-B", BRANCH]);
  run("git", ["add", "--all", "--", ...PATHS]);
  run("git", [
    "-c", "user.name=github-actions[bot]",
    "-c", "user.email=github-actions[bot]@users.noreply.github.com",
    "commit", "-m", TITLE,
  ]);
  // 認証はghに任せ、トークンをURLや引数へ書かない（失敗時のログに残さないため）
  run("git", [
    "-c", "credential.helper=",
    "-c", "credential.helper=!gh auth git-credential",
    "push", "--force", "origin", `HEAD:refs/heads/${BRANCH}`,
  ]);

  const [openPr] = JSON.parse(
    run("gh", ["pr", "list", "--head", BRANCH, "--base", BASE_BRANCH, "--state", "open", "--json", "url"])
  );
  if (openPr) return openPr.url;

  const body = [
    "ハブページに載せるアプリの概要・アイコンを、各アプリから取得し直した結果です。",
    "",
    "- CIが通ると、承認を待たずにマージされることがあります。取り込みたくないときは、このPRを閉じてください",
    "- このPRが開いている間に、次の取得が動くと、このPRの内容が最新の結果に置き換わります",
    ...(runUrl ? ["", `取得の実行: ${runUrl}`] : []),
  ].join("\n");
  return run("gh", ["pr", "create", "--base", BASE_BRANCH, "--head", BRANCH, "--title", TITLE, "--body", body]);
}

if (require.main === module) {
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  const runUrl = GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : "";
  const url = openAppsPr({ runUrl });
  console.log(url ? `PR: ${url}` : "変更が無いため、PRを作りませんでした");
}

module.exports = { BRANCH, openAppsPr };
