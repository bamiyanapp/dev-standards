#!/usr/bin/env node
"use strict";

// `npm run fetch:apps`・`npm run generate:apps`の結果に変更があれば、PRとして出す（issue #2083）。
// GitHub Actionsから動かす。PRを出す処理は、scripts/open-bot-pr.jsと共通である。

const { openBotPr, runCommand, runUrlFromEnv } = require("../../scripts/open-bot-pr.js");

const PATHS = ["site/fetched.json", "site/icons", "README.md"];
// 固定の名前にして、前回のPRが開いたままでも、PRを増やさずに最新の結果へ置き換える
const BRANCH = "chore/fetch-apps";
const TITLE = "chore(site): アプリの概要・アイコンの取得結果を更新する";
const BODY_LINES = [
  "ハブページに載せるアプリの概要・アイコンを、各アプリから取得し直した結果です。",
  "",
  "- CIが通ると、承認を待たずにマージされることがあります。取り込みたくないときは、このPRを閉じてください",
  "- このPRが開いている間に、次の取得が動くと、このPRの内容が最新の結果に置き換わります",
];

// 戻り値: PRのURL。変更が無ければnull
function openAppsPr({ run = runCommand, runUrl = "" } = {}) {
  return openBotPr({ paths: PATHS, branch: BRANCH, title: TITLE, bodyLines: BODY_LINES, runLabel: "取得の実行", run, runUrl });
}

if (require.main === module) {
  const url = openAppsPr({ runUrl: runUrlFromEnv() });
  console.log(url ? `PR: ${url}` : "変更が無いため、PRを作りませんでした");
}

module.exports = { BRANCH, openAppsPr };
