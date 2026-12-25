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

test("ドキュメント全量（Markdownと例示ファイル）が対象になる", () => {
  const files = walk(path.join(repoRoot, "docs"));
  const markdown = files.filter((file) => file.endsWith(".md"));
  const examples = files.filter((file) => file.startsWith("docs/examples/"));
  assert.equal(collected.docs.length, markdown.length + examples.length);
  assert.equal(collected.examples.length, examples.length);
  const paths = new Set(collected.docs.map((doc) => doc.repoPath));
  for (const file of [...markdown, ...examples]) {
    assert.ok(paths.has(file), file);
  }
  // README目次に無い文書（history配下）も落とさない
  assert.ok(collected.docs.some((doc) => doc.repoPath.startsWith("docs/history/")));
  // 分類はREADME目次の6分類＋その他＋例示ファイル
  assert.deepEqual(
    collected.categories.map((category) => category.name),
    ["索引・導入", "フロントエンド", "インフラ・認証", "バックエンド実装パターン", "CI/CD・運用", "個人情報・リポジトリ運用", "その他", "例示ファイル"]
  );
});

test("一覧ページは全件をカードで出し、検索で絞り込める", () => {
  const html = renderDocsIndexHtml(collected);
  assert.equal((html.match(/class="doc-card"/g) || []).length, collected.docs.length);
  assert.ok(html.includes('id="doc-search"'));
  assert.ok(html.includes("data-search="));
  for (const doc of collected.docs) {
    assert.ok(html.includes(`href="${doc.slug}/"`), doc.slug);
    assert.ok(html.includes(doc.title), doc.title);
  }
  assert.ok(!/href="https?:\/\/([^/]*\.)?github\.com\//.test(html));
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
  assert.ok(ai.indexOf('href="../docs/"') > ai.indexOf("作ったアプリの一覧へ戻る"));
  assert.ok(ai.includes("開発共通ドキュメント一覧"));
});
