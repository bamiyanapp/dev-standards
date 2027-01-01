"use strict";

// 索引の「N件」が、リンク先の索引（README.md）の箇条書きの数と一致することを見る（dev-standards#2568）。
// 件数の定義は、リンク先の README.md にある「- [」で始まる行の数である。
// ただし、リンク先の行が全て、件数つきの索引へのリンクなら、それらの件数の合計とする（大分類）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const DOCS = path.join(__dirname, "..", "docs");
const INDEX_LINK = /^- \[[^\]]+\]\(([^)]+\/README\.md)\):\s*(\d+)件/;

function listReadmes(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listReadmes(full));
    else if (entry.name === "README.md") found.push(full);
  }
  return found;
}

function countEntries(file) {
  const bullets = fs.readFileSync(file, "utf8").split("\n").filter((line) => /^- \[/.test(line));
  const allIndexLinks = bullets.length > 0 && bullets.every((line) => INDEX_LINK.test(line));
  if (!allIndexLinks) return bullets.length;
  return bullets.reduce((sum, line) => sum + Number(INDEX_LINK.exec(line)[2]), 0);
}

test("索引に書かれた件数は、リンク先の索引の項目数と一致する", () => {
  const mismatches = [];
  let checked = 0;
  // ルートのREADME.md（docs/の大分類への入口）も、同じ形の件数を持つ
  for (const readme of [path.join(__dirname, "..", "README.md"), ...listReadmes(DOCS)]) {
    const lines = fs.readFileSync(readme, "utf8").split("\n");
    lines.forEach((line, index) => {
      const match = INDEX_LINK.exec(line);
      if (!match) return;
      const target = path.join(path.dirname(readme), match[1]);
      if (!fs.existsSync(target)) return;
      checked += 1;
      const actual = countEntries(target);
      if (actual !== Number(match[2])) {
        const where = `${path.relative(path.join(__dirname, ".."), readme)}:${index + 1}`;
        mismatches.push(`${where} は ${match[2]}件と書いているが、${match[1]} の項目は ${actual}件`);
      }
    });
  }
  assert.ok(checked > 0, "件数つきの索引の行が、1件も見つからない");
  assert.deepEqual(mismatches, []);
});
