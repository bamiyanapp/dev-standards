#!/usr/bin/env node
"use strict";

// `node scripts/shared-adoption.js --github --write`の結果に変更があれば、PRとして出す（issue #2253）。
// 週次のworkflow（.github/workflows/shared-adoption-scan.yml）から動かす。PRを出す処理は、scripts/open-bot-pr.jsと共通である。

const { openBotPr, runCommand, runUrlFromEnv } = require("./open-bot-pr.js");

const PATHS = ["docs/intro/shared-adoption-status.md"];
// 固定の名前にして、前回のPRが開いたままでも、PRを増やさずに最新の結果へ置き換える
const BRANCH = "chore/shared-adoption";
const TITLE = "docs(shared): 共通部品の採用状況を更新する";
const BODY_LINES = [
  "公開している参照側のリポジトリを走査し直した、共通部品の採用状況です（#2253）。",
  "",
  "- 文書は自動生成です。手で編集しないでください",
  "- 「理由なし」の未採用は、`scripts/shared-adoption-exceptions.json` に理由を足すと、理由つきになります",
  "- このPRが開いている間に、次の走査が動くと、このPRの内容が最新の結果に置き換わります",
];

// 戻り値: PRのURL。変更が無ければnull
function openAdoptionPr({ run = runCommand, runUrl = "" } = {}) {
  return openBotPr({ paths: PATHS, branch: BRANCH, title: TITLE, bodyLines: BODY_LINES, runLabel: "走査の実行", run, runUrl });
}

if (require.main === module) {
  const url = openAdoptionPr({ runUrl: runUrlFromEnv() });
  console.log(url ? `PR: ${url}` : "変更が無いため、PRを作りませんでした");
}

module.exports = { BRANCH, PATHS, openAdoptionPr };
