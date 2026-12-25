"use strict";

// ページツリーが開発共通ドキュメントのトップから辿れ、その配下だけを
// ページ名なしで全階層表現することを固定する（issue #2311）。
// site-docs-web.test.jsの行数上限を避けるため分離

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildPageTree,
  collectDocs,
  loadGroups,
  pageTreeDepth,
  renderDocsIndexHtml,
  renderIndexHtml,
  renderPageTreeHtml,
} = require("../site/scripts/generate.js");

const collected = collectDocs();

test("ページツリーはドキュメント配下だけをページ名なしで全階層表す", () => {
  const tree = buildPageTree(collected);
  const html = renderPageTreeHtml(collected);
  assert.ok(html.includes(`文書全${collected.docs.length}件`));
  assert.ok(html.includes(`最も深い階層は${1 + pageTreeDepth(tree)}階層`));
  assert.ok(html.includes('aria-label="パンくずリスト"'));
  // 分類・小分類は階層名としてリンク付きで出る
  for (const category of collected.categories) {
    assert.ok(html.includes(`href="../category/${category.slug}/"`), category.slug);
    assert.ok(html.includes(category.name), category.name);
    for (const sub of category.subgroups) {
      assert.ok(
        html.includes(`href="../category/${category.slug}/${sub.slug}/"`),
        sub.slug
      );
      assert.ok(html.includes(sub.name), sub.name);
    }
  }
  // 文書・見出し階層の各階層は件数だけで表し、ページ名は出さない
  assert.ok(html.includes("文書"));
  assert.ok(html.includes("見出し階層1"));
  for (const doc of collected.docs) {
    assert.ok(!html.includes(`href="../${doc.slug}/"`), doc.slug);
    assert.ok(!html.includes(`>${doc.title}</a>`), doc.title);
    if (doc.tree) {
      for (const node of doc.pages.slice(1)) {
        assert.ok(!html.includes(`>${node.title}</a>`), node.title);
      }
    }
  }
  // ドキュメント配下以外（アプリ一覧・AIガイド・ショートカット）は出さない
  assert.ok(!html.includes("../go/"));
  assert.ok(!html.includes("../ai/"));
  assert.ok(!html.includes("#c="));
  // リンクは開発共通ドキュメントのトップに置き、アプリ一覧トップには置かない
  const docsIndex = renderDocsIndexHtml(collected);
  assert.ok(docsIndex.includes('href="tree/"'));
  assert.ok(docsIndex.includes("ページツリー"));
  const hub = renderIndexHtml(loadGroups());
  assert.ok(!hub.includes('href="tree/"'));
  assert.ok(!hub.includes("ページツリー"));
});

test("ページツリーの文字色はガイド本文と同じ色で枠線と同化しない", () => {
  const html = renderPageTreeHtml(collected);
  // ライト・ダーク両方の本文色（--app-fg）が定義されている
  assert.ok(html.includes("--app-fg: #213547"));
  assert.ok(html.includes("--app-fg: #e4e4e4"));
  // ツリー本体・リンク・畳み込み見出し・件数すべて本文色を明示する
  assert.ok(html.includes(".page-tree, .page-tree ul {"));
  assert.ok(html.includes("color: var(--app-fg); }"));
  assert.ok(html.includes(".page-tree a { color: var(--app-fg);"));
  assert.ok(html.includes(".page-tree details > summary {"));
  assert.ok(html.includes("gap: 0.4rem; color: var(--app-fg); }"));
  assert.ok(html.includes(".page-tree .tree-count {"));
  assert.ok(html.includes("color: var(--app-fg); opacity: 0.8; }"));
});
