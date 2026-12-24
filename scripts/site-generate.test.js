"use strict";

// site/scripts/generate.js（issue #636）の生成物のうち、README同期
// （check-apps-sync.test.js）で見ていないハブページ・リダイレクトページと、
// READMEマーカー置換の失敗時を固定する。apps.jsonの値は自リポジトリ管理だが、
// 名前やURLに記号が入ってもHTML・scriptの構造が壊れないことを保証する。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  groupApps,
  renderIndexHtml,
  renderRedirectHtml,
  renderReadmeAppsSection,
  replaceReadmeSection,
  shortenUrl,
  README_START_MARKER,
  README_END_MARKER,
} = require("../site/scripts/generate.js");

const app = {
  id: "example",
  category: "life",
  name: '例<アプリ>"x"',
  description: "説明 & 補足",
  url: "https://example.com/app/?a=1&b=2",
  repoUrl: "https://github.com/example/example",
  loginRequired: true,
};
const categories = [
  { id: "kids", name: "子供向け" },
  { id: "life", name: "暮らし & 実用" },
];
const groups = groupApps({ categories, apps: [app] });

test("ハブページは名前・説明・URLの記号をエスケープし、ログイン要否を示す", () => {
  const html = renderIndexHtml(groups);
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
  const replaced = replaceReadmeSection(readme, groups);
  assert.ok(replaced.startsWith(`前文\n${README_START_MARKER}\n`));
  assert.ok(replaced.endsWith(`${README_END_MARKER}\n後文\n`));
  assert.ok(!replaced.includes("旧い表"));
  assert.throws(() => replaceReadmeSection("マーカーなし", groups), /マーカーが見つかりません/);
  assert.throws(
    () => replaceReadmeSection(`${README_END_MARKER}\n${README_START_MARKER}`, groups),
    /マーカーが見つかりません/
  );
});

test("ハブページは用途の順に節を分け、アプリの無い用途は出さない", () => {
  const kid = { ...app, id: "kid", name: "kid", category: "kids" };
  const both = renderIndexHtml(groupApps({ categories, apps: [app, kid] }));
  assert.ok(both.indexOf("子供向け</h2>") < both.indexOf("go/kid/"));
  assert.ok(both.indexOf("go/kid/") < both.indexOf("暮らし &amp; 実用</h2>"));
  assert.ok(both.indexOf("暮らし &amp; 実用</h2>") < both.indexOf("go/example/"));
  assert.ok(!renderIndexHtml(groups).includes("子供向け"));
});

test("取り込んだアイコンは相対パスで出し、無いアプリは頭文字で出す", () => {
  const withIcon = renderIndexHtml(groupApps({ categories, apps: [app] }, { example: { icon: "example.png" } }));
  assert.ok(withIcon.includes('src="icons/example.png"'));
  const withoutIcon = renderIndexHtml(groupApps({ categories, apps: [{ ...app, name: "karuta" }] }));
  assert.ok(!withoutIcon.includes("<img"));
  assert.match(withoutIcon, /app-icon-initial"[^>]*>K</);
});

test("概要は引用を優先し、引用できないときだけ手書きの説明を使う", () => {
  const quoted = groupApps({ categories, apps: [app] }, { example: { description: "引用 | 概要" } });
  assert.ok(renderIndexHtml(quoted).includes("引用 | 概要"));
  // 引用はコード表記にし、表の列を壊す | はエスケープする
  assert.ok(renderReadmeAppsSection(quoted).includes("（`引用 \\| 概要`）"));
  const manual = groupApps({ categories, apps: [app] }, { example: { description: null } });
  assert.ok(renderReadmeAppsSection(manual).includes("（説明 & 補足）"));
});

test("apps.jsonに無い用途を指定したアプリは例外にする", () => {
  assert.throws(() => groupApps({ categories, apps: [{ ...app, category: "typo" }] }), /category.*example/);
});
