"use strict";

// リポジトリ内の全Markdownが、Web再構成・AIガイド・サンプルコードの
// いずれかへ到達できることを固定する（issue #2311）。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { collectDocs, renderDocHtml } = require("../site/scripts/generate.js");

const repoRoot = path.resolve(__dirname, "..");
const collected = collectDocs();

function walk(dir, base) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const repoPath = `${base}/${entry.name}`;
    if (entry.isDirectory()) found.push(...walk(path.join(dir, entry.name), repoPath));
    else found.push(repoPath);
  }
  return found;
}

test("リポジトリ内のMarkdownは、Web・AIガイド・サンプルコードのいずれかへ到達できる", () => {
  const skip = new Set([".git", "node_modules", "dist"]);
  const all = [];
  const walkAll = (dir, base) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const repoPath = base ? `${base}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walkAll(path.join(dir, entry.name), repoPath);
      else if (entry.name.endsWith(".md")) all.push(repoPath);
    }
  };
  walkAll(repoRoot, "");
  const paths = new Set(collected.docs.map((doc) => doc.repoPath));
  // 明示的な対象外: README.mdはハブ自体、CHANGELOG.mdは自動生成
  const excluded = new Set(["README.md", "CHANGELOG.md"]);
  // サンプルコードのラインナップに載るものは、内容ページを作らない
  const lineup = ["docs/sample-code-lineup.md",
    ...walk(path.join(repoRoot, "docs", "sample-code"), "docs/sample-code")]
    .map((file) => fs.readFileSync(path.join(repoRoot, file), "utf-8")).join("\n");
  for (const file of all) {
    if (paths.has(file) || excluded.has(file)) continue;
    if (/ai-driven-app/.test(file)) continue; // ai/配下のガイドで公開
    assert.ok(lineup.includes(`\`${file}\``), `到達できないMarkdown: ${file}`);
  }
  // 文書内リンクからも新規ページへ飛べる。階層化された文書は
  // 見出し階層の全ページを描画して確かめる（issue #2311）
  const external = collected.docs.find((doc) => doc.repoPath === "docs/external-skills.md");
  const html = (external.tree
    ? external.pages.map((node) => renderDocHtml(external, collected, node.path))
    : [renderDocHtml(external, collected)]).join("\n");
  assert.ok(html.includes("docs/third-party-notices/"), "THIRD_PARTY_NOTICESへ飛ぶ");
});
