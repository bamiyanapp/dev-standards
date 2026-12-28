// dev-standards自身の文書サイトの設定（site/docs-site.json）のテスト（issue #2518 段階4）。
// 参照側と同じ設定の仕組みで生成するため、分類が文書のフォルダ・索引と対応していることを守る
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(repoRoot, "site", "docs-site.json"), "utf-8"));

test("自身の設定は、dev-standards専用の収集を使い、ルートはリポジトリの直下を指す", () => {
  assert.equal(config.profile, "dev-standards");
  assert.ok(fs.existsSync(path.resolve(repoRoot, "site", config.root, "docs", "README.md")));
});

test("分類は、docs/<分類>/README.md の索引と対応している", () => {
  for (const category of config.categories) {
    assert.ok(fs.existsSync(path.join(repoRoot, "docs", category.slug, "README.md")),
      `${category.slug}の索引がない`);
  }
});

test("小分類は、docs/<分類>/<小分類>/README.md の索引と対応している（スキルの分類は索引の見出しで分けるため除く）", () => {
  for (const category of config.categories.filter((item) => item.slug !== "skills")) {
    for (const sub of category.subgroups || []) {
      assert.ok(fs.existsSync(path.join(repoRoot, "docs", category.slug, sub.slug, "README.md")),
        `${category.slug}/${sub.slug}の索引がない`);
    }
  }
});

test("分類のslugは重複しない", () => {
  const slugs = config.categories.map((item) => item.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test("generate.jsは、環境変数なしで、この設定を読む", () => {
  const generate = require("../site/scripts/generate.js");
  assert.equal(generate.docsConfig.profile, "dev-standards");
  assert.equal(generate.docsConfig.categories.length, config.categories.length);
});
