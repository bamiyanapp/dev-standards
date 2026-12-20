"use strict";

// site/scripts/generate.js（issue #636）の生成物のうち、README同期
// （check-apps-sync.test.js）で見ていないハブページ・リダイレクトページと、
// READMEマーカー置換の失敗時を固定する。apps.jsonの値は自リポジトリ管理だが、
// 名前やURLに記号が入ってもHTML・scriptの構造が壊れないことを保証する。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  renderIndexHtml,
  renderRedirectHtml,
  replaceReadmeSection,
  shortenUrl,
  README_START_MARKER,
  README_END_MARKER,
} = require("../site/scripts/generate.js");

const app = {
  id: "example",
  name: '例<アプリ>"x"',
  description: "説明 & 補足",
  url: "https://example.com/app/?a=1&b=2",
  repoUrl: "https://github.com/example/example",
  loginRequired: true,
};

test("ハブページは名前・説明・URLの記号をエスケープし、ログイン要否を示す", () => {
  const html = renderIndexHtml([app]);
  assert.ok(html.includes("例&lt;アプリ&gt;&quot;x&quot;"));
  assert.ok(html.includes("説明 &amp; 補足"));
  assert.ok(html.includes('href="https://example.com/app/?a=1&amp;b=2"'));
  assert.ok(html.includes("ログインが必要です"));
  assert.ok(html.includes("go/example/"));
  assert.ok(!html.includes("<アプリ>"));
});

test("リダイレクトページはmeta・リンク・scriptの3経路とも同じURLへ向ける", () => {
  const html = renderRedirectHtml(app);
  assert.ok(html.includes('content="0; url=https://example.com/app/?a=1&amp;b=2"'));
  assert.ok(html.includes('href="https://example.com/app/?a=1&amp;b=2"'));
  assert.ok(html.includes('location.replace("https://example.com/app/?a=1&b=2")'));
  assert.ok(html.includes("<title>例&lt;アプリ&gt;&quot;x&quot;へ移動します</title>"));
});

test("リダイレクトページのURLに</script>が入ってもscript要素を閉じられない", () => {
  const html = renderRedirectHtml({ ...app, url: "https://example.com/</script><script>alert(1)</script>" });
  // 生成物自身の閉じタグ1つだけが残り、埋め込んだ文字列はエスケープされる
  assert.equal(html.split("</script>").length - 1, 1);
  assert.ok(html.includes("\\u003c/script>"));
});

test("shortenUrlはルートならホストだけ、パスがあればパスまで示す", () => {
  assert.equal(shortenUrl("https://example.com/"), "example.com");
  assert.equal(shortenUrl("https://example.com/app/"), "example.com/app/");
});

test("replaceReadmeSectionはマーカー外を保ち、マーカーが無ければ例外にする", () => {
  const readme = `前文\n${README_START_MARKER}\n旧い表\n${README_END_MARKER}\n後文\n`;
  const replaced = replaceReadmeSection(readme, [app]);
  assert.ok(replaced.startsWith(`前文\n${README_START_MARKER}\n`));
  assert.ok(replaced.endsWith(`${README_END_MARKER}\n後文\n`));
  assert.ok(!replaced.includes("旧い表"));
  assert.throws(() => replaceReadmeSection("マーカーなし", [app]), /マーカーが見つかりません/);
  assert.throws(
    () => replaceReadmeSection(`${README_END_MARKER}\n${README_START_MARKER}`, [app]),
    /マーカーが見つかりません/
  );
});
