#!/usr/bin/env node
"use strict";

// 文書の長い行を数える（dev-standards#2277）。
// 行数の上限（max-lines）だけでは、1行に詰め込んで逃げられる。
// 既存の長い行が多いため、まず警告に留める。
// 表の行と、URLを含む行は除く。
//
// 使い方: node scripts/check-long-lines.js [--max 300] [--limit 件数]

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

function findLongLines(docs, max = 300) {
  const found = [];
  for (const doc of docs) {
    doc.content.split("\n").forEach((line, index) => {
      if (line.length <= max) return;
      if (line.trimStart().startsWith("|")) return;
      if (/https?:\/\//.test(line)) return;
      found.push({ path: doc.path, line: index + 1, length: line.length });
    });
  }
  return found.sort((a, b) => b.length - a.length);
}

function collectDocs(root = ROOT) {
  const docs = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name !== "generated") walk(path.join(dir, entry.name));
      } else if (entry.name.endsWith(".md")) {
        const file = path.join(dir, entry.name);
        docs.push({ path: path.relative(root, file), content: fs.readFileSync(file, "utf8") });
      }
    }
  };
  walk(path.join(root, "docs"));
  return docs;
}

function main(argv) {
  const maxIndex = argv.indexOf("--max");
  const max = maxIndex >= 0 ? Number(argv[maxIndex + 1]) : 300;
  const found = findLongLines(collectDocs(), max);
  console.log(`${max}文字を超える行は、${found.length}行です`);
  for (const item of found.slice(0, 20)) {
    console.log(`- ${item.path}:${item.line}（${item.length}文字）`);
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { findLongLines };
