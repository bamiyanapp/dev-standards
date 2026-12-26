#!/usr/bin/env node
"use strict";

// 文書に、作業の過程が残っていないかを見る（dev-standards#2415）。
// 恒久の文書に書くのは、仕組みの姿である。
// 「差分はpending patchにある。適用までは〜」のような過程は、
// 適用が終わったあとも残り、嘘になる。
// ここでは、参照先の差分ファイルが実在するかを見る。
//
// 使い方: node scripts/check-doc-process.js

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

// docs: [{ path, content }]。existingPatches: 実在する差分の番号の集合
function findStalePatchRefs(docs, existingPatches) {
  const issues = [];
  for (const doc of docs) {
    for (const match of doc.content.matchAll(/pending-workflow-patches\/(\d+)\.patch/g)) {
      if (!existingPatches.has(match[1])) {
        issues.push(`${doc.path}: 差分${match[1]}.patchへの参照がありますが、ファイルがありません`);
      }
    }
  }
  return issues;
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

function main() {
  const patchDir = path.join(ROOT, ".github/pending-workflow-patches");
  const existing = new Set(
    fs.existsSync(patchDir)
      ? fs.readdirSync(patchDir).map((name) => name.replace(/\.patch$/, ""))
      : [],
  );
  const issues = findStalePatchRefs(collectDocs(), existing);
  if (issues.length > 0) {
    for (const issue of issues) console.error(issue);
    process.exit(1);
  }
  console.log("過程の記述の残りはありません");
}

if (require.main === module) main();

module.exports = { findStalePatchRefs };
