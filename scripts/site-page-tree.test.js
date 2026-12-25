"use strict";

// 全ページツリーが生成時の実構成から作られ、トップから辿れることを
// 固定する（issue #2311）。site-docs-web.test.jsの行数上限を避けるため分離

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildPageTree,
  collectDocs,
  countPageTree,
  loadGroups,
  renderIndexHtml,
  renderPageTreeHtml,
} = require("../site/scripts/generate.js");

const collected = collectDocs();

test("全ページツリーが実構成から作られ、トップから辿れる", () => {
  const groups = loadGroups();
  const tree = buildPageTree(groups, collected);
  const html = renderPageTreeHtml(groups, collected);
  assert.ok(html.includes(`全${countPageTree(tree)}ページ`));
  assert.ok(html.includes('aria-label="パンくずリスト"'));
  // アプリ一覧の分類とショートカット
  for (const group of groups) {
    assert.ok(html.includes(`href="../#c=${group.id}"`), group.id);
    for (const app of group.apps) {
      assert.ok(html.includes(`href="../go/${app.id}/"`), app.id);
    }
  }
  // AIガイド本文とフェーズ0〜6
  assert.ok(html.includes('href="../ai/guide/"'));
  for (let phase = 0; phase <= 6; phase += 1) {
    assert.ok(html.includes(`href="../ai/phase${phase}/"`), `phase${phase}`);
  }
  // ドキュメントの分類・小分類・文書・見出し階層ページ
  for (const category of collected.categories) {
    assert.ok(html.includes(`href="../docs/category/${category.slug}/"`), category.slug);
    for (const sub of category.subgroups) {
      assert.ok(
        html.includes(`href="../docs/category/${category.slug}/${sub.slug}/"`),
        sub.slug
      );
    }
  }
  for (const doc of collected.docs) {
    assert.ok(html.includes(`href="../docs/${doc.slug}/"`), doc.slug);
    if (doc.tree) {
      for (const node of doc.pages.slice(1)) {
        assert.ok(html.includes(`href="../docs/${doc.slug}/${node.path}"`), node.path);
      }
    } else {
      // 1ページに収まる文書は平坦で、分割ページは無い
      assert.equal(doc.parts.length, 1, doc.slug);
    }
  }
  // サンプルコードとツリー自体も入る
  assert.ok(html.includes("サンプルコード"));
  assert.ok(html.includes('href="./"'));
  assert.ok(html.includes("tree/"));
  // トップ（アプリ一覧）の上部にリンクがある
  const hub = renderIndexHtml(groups);
  assert.ok(hub.includes('href="tree/"'));
  assert.ok(hub.indexOf('href="tree/"') < hub.indexOf('id="apps"'), "トップにある");
  assert.ok(hub.includes("ページツリー"));
});
