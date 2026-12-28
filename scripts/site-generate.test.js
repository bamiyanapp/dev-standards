"use strict";

// site/scripts/generate.js（issue #636）の生成物のうち、README同期
// （check-apps-sync.test.js）で見ていないハブページ・リダイレクトページと、
// READMEマーカー置換の失敗時を固定する。apps.jsonの値は自リポジトリ管理だが、
// 名前やURLに記号が入ってもHTML・scriptの構造が壊れないことを保証する。

const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const { groupApps, loadGroups, renderIndexHtml, renderRedirectHtml, renderReadmeAppsSection,
  replaceReadmeSection, shortenUrl, parseHash, formatHash, MAX_TECH_TAGS, AVATAR_FILE,
  GITHUB_PROFILE_URL, FONT_STYLESHEET, README_START_MARKER, README_END_MARKER,
  renderGuideMarkdown, tableColumnWidths,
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
const techGroups = [
  { id: "frontend", name: "フロントエンド" },
  { id: "backend", name: "バックエンド" },
  { id: "infra", name: "インフラ" },
];
const techs = [
  { id: "react", name: "React", group: "frontend" },
  { id: "lambda", name: "AWS Lambda", group: "infra" },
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

test("タイトルは「bamiyanapp Works」で、アイコン・名前がアプリへのリンクで、ソースはURL枠の右にある", () => {
  const html = renderIndexHtml(groups);
  assert.ok(html.includes("<title>bamiyanapp Works｜作ったアプリの一覧</title>"));
  assert.ok(html.includes("<h1>bamiyanapp Works</h1>"));
  assert.ok(html.includes("暮らし・学び・遊びのための、小さなアプリを作っています。"));
  // 「開く」ボタンは無く、アイコンとタイトルからアプリへ行ける
  assert.ok(!html.includes(">開く</a>"));
  assert.ok(html.includes('class="app-icon-link" href="https://example.com/app/?a=1&amp;b=2"'));
  assert.ok(html.includes('class="app-name-link" href="https://example.com/app/?a=1&amp;b=2"'));
  // ソースボタンは下部のURL表示の枠（app-meta）の中の右側にある
  assert.match(html, /class="app-meta">[\s\S]*?class="app-url"[\s\S]*?class="btn app-source-btn" href="https:\/\/github\.com\/example\/example">ソース<\/a>/);
});

test("ヘッダーにアバターを載せ、ファビコンとホーム画面アイコンにも同じ画像を使う", () => {
  const html = renderIndexHtml(groups);
  assert.equal(AVATAR_FILE, "avatar.png");
  assert.ok(html.includes('<link rel="icon" type="image/png" href="avatar.png">'));
  assert.ok(html.includes('<link rel="apple-touch-icon" href="avatar.png">'));
  // ユーザーアイコンはGitHubアカウント（芝が見えるプロフィール）へのリンク
  assert.equal(GITHUB_PROFILE_URL, "https://github.com/bamiyanapp");
  assert.match(html, /<header class="hero">\s*<div class="hero-head">\s*<a class="avatar-link" href="https:\/\/github\.com\/bamiyanapp" aria-label="[^"]+"><img class="avatar" src="avatar.png" alt="" width="72" height="72"><\/a>/);
  // 画像の実体はsite/に置く（icons/は、取得のたびに未使用ファイルが消える）
  const file = path.join(__dirname, "..", "site", AVATAR_FILE);
  assert.ok(fs.existsSync(file));
  assert.equal(fs.readFileSync(file).subarray(1, 4).toString(), "PNG");
});

test("アプリ一覧はページ送りせず、「すべて」で全件をそのままHTMLに書く", () => {
  const many = Array.from({ length: 14 }, (_, index) => ({
    ...app, id: `a${index}`, name: `a${index}`, category: index < 7 ? "play" : "life",
  }));
  const html = renderIndexHtml(groupApps({ categories, apps: many }));
  assert.equal(html.split('<li class="app-card"').length - 1, 14);
  // 「用途から探す」索引は無く、用途ごとの見出し・まとまりの下に全件がある
  assert.ok(!html.includes("category-index") && !html.includes("用途から探す"));
  assert.ok(html.includes('data-category-group="play"') && html.includes('data-category-group="life"'));
  assert.ok(html.includes("遊び・ゲーム（7件）") && html.includes("暮らし &amp; 実用（7件）"));
  // ページ送りの部品は無い
  assert.ok(!html.includes('id="pager"') && !html.includes("data-page-size") && !html.includes("ページ送り"));
  assert.match(html, /<nav id="controls"[^>]* hidden>/);
  // 表示の切り替えは、JSが付ける。HTMLの時点で、隠れているカードは無い
  assert.ok(!/<li class="app-card"[^>]*hidden/.test(html));
  // 外部のスクリプト・CSS・フォントは読み込まない。共通フォント
  // （かるたと同じM PLUS Rounded 1c）だけはセルフホストしたCSSを読む
  assert.ok(!/<script[^>]* src=/.test(html) && !html.includes("@import"));
  assert.ok(html.includes(`<link rel="stylesheet" href="${FONT_STYLESHEET}">`));
  assert.ok(!/<link[^>]*stylesheet[^>]*href="https?:/.test(html));
  assert.ok(html.includes("font-family: 'M PLUS Rounded 1c'"));
});

test("埋め込むscriptは、構文が正しく、script要素を閉じる文字列を含まない", () => {
  const html = renderIndexHtml(groups);
  const body = html.match(/<script>\n([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(body));
  assert.ok(!body.includes("</"));
  assert.ok(body.includes("function parseHash") && !body.includes("category-index"));
  assert.ok(!body.includes("function paginate") && !body.includes("pager"));
});

test("ハッシュは、用途・技術を残し、分からない値は戻す。旧形のページ指定は無視して開く", () => {
  const ids = ["play", "life"];
  const techIds = ["react", "vite"];
  const read = (hash) => parseHash(hash, ids, techIds);
  // 新形
  assert.deepEqual(read("#c=play&t=react"), { category: "play", group: "", tech: "react" });
  assert.deepEqual(read("#c=life"), { category: "life", group: "", tech: "" });
  assert.deepEqual(read("#t=vite"), { category: "all", group: "", tech: "vite" });
  assert.deepEqual(read("#c=play&t=typo"), { category: "play", group: "", tech: "" });
  assert.deepEqual(read("#c=typo&t=react"), { category: "all", group: "", tech: "" });
  // ページ送り廃止前に公開されたURLは、ページ指定を無視して絞り込みだけを生かす
  assert.deepEqual(read("#c=play&t=react&p=2"), { category: "play", group: "", tech: "react" });
  assert.deepEqual(read("#play-2"), { category: "play", group: "", tech: "" });
  assert.deepEqual(read("#play"), { category: "play", group: "", tech: "" });
  assert.deepEqual(read("#all-3"), { category: "all", group: "", tech: "" });
  assert.deepEqual(read("#typo-4"), { category: "all", group: "", tech: "" });
  assert.deepEqual(read(""), { category: "all", group: "", tech: "" });
  // 書いた形は、読み戻せる。ページ指定は書かない
  assert.equal(formatHash("all", ""), "#c=all");
  assert.equal(formatHash("play", "react"), "#c=play&t=react");
  assert.deepEqual(read(formatHash("life", "vite")), { category: "life", group: "", tech: "vite" });
});

test("用途のidは、各アプリのリンクが埋める公開の約束で、変えない", () => {
  const { categories, apps } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "site", "apps.json"), "utf-8"));
  // shock-labとtoioは学習ジャンル
  for (const id of ["shock-lab", "toio-racing-lab"]) assert.equal(apps.find((a) => a.id === id).category, "study");
  // idを変えると、各アプリが埋めた「#play」のようなリンクが、「すべて」に戻る。変えるときは、約束の破棄として扱う
  assert.deepEqual(categories.map((category) => category.id), ["play", "life", "study", "tech"]);
});

const vocabulary = [
  { id: "react", name: "React", group: "frontend" },
  { id: "vite", name: "Vite", group: "frontend" },
  { id: "py", name: "Python", group: "backend" },
];

test("アプリは、コミット数の多い順に並べる（数が無いものは後ろ・同数は名前順）。数は画面に出さない", () => {
  const apps = [
    { ...app, id: "a", name: "a-app" },
    { ...app, id: "b", name: "Zeta" },
    { ...app, id: "c", name: "Alpha", category: "play" },
    { ...app, id: "d", name: "d-app" },
    { ...app, id: "e", name: "e-app", category: "play" },
  ];
  const fetched = { a: { commits: 10 }, b: { commits: 4242 }, c: { commits: 4242 }, d: {}, e: { commits: 0 } };
  const groups = groupApps({ categories, apps }, fetched);
  // 用途の中の並び
  assert.deepEqual(groups.find((group) => group.id === "play").apps.map((item) => item.id), ["c", "e"]);
  assert.deepEqual(groups.find((group) => group.id === "life").apps.map((item) => item.id), ["b", "a", "d"]);
  // ハブは用途ごとの階層で出し、用途の中は同じ基準で並べる
  const html = renderIndexHtml(groups);
  const order = ["c", "e", "b", "a", "d"].map((id) => html.indexOf(`go/${id}/`));
  assert.deepEqual([...order].sort((x, y) => x - y), order);
  assert.ok(order.every((index) => index > 0));
  // 数は、並べる材料にだけ使う
  assert.ok(!html.includes("4242") && !renderReadmeAppsSection(groups).includes("4242"));
});

test("技術は、拾った分に手書きを足し、techExcludeを外して、語彙の並びで出す", () => {
  const withTech = { ...app, tech: ["vite"], techExclude: ["react"] };
  const groups = groupApps({ categories, techGroups, techs: vocabulary, apps: [withTech] }, { example: { techs: ["py", "react", "unknown"] } });
  // 語彙に無い拾った技術（unknown）は無視し、excludeしたreactは外す
  assert.deepEqual(groups[0].apps[0].techList.map((tech) => tech.id), ["vite", "py"]);
  assert.throws(() => groupApps({ categories, techGroups, techs: vocabulary, apps: [{ ...app, techExclude: ["typo"] }] }), /example:typo/);
  // 拾った技術が無い（fetched.jsonに未記録・非公開）アプリは、手書きだけになる
  const manualOnly = groupApps({ categories, techGroups, techs: vocabulary, apps: [{ ...app, tech: ["react"] }] }, { example: { techs: null } });
  assert.deepEqual(manualOnly[0].apps[0].techList.map((tech) => tech.id), ["react"]);
});

test("ハブページは、使われている技術だけを、絞り込みの候補と、カードの印として渡す", () => {
  const other = { ...app, id: "other", name: "other", tech: ["py"] };
  const withTech = { ...app, tech: ["vite", "react"] };
  const html = renderIndexHtml(groupApps({ categories, techGroups, techs: vocabulary, apps: [withTech, other] }));
  const facets = JSON.parse(html.match(/data-techs="([^"]*)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(facets.map((facet) => facet.id), ["react", "vite", "py"]);
  assert.ok(html.includes('data-tech="react vite"') && html.includes('data-tech="py"'));
  assert.ok(html.includes('id="tech-filter"') && html.includes('id="tech-chips"'));
  assert.ok(html.includes('data-tech-tag="react"'));
  // 使われていない技術は、候補に出さない
  const none = renderIndexHtml(groupApps({ categories, techGroups, techs: vocabulary, apps: [app] }));
  assert.equal(JSON.parse(none.match(/data-techs="([^"]*)"/)[1].replace(/&quot;/g, '"')).length, 0);
});

test("技術のタグは語彙の表記で出し、最大6つで、あふれた分は「+N」にする", () => {
  const names = Array.from({ length: 9 }, (_, index) => ({ id: `t${index}`, name: `技術${index}`, group: "frontend" }));
  const withTech = { ...app, tech: names.map((tech) => tech.id) };
  const html = renderIndexHtml(groupApps({ categories, techGroups, techs: names, apps: [withTech] }));
  assert.equal(MAX_TECH_TAGS, 6);
  assert.equal(html.split('class="tech-tag"').length - 1, 6);
  assert.ok(html.includes("技術0") && html.includes("技術5") && !html.includes(">技術6<"));
  assert.ok(html.includes('class="tech-tag tech-more" title="技術6、技術7、技術8">+3</li>'));
  const few = renderIndexHtml(groupApps({ categories, techGroups, techs, apps: [{ ...app, tech: ["react", "lambda"] }] }));
  assert.ok(few.includes(">React</li>") && few.includes(">AWS Lambda</li>") && !few.includes("tech-more"));
  // techが無いアプリは、タグの欄を出さない
  assert.ok(!renderIndexHtml(groups).includes('class="tech-tags"'));
});

test("techが語彙に無いidなら、生成時に例外にする", () => {
  assert.throws(
    () => groupApps({ categories, techGroups, techs, apps: [{ ...app, tech: ["react", "typo"] }] }),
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

// ---- 区分での絞り込み（issue #2283） ----
const groupOfTech = { react: "frontend", vite: "frontend", lambda: "infra", dynamodb: "infra" };

test("ハッシュの g は、区分のidとして読む。知らない区分は捨て、c・t の意味は変えない", () => {
  const ids = ["play", "life"];
  const techIds = ["react", "vite", "lambda", "dynamodb"];
  const read = (hash) => parseHash(hash, ids, techIds, groupOfTech);
  assert.deepEqual(read("#c=play&g=infra"), { category: "play", group: "infra", tech: "" });
  // 旧URLのページ指定は無視する
  assert.deepEqual(read("#c=all&g=frontend&p=2"), { category: "all", group: "frontend", tech: "" });
  assert.deepEqual(read("#g=infra"), { category: "all", group: "infra", tech: "" });
  // 知らない区分は、無視する（技術の扱いと同じ）
  assert.deepEqual(read("#c=play&g=typo"), { category: "play", group: "", tech: "" });
  // 技術を選んでいるときは、技術を優先する。技術が属さない区分は捨て、属す区分は生かす
  assert.deepEqual(read("#c=play&g=infra&t=react"), { category: "play", group: "", tech: "react" });
  assert.deepEqual(read("#c=play&g=infra&t=dynamodb"), { category: "play", group: "infra", tech: "dynamodb" });
  assert.deepEqual(read("#c=play&g=infra&t=typo"), { category: "play", group: "infra", tech: "" });
  // 区分の一覧が渡されないとき（古い呼び出し）は、区分を読まない
  assert.deepEqual(parseHash("#c=play&g=infra", ids, techIds), { category: "play", group: "", tech: "" });
  // g が無い既存のURLと、旧形は、変わらずに動く
  assert.deepEqual(read("#c=all"), { category: "all", group: "", tech: "" });
  assert.deepEqual(read("#c=play&t=react&p=2"), { category: "play", group: "", tech: "react" });
  assert.deepEqual(read("#play-2"), { category: "play", group: "", tech: "" });
  assert.deepEqual(read("#all-3"), { category: "all", group: "", tech: "" });
  assert.deepEqual(read(""), { category: "all", group: "", tech: "" });
});

test("ハッシュの書き込み: g は c のあとに入れ、ページ指定は書かない。書いた形は読み戻せる", () => {
  assert.equal(formatHash("play", "", "infra"), "#c=play&g=infra");
  assert.equal(formatHash("play", "dynamodb", "infra"), "#c=play&g=infra&t=dynamodb");
  // g が無いときは、用途と技術だけの形になる
  assert.equal(formatHash("all", ""), "#c=all");
  assert.equal(formatHash("play", "react"), "#c=play&t=react");
  assert.equal(formatHash("play", "react", ""), "#c=play&t=react");
  const ids = ["play", "life"];
  const techIds = Object.keys(groupOfTech);
  for (const [category, tech, group] of [["life", "", "frontend"], ["play", "dynamodb", "infra"], ["all", "react", "frontend"]]) {
    assert.deepEqual(parseHash(formatHash(category, tech, group), ids, techIds, groupOfTech), { category, group, tech });
  }
});

test("技術のgroupが、techGroupsに無いなら、生成時に例外にする", () => {
  assert.throws(
    () => groupApps({ categories, techGroups, techs: [{ id: "x", name: "X", group: "typo" }], apps: [app] }),
    /techGroups.*x:typo/
  );
  assert.throws(() => groupApps({ categories, techs: [{ id: "x", name: "X", group: "frontend" }], apps: [app] }), /x:frontend/);
  // 技術が無ければ、区分が無くてもよい
  assert.doesNotThrow(() => groupApps({ categories, apps: [app] }));
});

test("ハブページは、使われている技術のある区分だけを、定義の並びで渡す。見出しは「区分・技術」", () => {
  const withTech = { ...app, tech: ["lambda", "react"] };
  const html = renderIndexHtml(groupApps({ categories, techGroups, techs, apps: [withTech] }), techGroups);
  const facets = JSON.parse(html.match(/data-groups="([^"]*)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(facets, [{ id: "frontend", name: "フロントエンド" }, { id: "infra", name: "インフラ" }]);
  // 技術には、区分のidが付く
  const techFacets = JSON.parse(html.match(/data-techs="([^"]*)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(techFacets.map((facet) => facet.group), ["frontend", "infra"]);
  assert.ok(html.includes('<summary id="tech-summary">区分・技術で絞り込む</summary>'));
  // 「技術：指定なし」は出さず、区分を選ぶまでは詳細技術を出さない
  assert.ok(!html.includes("技術：指定なし"));
  assert.ok(html.includes('var pickedGroup = state.group || (state.tech ? groupOfTech[state.tech] : "");'));
  assert.ok(html.includes("if (pickedGroup) {"));
  // 使われていない区分（backend）は、出さない
  assert.ok(!html.includes("バックエンド"));
  // 区分の一覧を渡さないときも、生成できる（区分の名前は、idで代える）
  const bare = renderIndexHtml(groupApps({ categories, techGroups, techs, apps: [withTech] }));
  assert.deepEqual(JSON.parse(bare.match(/data-groups="([^"]*)"/)[1].replace(/&quot;/g, '"')), []);
});

test("apps.jsonの区分は、idが重ならず、すべての技術の区分が定義されている。idは公開の約束で、変えない", () => {
  const data = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "site", "apps.json"), "utf8"));
  const ids = data.techGroups.map((group) => group.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, ["frontend", "backend-ai", "test", "infra", "google", "auth", "device"]);
  for (const tech of data.techs) assert.ok(ids.includes(tech.group), `${tech.id} の区分 ${tech.group}`);
  assert.doesNotThrow(() => loadGroups());
});


// 表の列が縮んで縦に潰れないよう、列ごとに最小幅を持たせる（issue #2524）
test("表の列の最小幅は、いちばん長いセルの文字数から決め、短い列は狭いまま、長い列は上限までにする", () => {
  const widths = tableColumnWidths(
    ["番号", "内容", "リンク"],
    [["1", "短い文", "[とても長いリンクの表示の文字列がここに入る例のテキスト](a.md)"],
      ["2", "あ".repeat(60), "x"]]);
  assert.equal(widths[0], 4, "短い列は、下限のまま");
  assert.equal(widths[1], 9, "長い列は、上限まで");
  assert.equal(widths[2], 9, "リンクは、表示の文字だけで数え、長ければ上限まで");
  assert.equal(tableColumnWidths(["a"], [[""]])[0], 4, "空のセルでも、下限は守る");
  assert.ok(tableColumnWidths(["列"], [["半角のabcdef"]])[0] < tableColumnWidths(["列"], [["全角のあいうえお"]])[0] + 1);
});

test("表の見出しセルに、列の最小幅を持たせる。行の数が違っても、列の数だけ出す", () => {
  const html = renderGuideMarkdown("| 項目 | 説明 |\n| --- | --- |\n| 短い | " + "あ".repeat(30) + " |\n| 次 |\n", "doc");
  assert.match(html, /<div class="table-wrap"><table><thead><tr><th style="min-width:4em">項目<\/th><th style="min-width:9em">説明<\/th>/);
  assert.equal((html.match(/<th /g) || []).length, 2);
});
