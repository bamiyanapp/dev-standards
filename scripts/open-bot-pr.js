"use strict";

// 生成した成果物に変更があれば、PRとして出す共通の処理（issue #2083・#2253）。
// GitHub Actionsから動かす。ハブページの取得（site/scripts/open-apps-pr.js）と、
// 共通部品の採用状況の週次更新（scripts/open-adoption-pr.js）が使う。
// commit-via-pr actionを使わないのは、CIを待たずに、直接pushやマージまで進むため。ここではPRを出すだけにし、
// マージは、リポジトリの通常の仕組み（CI・承認）に任せる。

const { execFileSync } = require("node:child_process");

function runCommand(command, args) {
  return execFileSync(command, args, { encoding: "utf-8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

// paths: 変更を調べて、コミットする対象（それ以外の変更は、数えない）
// branch: 固定の名前にして、前回のPRが開いたままでも、PRを増やさずに最新の結果へ置き換える
// bodyLines: PRの本文（実行のURLがあれば、runLabelをつけて末尾に足す）
// 戻り値: PRのURL。変更が無ければnull
function openBotPr({ paths, branch, title, bodyLines, runLabel = "実行", baseBranch = "main", run = runCommand, runUrl = "" }) {
  if (!run("git", ["status", "--porcelain", "--", ...paths])) return null;

  run("git", ["checkout", "-B", branch]);
  run("git", ["add", "--all", "--", ...paths]);
  run("git", [
    "-c", "user.name=github-actions[bot]",
    "-c", "user.email=github-actions[bot]@users.noreply.github.com",
    "commit", "-m", title,
  ]);
  // 認証はghに任せ、トークンをURLや引数へ書かない（失敗時のログに残さないため）
  run("git", [
    "-c", "credential.helper=",
    "-c", "credential.helper=!gh auth git-credential",
    "push", "--force", "origin", `HEAD:refs/heads/${branch}`,
  ]);

  const [openPr] = JSON.parse(
    run("gh", ["pr", "list", "--head", branch, "--base", baseBranch, "--state", "open", "--json", "url"])
  );
  if (openPr) return openPr.url;

  const body = [...bodyLines, ...(runUrl ? ["", `${runLabel}: ${runUrl}`] : [])].join("\n");
  return run("gh", ["pr", "create", "--base", baseBranch, "--head", branch, "--title", title, "--body", body]);
}

// GitHub Actionsの環境変数から、実行のURLを作る
function runUrlFromEnv(env = process.env) {
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = env;
  return GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : "";
}

module.exports = { openBotPr, runCommand, runUrlFromEnv };
