#!/usr/bin/env node
"use strict";

// インセプションデッキの有無を判定する（dev-standards#2274）。
// READMEかdocs/inception-deck.mdに、10項目の見出しの語が5つ以上あれば「ある」。
//
// 使い方:
//   node scripts/check-inception-deck.js <リポジトリのパス> [...]   手元のリポジトリを判定する
//   node scripts/check-inception-deck.js --public                   公開アプリ全件の有無を一覧にする
//
// --public は、site/apps.json の repoUrl から、公開リポジトリを読み、
// raw.githubusercontent.com から文書を取得して判定する（認証は要らない）。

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

const CANDIDATES = ["docs/inception-deck.md", "docs/intro/inception-deck.md", "README.md"];

// site/apps.json の repoUrl から、GitHubのリポジトリ名（owner/name）を、重複なしで取り出す
function listPublicRepos(appsJson) {
  const seen = new Set();
  for (const app of appsJson?.apps ?? []) {
    const m = /^https:\/\/github\.com\/([^/\s]+)\/([^/\s]+?)\/?$/.exec(String(app?.repoUrl ?? ""));
    if (m) seen.add(`${m[1]}/${m[2]}`);
  }
  return [...seen];
}

// fetchText(repo, file) は、本文を返す。文書が無ければ null を返す。取得に失敗したら、例外を投げる。
// 判定の規則は、checkRepo と同じである。
async function checkRemote(repo, fetchText) {
  try {
    for (const candidate of CANDIDATES) {
      const text = await fetchText(repo, candidate);
      if (text == null) continue;
      const count = countItems(text);
      if (count >= THRESHOLD) return { repo, present: true, file: candidate, count };
      if (candidate.endsWith("inception-deck.md")) return { repo, present: false, file: candidate, count };
    }
    return { repo, present: false, file: null, count: 0 };
  } catch (error) {
    return { repo, present: false, file: null, count: 0, unknown: error.message };
  }
}

function summarize(results) {
  const unknown = results.filter((r) => r.unknown).length;
  const present = results.filter((r) => r.present).length;
  return { present, absent: results.length - present - unknown, unknown, total: results.length };
}

function formatLine(result) {
  if (result.unknown) return `${result.repo}: 不明（${result.unknown}）`;
  const filePart = result.file ? "、" + result.file : "";
  return `${result.repo}: ${result.present ? "ある" : "ない"}（${result.count}/10項目${filePart}）`;
}

// 公開リポジトリの本文を、raw.githubusercontent.com から取る。404 は「文書が無い」として null を返す
async function fetchPublicText(repo, file) {
  const res = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${file}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}（${file}）`);
  return res.text();
}

async function mainPublic() {
  const apps = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "site", "apps.json"), "utf8"));
  const repos = listPublicRepos(apps);
  const results = await Promise.all(repos.map((repo) => checkRemote(repo, fetchPublicText)));
  for (const result of results) console.log(formatLine(result));
  const s = summarize(results);
  console.log(`\nあり${s.present}・なし${s.absent}・不明${s.unknown}（対象${s.total}件）`);
}

function main(argv) {
  if (argv.includes("--public")) {
    mainPublic().catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
    return;
  }
  const dirs = argv.length > 0 ? argv : ["."];
  for (const dir of dirs) {
    console.log(formatLine({ repo: dir, ...checkRepo(dir) }));
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { ITEMS, countItems, checkRepo, listPublicRepos, checkRemote, summarize, formatLine };
