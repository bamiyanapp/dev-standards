"use strict";

// site/scripts/generate.js（issue #636）の生成物のうち、README同期
// （check-apps-sync.test.js）で見ていないハブページ・リダイレクトページと、
// READMEマーカー置換の失敗時を固定する。apps.jsonの値は自リポジトリ管理だが、
// 名前やURLに記号が入ってもHTML・scriptの構造が壊れないことを保証する。

const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const {
  groupApps,
  renderIndexHtml,
  renderRedirectHtml,
  renderReadmeAppsSection,
  replaceReadmeSection,
  shortenUrl,
  parseHash,
  formatHash,
  paginate,
  PAGE_SIZE,
  MAX_TECH_TAGS,
  AVATAR_FILE,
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
  { id: "play", name: "遊び・ゲーム" },
  { id: "life", name: "暮らし & 実用" },
];
const techs = [
  { id: "react", name: "React", group: "フロントエンド" },
  { id: "lambda", name: "AWS Lambda", group: "インフラ" },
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

test("ハブページは用途の順にカードを並べ、アプリの無い用途のタブは出さない", () => {
  const play = { ...app, id: "play-app", name: "play-app", category: "play" };
  const both = renderIndexHtml(groupApps({ categories, apps: [app, play] }));
  assert.ok(both.indexOf("go/play-app/") < both.indexOf("go/example/"));
  assert.ok(both.includes('data-category="play"') && both.includes('data-category="life"'));
  assert.ok(both.includes("遊び・ゲーム"));
  assert.ok(!renderIndexHtml(groups).includes("遊び・ゲーム"));
  // 絞り込みのタブには、アプリのある用途だけを、件数つきで渡す
  const tabs = JSON.parse(both.match(/data-categories="([^"]*)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(tabs.map((tab) => [tab.id, tab.count]), [["play", 1], ["life", 1]]);
});

test("タイトルは「bamiyanapp Works」で、ヒーロー部と「開く」「ソース」のリンクがある", () => {
  const html = renderIndexHtml(groups);
  assert.ok(html.includes("<title>bamiyanapp Works｜作ったアプリの一覧</title>"));
  assert.ok(html.includes("<h1>bamiyanapp Works</h1>"));
  assert.ok(html.includes("暮らし・学び・遊びのための、小さなアプリを作っています。"));
  assert.ok(html.includes('class="btn btn-primary" href="https://example.com/app/?a=1&amp;b=2">開く</a>'));
  assert.ok(html.includes('href="https://github.com/example/example">ソース</a>'));
});

test("ヘッダーにアバターを載せ、ファビコンとホーム画面アイコンにも同じ画像を使う", () => {
  const html = renderIndexHtml(groups);
  assert.equal(AVATAR_FILE, "avatar.png");
  assert.ok(html.includes('<link rel="icon" type="image/png" href="avatar.png">'));
  assert.ok(html.includes('<link rel="apple-touch-icon" href="avatar.png">'));
  assert.match(html, /<header class="hero">\s*<div class="hero-head">\s*<img class="avatar" src="avatar.png" alt="[^"]+" width="72" height="72">/);
  // 画像の実体はsite/に置く（icons/は、取得のたびに未使用ファイルが消える）
  const file = path.join(__dirname, "..", "site", AVATAR_FILE);
  assert.ok(fs.existsSync(file));
  assert.equal(fs.readFileSync(file).subarray(1, 4).toString(), "PNG");
});

test("ページングは、全件をHTMLに書き、1ページの件数と、JSが無いときの操作部の非表示を保つ", () => {
  const many = Array.from({ length: 14 }, (_, index) => ({ ...app, id: `a${index}`, name: `a${index}` }));
  const html = renderIndexHtml(groupApps({ categories, apps: many }));
  assert.equal(PAGE_SIZE, 9);
  assert.equal(html.split('<li class="app-card"').length - 1, 14);
  assert.ok(html.includes('id="apps" class="apps" data-page-size="9"'));
  assert.match(html, /<nav id="controls"[^>]* hidden>/);
  assert.match(html, /<nav id="pager"[^>]* hidden><\/nav>/);
  // 表示の切り替えは、JSが付ける。HTMLの時点で、隠れているカードは無い
  assert.ok(!/<li class="app-card"[^>]*hidden/.test(html));
  // 外部のスクリプト・CSS・フォントを読み込まない
  assert.ok(!/<script[^>]* src=/.test(html) && !/<link[^>]*stylesheet/.test(html) && !html.includes("@import"));
});

test("埋め込むscriptは、構文が正しく、script要素を閉じる文字列を含まない", () => {
  const html = renderIndexHtml(groups);
  const body = html.match(/<script>\n([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(body));
  assert.ok(!body.includes("</"));
  assert.ok(body.includes("function parseHash") && body.includes("function paginate"));
});

test("ハッシュは、用途とページを残し、分からない値は「すべて」の1ページ目に戻す", () => {
  const ids = ["play", "life"];
  assert.deepEqual(parseHash("#play-2", ids), { category: "play", page: 2 });
  assert.deepEqual(parseHash("#life", ids), { category: "life", page: 1 });
  assert.deepEqual(parseHash("#all-3", ids), { category: "all", page: 3 });
  assert.deepEqual(parseHash("", ids), { category: "all", page: 1 });
  assert.deepEqual(parseHash("#typo-4", ids), { category: "all", page: 1 });
  assert.deepEqual(parseHash("#play-0", ids), { category: "play", page: 1 });
  assert.equal(formatHash("play", 1), "#play");
  assert.equal(formatHash("play", 2), "#play-2");
  assert.deepEqual(parseHash(formatHash("life", 3), ids), { category: "life", page: 3 });
});

test("paginateは、9件ごとに区切り、範囲外のページを端に寄せる", () => {
  assert.deepEqual(paginate(14, 1, 9), { page: 1, pageCount: 2, start: 0, end: 9 });
  assert.deepEqual(paginate(14, 2, 9), { page: 2, pageCount: 2, start: 9, end: 14 });
  assert.deepEqual(paginate(14, 9, 9), { page: 2, pageCount: 2, start: 9, end: 14 });
  assert.deepEqual(paginate(0, 1, 9), { page: 1, pageCount: 1, start: 0, end: 0 });
  assert.deepEqual(paginate(9, 1, 9), { page: 1, pageCount: 1, start: 0, end: 9 });
});

test("技術のタグは語彙の表記で出し、最大6つで、あふれた分は「+N」にする", () => {
  const names = Array.from({ length: 9 }, (_, index) => ({ id: `t${index}`, name: `技術${index}` }));
  const withTech = { ...app, tech: names.map((tech) => tech.id) };
  const html = renderIndexHtml(groupApps({ categories, techs: names, apps: [withTech] }));
  assert.equal(MAX_TECH_TAGS, 6);
  assert.equal(html.split('class="tech-tag"').length - 1, 6);
  assert.ok(html.includes("技術0") && html.includes("技術5") && !html.includes(">技術6<"));
  assert.ok(html.includes('class="tech-tag tech-more" title="技術6、技術7、技術8">+3</li>'));
  const few = renderIndexHtml(groupApps({ categories, techs, apps: [{ ...app, tech: ["react", "lambda"] }] }));
  assert.ok(few.includes(">React</li>") && few.includes(">AWS Lambda</li>") && !few.includes("tech-more"));
  // techが無いアプリは、タグの欄を出さない
  assert.ok(!renderIndexHtml(groups).includes('class="tech-tags"'));
});

test("techが語彙に無いidなら、生成時に例外にする", () => {
  assert.throws(
    () => groupApps({ categories, techs, apps: [{ ...app, tech: ["react", "typo"] }] }),
    /techs.*example:typo/
  );
  assert.throws(() => groupApps({ categories, apps: [{ ...app, tech: ["react"] }] }), /example:react/);
});

test("取り込んだアイコンは相対パスで出し、無いアプリは頭文字で出す", () => {
  const withIcon = renderIndexHtml(groupApps({ categories, apps: [app] }, { example: { icon: "example.png" } }));
  assert.ok(withIcon.includes('src="icons/example.png"'));
  const withoutIcon = renderIndexHtml(groupApps({ categories, apps: [{ ...app, name: "karuta" }] }));
  assert.ok(!withoutIcon.includes('<img class="app-icon"'));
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
