#!/usr/bin/env node
"use strict";

// インセプションデッキの有無を判定する（dev-standards#2274）。
// READMEかdocs/inception-deck.mdに、10項目の見出しの語が5つ以上あれば「ある」。
//
// 使い方: node scripts/check-inception-deck.js <リポジトリのパス> [...]

const fs = require("node:fs");
const path = require("node:path");

const ITEMS = [
  "なぜここにいる",
  "エレベーターピッチ",
  "パッケージデザイン",
  "やらないこと",
  "ご近所",
  "解決案",
  "夜も眠れなくなる",
  "期間を見極める",
  "トレードオフ",
  "何がどれだけ必要",
];
const THRESHOLD = 5;

// textに含まれる項目の数を数える
function countItems(text) {
  return ITEMS.filter((item) => text.includes(item)).length;
}

function checkRepo(repoDir) {
  for (const candidate of ["docs/inception-deck.md", "docs/intro/inception-deck.md", "README.md"]) {
    const file = path.join(repoDir, candidate);
    if (!fs.existsSync(file)) continue;
    const count = countItems(fs.readFileSync(file, "utf8"));
    if (count >= THRESHOLD) return { present: true, file: candidate, count };
    if (candidate.endsWith("inception-deck.md")) return { present: false, file: candidate, count };
  }
  return { present: false, file: null, count: 0 };
}

function main(argv) {
  const dirs = argv.length > 0 ? argv : ["."];
  for (const dir of dirs) {
    const result = checkRepo(dir);
    const filePart = result.file ? "、" + result.file : "";
    console.log(`${dir}: ${result.present ? "ある" : "ない"}（${result.count}/10項目${filePart}）`);
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { ITEMS, countItems, checkRepo };
