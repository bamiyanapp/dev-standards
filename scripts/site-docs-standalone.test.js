// 参照側のリポジトリの文書だけを、サイトにする入口（site/scripts/build-docs-site.js）のテスト。
// 階層のない文書でも、サイトが生成できること。dev-standards専用の要素
// （AIガイドへのリンク・更新通知・アバター）が出ないことを確かめる（issue #2518）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const buildScript = path.resolve(__dirname, "..", "site", "scripts", "build-docs-site.js");

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "docs-site-"));
  fs.mkdirSync(path.join(root, "docs"));
  fs.writeFileSync(path.join(root, "README.md"), "# 試験用\n\n概要。\n");
  fs.writeFileSync(path.join(root, "docs", "plan.md"),
    "# 企画の概要\n\n最初の段落です。[別の文書](other.md)へ。\n\n## 見出し\n\n本文。\n");
  fs.writeFileSync(path.join(root, "docs", "other.md"),
    "# 別の文書\n\n本文。[README](../README.md)と[自分のリポジトリ](https://github.com/example/test/blob/main/docs/plan.md)。\n");
  fs.writeFileSync(path.join(root, "docs-site.json"), JSON.stringify({
    root: ".", siteTitle: "試験", docsTitle: "試験の文書", homeLabel: "アプリ",
    repoUrl: "https://github.com/example/test",
  }));
  return root;
}

// CIの「単体 (ルート)」は、site/の依存（共通フォント）を入れない。
// 入っていないときは、フォントの複製を省いて、HTMLの生成だけを確かめる
const fontsInstalled = fs.existsSync(path.resolve(__dirname, "..", "site", "node_modules",
  "@fontsource", "m-plus-rounded-1c", "400.css"));

function build(root, out) {
  const args = [buildScript, "--config", path.join(root, "docs-site.json"), "--out", out];
  if (!fontsInstalled) args.push("--skip-fonts", "true");
  return execFileSync(process.execPath, args, { encoding: "utf-8" });
}

test("階層のない文書から、サイトを生成できる", () => {
  const root = makeFixture();
  const out = path.join(root, "out");
  const log = build(root, out);
  assert.match(log, /2件の文書サイト/);
  for (const page of ["docs/index.html", "docs/plan/index.html", "docs/other/index.html", "docs/tree/index.html"]) {
    assert.ok(fs.existsSync(path.join(out, page)), `${page}がない`);
  }
  if (fontsInstalled) assert.ok(fs.existsSync(path.join(out, "fonts", "m-plus-rounded-1c.css")));
});

test("設定の名前が出て、dev-standards専用の要素は出ない", () => {
  const root = makeFixture();
  const out = path.join(root, "out");
  build(root, out);
  const top = fs.readFileSync(path.join(out, "docs", "index.html"), "utf-8");
  assert.match(top, /試験の文書/);
  assert.match(top, />アプリ</);
  assert.doesNotMatch(top, /かんたんAI駆動開発ガイド/);
  assert.doesNotMatch(top, /開発共通のドキュメント/);
  assert.doesNotMatch(top, /version\.json/);
  assert.doesNotMatch(top, /avatar\.png/);
});

test("文書内のリンクが、サイト内のページへ置き換わる", () => {
  const root = makeFixture();
  const out = path.join(root, "out");
  build(root, out);
  const plan = fs.readFileSync(path.join(out, "docs", "plan", "index.html"), "utf-8");
  assert.match(plan, /href="\.\.\/\.\.\/docs\/other\/"/);
  const other = fs.readFileSync(path.join(out, "docs", "other", "index.html"), "utf-8");
  // READMEは、サイトの1つ上のページ（ホーム）へ。設定のリポジトリのGitHubリンクは、サイト内の文書へ
  assert.match(other, /href="\.\.\/\.\.\/"/);
  assert.match(other, /href="\.\.\/\.\.\/docs\/plan\/"/);
});

test("分類ごとの文書の指定と、READMEの表の説明が、サイトに出る", () => {
  const root = makeFixture();
  fs.writeFileSync(path.join(root, "README.md"),
    "# 試験用\n\n| ドキュメント | 内容 |\n| --- | --- |\n| [企画](docs/plan.md) | 企画の概要と進め方 |\n");
  fs.writeFileSync(path.join(root, "docs-site.json"), JSON.stringify({
    root: ".", siteTitle: "試験", docsTitle: "試験の文書", homeLabel: "アプリ",
    repoUrl: "https://github.com/example/test", descriptionsFrom: "README.md",
    categories: [{ name: "企画", slug: "plan", docs: ["docs/plan.md"] }],
  }));
  const out = path.join(root, "out");
  build(root, out);
  const top = fs.readFileSync(path.join(out, "docs", "index.html"), "utf-8");
  assert.match(top, /category\/plan\//);
  assert.match(top, /category\/other\//);
  const category = fs.readFileSync(path.join(out, "docs", "category", "plan", "index.html"), "utf-8");
  assert.match(category, /企画の概要と進め方/);
  assert.match(category, /試験の文書/);
});

test("設定の文書が見つからないときは、分類を示して失敗する", () => {
  const root = makeFixture();
  fs.writeFileSync(path.join(root, "docs-site.json"), JSON.stringify({
    root: ".", categories: [{ name: "企画", slug: "plan", docs: ["docs/missing.md"] }],
  }));
  assert.throws(() => build(root, path.join(root, "out")), /docs\/missing\.md/);
});

test("fontsDirを設定すると、フォントの置き場とリンクが、その場所になる", () => {
  const root = makeFixture();
  fs.writeFileSync(path.join(root, "docs-site.json"), JSON.stringify({
    root: ".", fontsDir: "docs-assets/fonts",
  }));
  const out = path.join(root, "out");
  build(root, out);
  const plan = fs.readFileSync(path.join(out, "docs", "plan", "index.html"), "utf-8");
  assert.match(plan, /href="\.\.\/\.\.\/docs-assets\/fonts\/m-plus-rounded-1c\.css"/);
  assert.doesNotMatch(plan, /href="\.\.\/\.\.\/fonts\//);
  if (fontsInstalled) {
    assert.ok(fs.existsSync(path.join(out, "docs-assets", "fonts", "m-plus-rounded-1c.css")));
    assert.ok(!fs.existsSync(path.join(out, "fonts")));
  }
});

test("引数が足りないときは、使い方を出して失敗する", () => {
  assert.throws(() => execFileSync(process.execPath, [buildScript], { encoding: "utf-8", stdio: "pipe" }),
    /使い方/);
});
