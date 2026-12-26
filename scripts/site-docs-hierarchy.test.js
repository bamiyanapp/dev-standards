"use strict";

// site/scripts/generate.js のドキュメント階層化（issue #2323）のうち、
// 分割文書・索引README・AIガイドからのアンカーリンクを固定する。
// 本体は scripts/site-docs-web.test.js にある。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  collectDocs,
  DOCS_MAX_CARDS,
  renderDocHtml,
  renderAiPhaseHtml,
  AI_PHASES,
  groupApps,
  renderIndexHtml,
  renderAiLandingHtml,
} = require("../site/scripts/generate.js");

const repoRoot = path.resolve(__dirname, "..");
const collected = collectDocs();
const cardCount = (html) => (html.match(/<li class="doc-card">\n/g) || []).length;

function walk(dir, base) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const repoPath = `${base}/${entry.name}`;
    if (entry.isDirectory()) {
      if (repoPath !== "docs/generated") found.push(...walk(path.join(dir, entry.name), repoPath));
    } else {
      found.push(repoPath);
    }
  }
  return found;
}

test("3ページ以上の文書は、元のMarkdownも索引＋分割ファイルに分かれている", () => {
  const long = collected.docs.filter((doc) => doc.parts.length >= 3);
  assert.ok(long.length > 0);
  for (const doc of long) {
    // 数値のページ送りではなく、見出し階層で辿る
    assert.ok(doc.tree, doc.repoPath);
    const html = renderDocHtml(doc, collected, doc.tree.path);
    assert.ok(!html.includes("ページ一覧"), doc.repoPath);
    // docs/配下の文書は、元のMarkdownも索引＋分割ファイルの形になっている
    if (doc.repoPath.startsWith("docs/")) {
      assert.ok(doc.repoPath.endsWith("/README.md"), doc.repoPath);
    }
  }
  // 2ページ以上の文書は見出し階層で辿り、1ページの文書は階層化しない
  const two = collected.docs.find((doc) => doc.parts.length === 2);
  assert.ok(two.tree, two.repoPath);
  const short = collected.docs.find((doc) => doc.parts.length === 1);
  assert.equal(short.tree, null, short.repoPath);
});

test("索引READMEは、グループ見出しごとに11件以下である", () => {
  const files = walk(path.join(repoRoot, "docs"), "docs")
    .filter((file) => file.endsWith("/README.md") || file === "docs/README.md");
  for (const file of files) {
    const markdown = fs.readFileSync(path.join(repoRoot, file), "utf-8");
    for (const section of markdown.split(/^## /m)) {
      const entries = section.split("\n").filter((line) => /^- \[/.test(line));
      assert.ok(entries.length <= DOCS_MAX_CARDS, `${file} (${entries.length}件)`);
    }
  }
});

test("AIガイドから分割文書の見出しへ飛ぶリンクは、階層ページを指す", () => {
  const phase6 = AI_PHASES.find((phase) => phase.slug === "phase6");
  const html = renderAiPhaseHtml(phase6);
  assert.ok(!html.includes("docs/claude-auto-pickup-setup/3/"), "数値ページへ飛ばない");
  assert.ok(!html.includes("docs/claude-auto-pickup/4/"), "数値ページへ飛ばない");
  assert.ok(/docs\/claude-auto-pickup-setup\/s\d+\//.test(html), "階層ページへ飛ぶ");
});

test("既存ページの最下部にドキュメント一覧へのボタンがある", () => {
  const groups = groupApps({
    categories: [{ id: "life", name: "暮らし" }],
    apps: [{
      id: "example",
      category: "life",
      name: "例アプリ",
      description: "説明",
      url: "https://example.com/app/",
      repoUrl: "https://github.com/example/example",
    }],
  });
  const hub = renderIndexHtml(groups);
  assert.ok(hub.indexOf('href="docs/"') > hub.indexOf('id="apps"'));
  assert.ok(hub.includes("開発共通ドキュメント一覧"));
  const ai = renderAiLandingHtml();
  assert.ok(ai.includes('aria-label="パンくずリスト"'));
  assert.ok(ai.indexOf('href="../docs/"') > ai.indexOf("作ったアプリの一覧へ戻る"));
  assert.ok(ai.includes("開発共通ドキュメント一覧"));
});

test("2ページ以上の文書はページングではなく見出し階層で辿れる", () => {
  const longDocs = collected.docs.filter((doc) => doc.parts.length >= 2);
  assert.ok(longDocs.length > 0);
  for (const doc of longDocs) {
    assert.ok(doc.tree, doc.repoPath);
    for (const node of doc.pages) {
      assert.ok(node.children.length <= DOCS_MAX_CARDS, `${doc.repoPath} ${node.path}`);
      const html = renderDocHtml(doc, collected, node.path);
      assert.ok(!/（\d+ \/ \d+）/.test(html), `${doc.repoPath} ${node.path}`);
      assert.ok(!/href="\d+\//.test(html), `${doc.repoPath} ${node.path}`);
      assert.ok(!html.includes("ページ一覧（全"), `${doc.repoPath} ${node.path}`);
      assert.ok(html.includes('aria-label="パンくずリスト"'), `${doc.repoPath} ${node.path}`);
      if (node.children.length > 0) {
        assert.equal(cardCount(html), node.children.length, `${doc.repoPath} ${node.path}`);
      }
    }
    // 全階層ページを合わせると元の見出しがすべてある。
    // 分割文書は索引だけでなく、分割ファイル全体の見出しで確かめる
    const markdown = doc.parts.map((part) => part.markdown).join("\n");
    const joined = doc.pages.map((node) => node.markdown).join("\n");
    for (const line of markdown.split("\n")) {
      const heading = line.match(/^(#{1,6}) (.+)$/);
      if (heading) assert.ok(joined.includes(heading[2]), `${doc.repoPath} ${heading[2]}`);
    }
  }
  // 1ページに収まる文書だけを平坦に表示し、数値のページ送りはどこにも無い
  for (const doc of collected.docs.filter((item) => item.parts.length < 2)) {
    assert.equal(doc.tree, null, doc.repoPath);
    const html = renderDocHtml(doc, collected);
    assert.ok(!/（\d+ \/ \d+）/.test(html), doc.repoPath);
    assert.ok(!html.includes("ページ送り"), doc.repoPath);
  }
  // 2ページになる文書も階層化されている（平坦な2ページ送りは残っていない）
  const twoPage = collected.docs.filter((doc) => doc.parts.length === 2);
  assert.ok(twoPage.length > 0);
  for (const doc of twoPage) assert.ok(doc.tree, doc.repoPath);
});
