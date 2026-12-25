"use strict";

// ページツリーが開発共通ドキュメントのトップから辿れ、その配下だけを
// ページ名なしで全階層表現することを固定する（issue #2311）。
// site-docs-web.test.jsの行数上限を避けるため分離

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  collectDocs,
  loadGroups,
  renderDocsIndexHtml,
  renderIndexHtml,
  renderPageTreeHtml,
} = require("../site/scripts/generate.js");

const collected = collectDocs();

test("ページツリーはドキュメント配下だけをページ名なしで全階層表す", () => {
  const html = renderPageTreeHtml(collected);
  // 説明文は出さない
  assert.ok(!html.includes("配下だけの階層です"));
  assert.ok(!html.includes("最も深い階層は"));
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
  // 文書と見出し階層の記述は出さず、ページ名も出さない
  assert.ok(!html.includes("文書"));
  assert.ok(!html.includes("見出し階層"));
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
  assert.ok(!hub.includes("🔒はログインが必要なアプリです。"));
  assert.ok(!hub.includes('href="tree/"'));
  assert.ok(!hub.includes("ページツリー"));
});

test("ドキュメントトップのページツリーボタンはガイドボタンと同じ文字色", () => {
  const docsIndex = renderDocsIndexHtml(collected);
  // 説明文は出さず、ページツリーを残す。最下部はアプリ一覧ではなくガイドへ
  assert.ok(!docsIndex.includes("元の文書を生成時に読み取るため"));
  assert.ok(!docsIndex.includes("AI駆動開発の文書は"));
  assert.ok(!docsIndex.includes("作ったアプリの一覧へ戻る"));
  assert.ok(docsIndex.includes(
    '<p class="bottom-link"><a class="btn btn-primary" href="../ai/">かんたんAI駆動開発ガイド</a></p>'
  ));
  assert.ok(docsIndex.includes('<a class="btn" href="tree/">ページツリー</a>'));
  // heroの文字色（--accent-text）を継承すると、面（--surface）と
  // 同化して読めない。ライト・ダークともガイドと同じ--accentにする
  assert.ok(docsIndex.includes("--accent: #2f5aa8"));
  assert.ok(docsIndex.includes("--accent: #8fb0ee"));
  assert.ok(docsIndex.includes(".hero .btn { color: var(--accent); }"));
  assert.ok(docsIndex.includes(
    ".hero .btn-primary { background: var(--surface); "
    + "border-color: transparent; color: var(--accent); }"
  ));
});

test("ページツリーは畳まず全枝を最初から開いて1ページに書き出す", () => {
  const html = renderPageTreeHtml(collected);
  assert.ok(!html.includes("page-tree-branch"));
  assert.ok(!html.includes("<details"));
  assert.ok(!html.includes("全ての枝を最初から開いて1ページに書き出しており"));
  // 分類・小分類の階層が、開かなくても見える形で出る
  assert.ok(html.includes('<ul class="page-tree">'));
  assert.ok(html.includes('<span class="tree-label">'));
  assert.ok(!html.includes("文書"));
  assert.ok(!html.includes("見出し階層"));
});

test("ページツリーのフォント等は開発共通コードのCSSを踏襲する", () => {
  const html = renderPageTreeHtml(collected);
  // ライト・ダーク両方の本文色（--app-fg）が定義されている
  assert.ok(html.includes("--app-fg: #213547"));
  assert.ok(html.includes("--app-fg: #e4e4e4"));
  // 共通フォント（shared/ui/common-theme.css）と同じ指定
  assert.ok(html.includes("font-family: 'M PLUS Rounded 1c', sans-serif; }"));
  // ツリー本体・リンク・階層名・件数すべて本文色を明示し、枠線と同化しない
  assert.ok(html.includes(".page-tree, .page-tree ul {"));
  assert.ok(html.includes("color: var(--app-fg);"));
  assert.ok(html.includes(".page-tree a { color: var(--app-fg);"));
  assert.ok(html.includes(".page-tree .tree-label {"));
  assert.ok(html.includes("gap: 0.4rem; color: var(--app-fg); }"));
  assert.ok(html.includes(".page-tree .tree-count {"));
  assert.ok(html.includes("color: var(--app-fg); opacity: 0.8; }"));
  // 面・丸み・影も共通テーマの取り込み（--surface・16px・--shadow）に揃える
  assert.ok(html.includes("background: var(--surface);"));
  assert.ok(html.includes("border-radius: 16px; box-shadow: var(--shadow); }"));
});
