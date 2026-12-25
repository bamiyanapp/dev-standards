"use strict";

// site/scripts/generate.js のドキュメント全量Web再構成（issue #2311）を固定する。
// docs/配下のMarkdownと例示ファイルが、抜け漏れなくWebページになること、
// リンクがサイト内で完結しGitHubへ飛ばないことを確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  collectDocs,
  renderDocsIndexHtml,
  renderDocsCategoryHtml,
  DOCS_PAGE_SIZE,
  renderDocHtml,
  renderExampleHtml,
  renderIndexHtml,
  renderAiLandingHtml,
  groupApps,
} = require("../site/scripts/generate.js");

const repoRoot = path.resolve(__dirname, "..");

function walk(dir, base = "docs") {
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

const collected = collectDocs();

test("AI駆動開発の重複を除くドキュメント全量が対象になる", () => {
  const files = walk(path.join(repoRoot, "docs"));
  const markdown = files.filter((file) => file.endsWith(".md"));
  const examples = files.filter((file) => file.startsWith("docs/examples/"));
  // AI駆動開発ガイド側（ai/配下）と重複する8件は載せない
  const aiDocs = markdown.filter((file) => /ai-driven-app/.test(file));
  assert.equal(aiDocs.length, 8);
  assert.equal(collected.docs.length, markdown.length + examples.length - aiDocs.length);
  assert.equal(collected.examples.length, examples.length);
  const paths = new Set(collected.docs.map((doc) => doc.repoPath));
  for (const file of [...markdown, ...examples]) {
    if (aiDocs.includes(file)) assert.ok(!paths.has(file), file);
    else assert.ok(paths.has(file), file);
  }
  // README目次に無い文書（history配下）も落とさない
  assert.ok(collected.docs.some((doc) => doc.repoPath.startsWith("docs/history/")));
  // 分類はREADME目次の6分類＋その他＋例示ファイル
  assert.deepEqual(
    collected.categories.map((category) => category.name),
    ["索引・導入", "フロントエンド", "インフラ・認証", "バックエンド実装パターン", "CI/CD・運用", "個人情報・リポジトリ運用", "その他", "例示ファイル"]
  );
});

test("一覧トップは分類カードだけを出し、検索で全件を絞り込める", () => {
  const html = renderDocsIndexHtml(collected);
  // 1ページのカードは20件以下（分類カードのみ）
  assert.equal((html.match(/<li class="doc-card">\n/g) || []).length, collected.categories.length);
  assert.ok(collected.categories.length <= DOCS_PAGE_SIZE);
  assert.ok(html.includes('id="doc-search"'));
  assert.ok(html.includes('aria-label="パンくずリスト"'));
  for (const category of collected.categories) {
    assert.ok(html.includes(`href="category/${category.slug}/"`), category.slug);
    assert.ok(html.includes(category.name), category.name);
  }
  // 検索の索引データには全件が入る
  for (const doc of collected.docs) {
    assert.ok(html.includes(`"s":"${doc.slug}"`), doc.slug);
  }
  assert.ok(!/href="https?:\/\/([^/]*\.)?github\.com\//.test(html));
});

test("分類ページはカード20件以下に分割され、全件へ辿れる", () => {
  for (const category of collected.categories) {
    const pageCount = Math.ceil(category.docs.length / DOCS_PAGE_SIZE);
    const seen = [];
    for (let page = 1; page <= pageCount; page += 1) {
      const html = renderDocsCategoryHtml(category, page);
      const cards = (html.match(/<li class="doc-card">\n/g) || []).length;
      assert.ok(cards <= DOCS_PAGE_SIZE, `${category.name} ${page}`);
      assert.ok(html.includes('aria-label="パンくずリスト"'), category.name);
      assert.ok(html.includes(category.name), category.name);
      for (const doc of category.docs) {
        if (html.includes(`/${doc.slug}/"`)) seen.push(doc.slug);
      }
    }
    assert.deepEqual(seen.sort(), category.docs.map((doc) => doc.slug).sort(), category.name);
  }
});

test("AI駆動開発の文書へのリンクはai/配下へ置き換わる", () => {
  const doc = collected.docs.find((item) => item.repoPath === "docs/repository-contents.md");
  const html = renderDocHtml(doc, collected);
  assert.ok(!html.includes("docs/ai-driven-app"), "重複ページへ飛ばない");
  assert.ok(/href="\.\.\/\.\.\/ai\//.test(html), "ai/配下へ飛ぶ");
});

test("各ドキュメントページは本文を再構成し、GitHubへ飛ばない", () => {
  for (const doc of collected.docs) {
    const html = doc.category === "例示ファイル"
      ? renderExampleHtml(doc)
      : renderDocHtml(doc, collected);
    assert.ok(html.includes(doc.title), doc.repoPath);
    assert.ok(html.includes('name="viewport" content="width=device-width, initial-scale=1"'), doc.repoPath);
    assert.ok(!/href="https?:\/\/([^/]*\.)?(github\.com|githubusercontent\.com)\//.test(html), doc.repoPath);
    assert.ok(html.includes("開発共通ドキュメント一覧"), doc.repoPath);
    assert.ok(html.includes('aria-label="パンくずリスト"'), doc.repoPath);
  }
});

test("文書内のリンクはサイト内ページへ置き換わり、見出しへ飛べる", () => {
  const doc = collected.docs.find((item) => item.repoPath === "docs/claude-auto-pickup.md");
  const html = renderDocHtml(doc, collected);
  // 他の文書への相対リンクは、ドキュメントページへのリンクになる
  assert.ok(/href="\.\.\/\.\.\/docs\/[a-z0-9-]+\//.test(html));
  // 目次と見出しアンカー
  assert.ok(html.includes("<summary>目次</summary>"));
  assert.ok(html.includes('id="着手してよい条件"'));
  // コードはコピーボタン付きで全文をコピーできる
  assert.ok(html.includes('data-copy="copy-'));
  assert.ok(html.includes("navigator.clipboard.writeText"));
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
