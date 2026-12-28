#!/usr/bin/env node
"use strict";

// docs配下の鮮度と重複候補をレポートする（dev-standards#2262）。
// 到達性は、preflightとCIの「静的 ドキュメント到達性」が見るため、対象外である。
// 重複の確定判定は、CIの「静的 ドキュメント重複」が行う。
// ここでは、タイトルと見出しが近い組を、整理の候補として出すだけである。「近い」は、記号と空白を除いて小文字にしたものが一致するか、一方が他方を含み含まれる側が6文字以上、のことである。分割ファイルと README は除く。
// 削除は、人の判断に残す。
//
// 使い方: node scripts/docs-report.js [--days 180]

const { execFileSync} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

// タイトルから、記号と空白を除いた比較用の文字列を作る
function normalizeTitle(title) {
return title.replace(/[\s`「」『』（）()[\]・:：/／-]/g, "").toLowerCase();
}

function titleOf(content) {
const match = /^#\s+([^\r\n]+)/m.exec(content);
return match? match[1].trim(): "";
}

// docs: [{ path, title, updatedAt}]。nowはミリ秒
function findStale(docs, now, days = 180) {
const limit = now - days * 86400000;
return docs
.filter((doc) => doc.updatedAt && doc.updatedAt < limit)
.sort((a, b) => a.updatedAt - b.updatedAt);
}

// タイトルの正規化が一致する組と、一方が他方を含む組を、重複候補にする
function findDuplicateCandidates(input) {
  // 分割ファイル（<名前>-01.md）と索引（README.md）は、同じタイトルになるため除く
  const docs = input.filter((doc) => !/-\d+\.md$/.test(doc.path) && !doc.path.endsWith("/README.md"));
  const pairs = [];
for (let i = 0; i < docs.length; i++) {
for (let j = i + 1; j < docs.length; j++) {
const a = normalizeTitle(docs[i].title);
const b = normalizeTitle(docs[j].title);
if (!a ||!b) continue;
if (a === b || (a.length >= 6 && b.includes(a)) || (b.length >= 6 && a.includes(b))) {
pairs.push([docs[i].path, docs[j].path]);
}
}
}
return pairs;
}

function collectDocs(root = ROOT) {
const docsDir = path.join(root, "docs");
const files = [];
const walk = (dir) => {
for (const entry of fs.readdirSync(dir, { withFileTypes: true})) {
if (entry.isDirectory()) {
if (entry.name!== "generated") walk(path.join(dir, entry.name));
} else if (entry.name.endsWith(".md")) {
files.push(path.join(dir, entry.name));
}
}
};
walk(docsDir);
return files.map((file) => {
const relative = path.relative(root, file);
let updatedAt;
try {
const out = execFileSync("git", ["log", "-1", "--format=%ct", "--", relative], {
cwd: root,
encoding: "utf8",
stdio: ["ignore", "pipe", "pipe"],
});
updatedAt = Number(out.trim()) * 1000 || null;
} catch {
updatedAt = null;
}
return { path: relative, title: titleOf(fs.readFileSync(file, "utf8")), updatedAt};
});
}

function main(argv) {
const daysIndex = argv.indexOf("--days");
const days = daysIndex >= 0? Number(argv[daysIndex + 1]): 180;
const docs = collectDocs();
const stale = findStale(docs, Date.now(), days);
const pairs = findDuplicateCandidates(docs);
console.log(`文書は${docs.length}本です`);
console.log(`\n${days}日以上更新が無い文書（${stale.length}本）:`);
for (const doc of stale) {
console.log(`- ${doc.path}（最終更新: ${new Date(doc.updatedAt).toISOString().slice(0, 10)}）`);
}
console.log(`\nタイトルが近い重複候補（${pairs.length}組）:`);
for (const [a, b] of pairs) console.log(`- ${a} / ${b}`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { normalizeTitle, titleOf, findStale, findDuplicateCandidates};
