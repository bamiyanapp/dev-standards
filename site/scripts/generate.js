#!/usr/bin/env node
"use strict";

// site/apps.json（単一ソース）から、ハブページ（dist/index.html）・アプリごとの
// リダイレクトページ（dist/go/<id>/index.html）・AI駆動開発のランディングページ
// （dist/ai/index.html、issue #2293）・ドキュメント（dist/docs/、issue #2311。
// AI駆動開発の文書はai/側と重複するため除き、分類ページへ階層化）・
// README.mdの「参照側アプリ一覧」
// セクションを生成する（bamiyanapp/dev-standards issue #636）。
//
// 概要とアイコンは、fetch-apps.jsが取り込んだ site/fetched.json・site/icons/ を使う。
// 本ファイルはネットワークを使わない（issue #2045）。
//
// README.mdとの二重管理を避けるため、レンダリング関数はCLI実行（本ファイルの
// main()）だけでなく、リポジトリルートのscripts/check-apps-sync.test.jsからも
// requireされ、「apps.jsonから今生成される内容」と「実際にコミットされている
// README.mdの内容」が一致しているかをCIで検証する。

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const siteRoot = path.resolve(__dirname, "..");

// 文書サイトの設定（issue #2518）。環境変数DOCS_SITE_CONFIGにJSONのパスを渡すと、
// 参照側のリポジトリの文書だけを、サイトにできる。渡さないときは、dev-standards自身の
// 設定（site/docs-site.json）になる。設定の項目は、docs/intro/docs-site-generator.mdを参照する
const docsConfigPath = path.resolve(process.env.DOCS_SITE_CONFIG || path.join(siteRoot, "docs-site.json"));
const docsConfig = JSON.parse(fs.readFileSync(docsConfigPath, "utf-8"));
// dev-standards自身の設定（profile: "dev-standards"）か、参照側の設定か。
// 自身のときだけ、スキル・CLAUDE.md・サンプルコードなど、dev-standards専用の収集と外枠を使う
const STANDALONE = docsConfig.profile !== "dev-standards";
const repoRoot = path.resolve(path.dirname(docsConfigPath), docsConfig.root || ".");
// 文書内のGitHubのリンクを、サイト内のページへ置き換えるときのリポジトリ
const REPO_URL = docsConfig.repoUrl || "https://github.com/bamiyanapp/dev-standards";

function repoBlobPattern() {
  const base = REPO_URL.replace(/^https?:\/\//, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `^https?://${base}/blob/[^/]+/((?:docs/|\\.claude/|\\.clinerules/)[^#]+|CLAUDE\\.md|SECURITY\\.md|THIRD_PARTY_NOTICES\\.md)(#.*)?$`);
}

const README_START_MARKER = "<!-- apps-table:start -->";
const README_END_MARKER = "<!-- apps-table:end -->";

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function loadApps(appsJsonPath = path.join(siteRoot, "apps.json")) {
  return readJson(appsJsonPath).apps;
}

// 引用した概要が無いアプリは手書きの説明、アイコンが無いアプリは頭文字で補う。
// 取得前の新しいアプリ（fetched.jsonに載っていない）も、同じ扱いにする。
// techは、techsの語彙のidで書く。語彙に無いidは、書き間違いとして例外にする（issue #2120）
function loadTechs(appsJsonPath = path.join(siteRoot, "apps.json")) {
  return readJson(appsJsonPath).techs || [];
}

// 技術の区分（画面の並びのとおり）。各技術の group は、ここの id で書く（issue #2283）
function loadTechGroups(appsJsonPath = path.join(siteRoot, "apps.json")) {
  return readJson(appsJsonPath).techGroups || [];
}

// コミット数の多い順に並べる。数が分からないアプリは後ろへ、同じ数は名前の順にする（issue #2228）。
// コミット数は、並べる材料にだけ使い、画面には出さない
function sortApps(apps) {
  return [...apps].sort(
    (left, right) => (right.commits ?? -1) - (left.commits ?? -1) || left.name.localeCompare(right.name, "ja")
  );
}

// 技術は、リポジトリから拾った分（fetched.json）に、手書きの tech を足し、techExclude を外す。
// 語彙（techs）に無いidは、手書きなら書き間違いとして例外にし、拾った分は無視する（issue #2228）
function groupApps({ categories, apps, techs = [], techGroups = [] }, fetchedApps = {}) {
  const known = new Set(categories.map((category) => category.id));
  const unknown = apps.filter((app) => !known.has(app.category));
  if (unknown.length > 0) {
    throw new Error(`apps.jsonのcategoryが不正です: ${unknown.map((app) => app.id).join(", ")}`);
  }
  const groupIds = new Set(techGroups.map((group) => group.id));
  const badGroup = techs.filter((tech) => !groupIds.has(tech.group)).map((tech) => `${tech.id}:${tech.group}`);
  if (badGroup.length > 0) {
    throw new Error(`apps.jsonのtechsのgroupが、techGroupsに定義されていません: ${badGroup.join(", ")}`);
  }
  const vocabulary = new Map(techs.map((tech, order) => [tech.id, { id: tech.id, name: tech.name, group: tech.group, order }]));
  const badTech = apps.flatMap((app) =>
    [...(app.tech || []), ...(app.techExclude || [])].filter((id) => !vocabulary.has(id)).map((id) => `${app.id}:${id}`)
  );
  if (badTech.length > 0) {
    throw new Error(`apps.jsonのtech・techExcludeが、techsの語彙にありません: ${badTech.join(", ")}`);
  }
  const merged = apps.map((app) => {
    const fetched = fetchedApps[app.id];
    const excluded = new Set(app.techExclude || []);
    const ids = new Set([...(fetched?.techs || []).filter((id) => vocabulary.has(id)), ...(app.tech || [])]);
    return {
      ...app,
      description: fetched?.description || app.description,
      isQuoted: Boolean(fetched?.description),
      icon: fetched?.icon || null,
      commits: Number.isInteger(fetched?.commits) ? fetched.commits : null,
      techList: [...ids]
        .filter((id) => !excluded.has(id))
        .map((id) => vocabulary.get(id))
        .sort((left, right) => left.order - right.order),
    };
  });
  const sorted = sortApps(merged);
  return categories
    .map((category) => ({ ...category, apps: sorted.filter((app) => app.category === category.id) }))
    .filter((category) => category.apps.length > 0);
}

// ハブのアプリ一覧を、公開用のJSONにする（issue #2234）。
// 載せるのは、id・name・category・description・url・loginRequired・tech（idの配列）と、
// 用途の一覧・技術の語彙だけである。コミット数と、非公開リポジトリから拾った情報は載せない。
// 並びは、ハブの表示と同じ（用途ごと、コミット数の多い順）である。数そのものは出さない。
function buildPublicApps(groups, techs) {
  return {
    categories: groups.map((group) => ({ id: group.id, name: group.name })),
    techs: techs.map((tech) => ({ id: tech.id, name: tech.name, group: tech.group })),
    apps: groups.flatMap((group) =>
      group.apps.map((app) => ({
        id: app.id,
        name: app.name,
        category: app.category,
        description: app.description,
        url: app.url,
        loginRequired: Boolean(app.loginRequired),
        tech: (app.techList || []).map((tech) => tech.id),
      })),
    ),
  };
}

function loadGroups(root = siteRoot) {
  return groupApps(readJson(path.join(root, "apps.json")), readJson(path.join(root, "fetched.json")).apps);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// URLのプロトコル+ホスト部分だけを短く表示するための整形（README表・ハブページ共通）
function shortenUrl(url) {
  const { host, pathname } = new URL(url);
  return pathname === "/" ? host : `${host}${pathname}`;
}

function renderIcon(app) {
  if (app.icon) {
    return `<img class="app-icon" src="icons/${escapeHtml(app.icon)}" alt="" width="56" height="56">`;
  }
  const initial = [...app.name][0].toUpperCase();
  return `<span class="app-icon app-icon-initial" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

// ハブページの名前・紹介。名前は、ここだけを直せば差し替えられる（issue #2120）
const SITE_TITLE = docsConfig.siteTitle || "bamiyanapp Works";
const SITE_SUBTITLE = "作ったアプリの一覧";
const SITE_LEAD = "暮らし・学び・遊びのための、小さなアプリを作っています。";
// アバター画像（GitHubアカウントの公開アイコンを、リポジトリに保存したもの）。ヘッダー・ファビコン・ホーム画面アイコンに使う
const AVATAR_FILE = "avatar.png";
// 共有用の画像（OGP。issue #2588）。アプリ一覧の画面を2枚、横に並べた 1200×630（1.91:1）。
// Facebook・Xは、og:imageが無いと、ページ内の最初の画像（アプリのアイコン）を選んで切り取るため、必ず指定する。
// 画像はコミットするファイルで、site/scripts/generate-og-image.js が作る（一覧が変わったら作り直す）
const OG_IMAGE_FILE = "og-image.png";
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;
// ハブページの公開URL。og:urlとog:imageは、https:// で始まる絶対URLにする（Facebookは相対URLを読めない）
const HUB_URL = "https://bamiyanapp.github.io/dev-standards/";
// 文書サイトだけを作る設定では、avatarの設定があるときだけ、アイコンを付ける
const HAS_AVATAR = Boolean(docsConfig.avatar);
// トップのユーザーアイコンのリンク先。GitHubアカウントのプロフィールで、
// contribution graph（芝）が見えるページへ飛ぶ
const GITHUB_PROFILE_URL = "https://github.com/bamiyanapp";
const MAX_TECH_TAGS = 6;
// 共通フォントはかるたと同じ丸みのある「M PLUS Rounded 1c」（400・700）。
// shared/ui/common-theme.cssはfont-familyの指定のみで読み込みは利用側の責務のため、
// 名前だけ書いても端末に無い環境では丸いフォントにならない。外部CDNは使わず、
// karutaと同じ@fontsource/m-plus-rounded-1cをsiteの依存として入れ、生成時に
// dist/fonts/へコピーしてセルフホストする（docs/frontend-ui-conventions.md）
// 文書サイトの設定にfontsDirがあれば、そこへ置く。参照側のアプリが、サイトのルートにfonts/を
// 持つときの、名前の重なりを避けるため（issue #2518）。既定は、従来どおり「fonts」
const FONTS_DIR = docsConfig.fontsDir || "fonts";
const FONT_STYLESHEET = `${FONTS_DIR}/m-plus-rounded-1c.css`;
const FONT_FAMILY = "'M PLUS Rounded 1c', system-ui, -apple-system, \"Hiragino Sans\", sans-serif";

function fontStylesheetLink(rootPrefix) {
  return `<link rel="stylesheet" href="${rootPrefix}${FONT_STYLESHEET}">`;
}

// 更新通知（issue #2410）。このサイトにはmanifestもService Workerも無く、
// ホーム画面のショートカットはiOSのWebクリップとして開かれるため、
// バックグラウンドから戻ると古いページが復元されたままになることがある。
// 他のアプリの更新通知（shared/pwa/UpdateNotifier.jsx）はService Worker前提で
// 使えないため、生成時に版情報（dist/version.json）を出し、各ページが
// 復帰時と一定間隔で取得して比べる。版はActionsのコミットSHAとし、
// 手元生成では生成時刻にする。同じ生成物の中では1つの値にそろえる
const SITE_VERSION = process.env.GITHUB_SHA || `local-${Date.now()}`;
const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

function renderUpdateNoticeScript(rootPrefix) {
  return `<script>
(function () {
  var current = ${JSON.stringify(SITE_VERSION).replace(/</g, "\\u003c")};
  var versionUrl = ${JSON.stringify(`${rootPrefix}version.json`)};
  var shown = false;
  function show() {
    if (shown) return;
    shown = true;
    var banner = document.createElement("div");
    banner.setAttribute("role", "status");
    banner.style.cssText = "position:fixed;left:1rem;right:1rem;bottom:calc(1rem + env(safe-area-inset-bottom));"
      + "z-index:1000;display:flex;align-items:center;gap:0.75rem;padding:0.75rem 1rem;"
      + "border-radius:14px;background:#2f5aa8;color:#fff;box-shadow:0 4px 16px rgb(0 0 0 / 30%)";
    var text = document.createElement("span");
    text.textContent = "新しいバージョンがあります";
    text.style.cssText = "flex:1;min-width:0";
    var update = document.createElement("button");
    update.type = "button";
    update.textContent = "更新する";
    update.style.cssText = "flex:none;min-height:44px;padding:0 1rem;border:none;border-radius:10px;"
      + "background:#fff;color:#2f5aa8;font:inherit;font-weight:bold;cursor:pointer";
    update.addEventListener("click", function () { window.location.reload(); });
    var close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "更新通知を閉じる");
    close.style.cssText = "flex:none;min-width:44px;min-height:44px;border:none;border-radius:10px;"
      + "background:transparent;color:#fff;font:inherit;cursor:pointer";
    close.addEventListener("click", function () { banner.remove(); });
    banner.append(text, update, close);
    document.body.appendChild(banner);
  }
  function check() {
    if (shown || document.hidden || typeof fetch !== "function") return;
    fetch(versionUrl, { cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        if (data && data.version && data.version !== current) show();
      })
      .catch(function () { /* 圏外などでは何も出さず、次の確認に任せる */ });
  }
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  setInterval(check, ${UPDATE_CHECK_INTERVAL_MS});
  check();
})();
</script>`;
}

// @fontsourceの400.css・700.cssを1つにまとめ、参照されるwoff2だけを
// dist/fonts/files/へコピーする。unicode-rangeで分割されているため、
// ブラウザは表示に必要な分だけ取得する
function copyFontAssets(
  distDir,
  packageDir = path.join(siteRoot, "node_modules", "@fontsource", "m-plus-rounded-1c")
) {
  const fontsDir = path.join(distDir, FONTS_DIR);
  const filesDir = path.join(fontsDir, "files");
  fs.mkdirSync(filesDir, { recursive: true });
  const stylesheets = [400, 700].map((weight) => {
    const css = fs.readFileSync(path.join(packageDir, `${weight}.css`), "utf-8");
    for (const match of css.matchAll(/url\(\.\/files\/([\w.-]+\.woff2)\)/g)) {
      fs.copyFileSync(path.join(packageDir, "files", match[1]), path.join(filesDir, match[1]));
    }
    // woffは旧ブラウザ向けの予備で、コピー対象をwoff2だけに絞るため外す
    return css.replace(/, url\(\.\/files\/[\w.-]+\.woff\) format\('woff'\)/g, "");
  });
  fs.writeFileSync(path.join(fontsDir, "m-plus-rounded-1c.css"), stylesheets.join("\n"));
}

// QRコードを描く部品（qrcode-generator）。共有のダイアログが、ブラウザの中で描く。
// 外部の配信（CDN）は使わず、同じサイトのファイルとして置く（render-blocking回避の規約）
const QR_SCRIPT_FILE = "qrcode.js";
function copyQrLibrary(
  distDir,
  packageDir = path.join(siteRoot, "node_modules", "qrcode-generator")
) {
  fs.copyFileSync(path.join(packageDir, "dist", "qrcode.js"), path.join(distDir, QR_SCRIPT_FILE));
}

// 以下の3関数は、ブラウザへそのまま埋め込む（Function#toString）。外の変数に頼らず、単体で動くように書く

// 区分と技術の組み合わせを整える。知らない値は捨てる。技術を選んでいるときは技術を優先し、その技術が属さない区分は捨てる。
// groupOfTech は、技術のid→区分のid
function resolveFilter(group, tech, techIds, groupOfTech) {
  var known = groupOfTech || {};
  var groupIds = Object.keys(known).map(function (id) { return known[id]; });
  if (tech && techIds.indexOf(tech) === -1) tech = "";
  if (group && groupIds.indexOf(group) === -1) group = "";
  if (tech && group && known[tech] !== group) group = "";
  return { group: group, tech: tech };
}

// URLのハッシュから、選んだ用途・区分・技術を読む。形式は「#c=play&g=infra&t=dynamodb」（gとtは任意）。
// ページ送りは廃止し、用途ごとの階層で辿る。以前の「p=ページ」と「#play-2」は、
// 公開済みリンクのため読み取るが、ページ指定は無視して用途・技術の絞り込みだけを生かす。
// 分からない値は、「すべて」に戻す。
function parseHash(hash, categoryIds, techIds, groupOfTech) {
  var fallback = { category: "all", group: "", tech: "" };
  var text = (hash || "").replace(/^#/, "");
  var category;
  var group = "";
  var tech = "";
  var legacy = /^([a-z0-9]+)(?:-([0-9]+))?$/.exec(text);
  if (text.indexOf("=") !== -1) {
    var params = new URLSearchParams(text);
    category = params.get("c") || "all";
    group = params.get("g") || "";
    tech = params.get("t") || "";
  } else if (legacy) {
    category = legacy[1];
  } else {
    return fallback;
  }
  if (category !== "all" && categoryIds.indexOf(category) === -1) return fallback;
  var picked = resolveFilter(group, tech, techIds, groupOfTech);
  return { category: category, group: picked.group, tech: picked.tech };
}

function formatHash(category, tech, group) {
  return "#c=" + category + (group ? "&g=" + group : "") + (tech ? "&t=" + tech : "");
}

function renderTechTags(app) {
  const list = app.techList || [];
  if (list.length === 0) return "";
  const shown = list
    .slice(0, MAX_TECH_TAGS)
    .map((tech) => `<li class="tech-tag" data-tech-tag="${escapeHtml(tech.id)}">${escapeHtml(tech.name)}</li>`);
  if (list.length > MAX_TECH_TAGS) {
    const rest = list.slice(MAX_TECH_TAGS).map((tech) => tech.name).join("、");
    shown.push(`<li class="tech-tag tech-more" title="${escapeHtml(rest)}">+${list.length - MAX_TECH_TAGS}</li>`);
  }
  return `
          <ul class="tech-tags" aria-label="使っている技術">${shown.join("")}</ul>`;
}

function renderCard(app) {
  const lock = app.loginRequired ? '<span class="lock" title="ログインが必要です">🔒</span> ' : "";
  const techIds = (app.techList || []).map((tech) => tech.id).join(" ");
  return `
      <li class="app-card" data-category="${escapeHtml(app.category)}" data-tech="${escapeHtml(techIds)}">
        <div class="app-head">
          <a class="app-icon-link" href="${escapeHtml(app.url)}" aria-label="${escapeHtml(app.name)}を開く">${renderIcon(app)}</a>
          <div class="app-text">
            <span class="app-category">${escapeHtml(app.categoryName)}</span>
            <h2 class="app-name"><a class="app-name-link" href="${escapeHtml(app.url)}">${lock}${escapeHtml(app.name)}</a></h2>
            <p class="app-description">${escapeHtml(app.description)}</p>
          </div>
        </div>${renderTechTags(app)}
        <div class="app-meta">
          <span class="app-meta-text">
            <span class="app-url">${escapeHtml(shortenUrl(app.url))}</span>
            <span class="app-shortcut">ショートカット: <code>${escapeHtml(`go/${app.id}/`)}</code></span>
          </span>
          <button type="button" class="btn app-share-btn" hidden data-share-url="${escapeHtml(app.url)}" data-share-name="${escapeHtml(app.name)}" aria-label="${escapeHtml(app.name)}を共有">共有</button>
          <a class="btn app-source-btn" href="${escapeHtml(app.repoUrl)}">ソース</a>
        </div>
      </li>`;
}

// ブラウザで、用途・技術の絞り込みを足す。ページ送りはせず、「すべて」では
// 全アプリをそのまま表示する。JavaScriptが使えないときも、
// 用途ごとの見出しの下に全件がそのまま見える
function renderClientScript() {
  const helpers = [resolveFilter, parseHash, formatHash].map((fn) => fn.toString()).join("\n");
  return `${helpers}
(function () {
  var list = document.getElementById("apps");
  var controls = document.getElementById("controls");
  if (!list || !controls) return;
  var categories = JSON.parse(controls.getAttribute("data-categories"));
  var techs = JSON.parse(controls.getAttribute("data-techs"));
  var categoryIds = categories.map(function (category) { return category.id; });
  var techIds = techs.map(function (tech) { return tech.id; });
  var groups = JSON.parse(controls.getAttribute("data-groups") || "[]");
  var groupOfTech = {};
  techs.forEach(function (tech) { groupOfTech[tech.id] = tech.group; });
  var sections = Array.prototype.slice.call(list.querySelectorAll("[data-category-group]"));
  var cards = Array.prototype.slice.call(list.querySelectorAll(".app-card"));
  cards.forEach(function (card) {
    card.techIds = (card.getAttribute("data-tech") || "").split(" ").filter(Boolean);
    card.groupIds = card.techIds.map(function (id) { return groupOfTech[id]; }).filter(Boolean);
  });
  var tabs = document.getElementById("tabs");
  var filter = document.getElementById("tech-filter");
  var summary = document.getElementById("tech-summary");
  var chips = document.getElementById("tech-chips");
  var status = document.getElementById("status");
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function current() { return parseHash(location.hash, categoryIds, techIds, groupOfTech); }
  function groupName(id) {
    for (var index = 0; index < groups.length; index++) if (groups[index].id === id) return groups[index].name;
    return id;
  }
  function techName(id) {
    for (var index = 0; index < techs.length; index++) if (techs[index].id === id) return techs[index].name;
    return id;
  }
  function link(label, hash, selected, mark) {
    var a = document.createElement("a");
    a.href = hash;
    a.textContent = label;
    if (selected) a.setAttribute("aria-current", mark);
    return a;
  }
  function hasTech(card, tech) { return !tech || card.techIds.indexOf(tech) !== -1; }
  function hasGroup(card, group) { return !group || card.groupIds.indexOf(group) !== -1; }
  // 技術を選んでいるときは、技術を優先する。選んでいなければ、区分で絞る
  function matches(card, state) { return state.tech ? hasTech(card, state.tech) : hasGroup(card, state.group); }
  function inCategory(card, category) { return category === "all" || card.getAttribute("data-category") === category; }
  function chipBox(name) {
    var box = document.createElement("div");
    box.className = "chip-group";
    var label = document.createElement("span");
    label.className = "chip-group-name";
    label.textContent = name;
    box.appendChild(label);
    chips.appendChild(box);
    return box;
  }
  function renderChips(state, inScope) {
    clear(chips);
    // 区分の行。選ぶと、下の技術は、その区分のものだけになる
    var groupBox = chipBox("区分");
    groupBox.appendChild(link("指定なし", formatHash(state.category, "", ""), !state.group, "true"));
    groups.forEach(function (group) {
      var count = inScope.filter(function (card) { return hasGroup(card, group.id); }).length;
      if (count === 0 && group.id !== state.group) return;
      groupBox.appendChild(link(group.name + "（" + count + "）", formatHash(state.category, "", group.id), group.id === state.group, "true"));
    });
    // 技術の行。区分を選ぶまでは詳細技術を出さず、選んだ区分の技術だけを出す。
    // 技術だけが選ばれているときは、その技術の区分を選んだものとして扱う
    var pickedGroup = state.group || (state.tech ? groupOfTech[state.tech] : "");
    if (pickedGroup) {
      var box = chipBox(groupName(pickedGroup));
      techs.forEach(function (tech) {
        if (tech.group !== pickedGroup) return;
        var count = inScope.filter(function (card) { return hasTech(card, tech.id); }).length;
        if (count === 0 && tech.id !== state.tech) return;
        box.appendChild(link(tech.name + "（" + count + "）", formatHash(state.category, tech.id, pickedGroup), tech.id === state.tech, "true"));
      });
    }
    var picked = [];
    if (state.group) picked.push(groupName(state.group));
    if (state.tech) picked.push(techName(state.tech));
    summary.textContent = picked.length > 0 ? "区分・技術で絞り込む：" + picked.join("／") : "区分・技術で絞り込む";
    if (state.group || state.tech) filter.open = true;
  }
  function render(scroll) {
    var state = current();
    var inScope = cards.filter(function (card) { return inCategory(card, state.category); });
    var visible = inScope.filter(function (card) { return matches(card, state); });
    // 「すべて」では全アプリをそのまま表示する。絞り込みがあるときは、
    // 用途ごとの見出しの下に当てはまる全件を出す（隠さない）
    cards.forEach(function (card) { card.hidden = visible.indexOf(card) === -1; });
    sections.forEach(function (section) {
      var shown = Array.prototype.some.call(section.querySelectorAll(".app-card"), function (card) { return !card.hidden; });
      section.hidden = !shown;
    });
    clear(tabs);
    var total = cards.filter(function (card) { return matches(card, state); }).length;
    tabs.appendChild(link("すべて（" + total + "）", formatHash("all", state.tech, state.group), state.category === "all", "true"));
    categories.forEach(function (category) {
      var count = cards.filter(function (card) { return inCategory(card, category.id) && matches(card, state); }).length;
      tabs.appendChild(link(category.name + "（" + count + "）", formatHash(category.id, state.tech, state.group), state.category === category.id, "true"));
    });
    renderChips(state, inScope);
    Array.prototype.forEach.call(list.querySelectorAll("[data-tech-tag]"), function (tag) {
      tag.setAttribute("aria-pressed", tag.getAttribute("data-tech-tag") === state.tech ? "true" : "false");
    });
    var prefix = state.tech ? techName(state.tech) + "を使うアプリ：" : state.group ? groupName(state.group) + "の技術を使うアプリ：" : "";
    status.textContent = prefix + visible.length + "件を表示";
    if (scroll && typeof controls.scrollIntoView === "function") controls.scrollIntoView();
  }
  function pickTag(tag) {
    var state = current();
    var id = tag.getAttribute("data-tech-tag");
    // 区分を選んでいるときは、その区分の技術のタグを選ぶ間だけ、区分を保つ
    var keep = state.group && (id === state.tech || groupOfTech[id] === state.group) ? state.group : "";
    location.hash = formatHash(state.category, id === state.tech ? "" : id, keep);
  }
  Array.prototype.forEach.call(list.querySelectorAll("[data-tech-tag]"), function (tag) {
    tag.setAttribute("role", "button");
    tag.setAttribute("tabindex", "0");
    tag.addEventListener("click", function () { pickTag(tag); });
    tag.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pickTag(tag); }
    });
  });
  controls.hidden = false;
  window.addEventListener("hashchange", function () { render(true); });
  render(false);
})();`;
}

// 共有用の情報（Open Graph・X用のカード）。Facebookは、ページのJavaScriptを動かさないため、HTMLに直接書く。
// Facebookは、URLの # 以降を無視する。絞り込みのリンク（#c=play など）を貼っても、同じ画像・同じ題名になる
// og:imageのURL。Facebookは、画像をURLごとに覚え、同じURLでは、差し替えても古い画像を出し続ける（#2785）。
// 画像の中身のハッシュを ?v= に付け、作り直すと、URLが変わるようにする。画像が無いときは、値を付けない
// 共有のダイアログ（#2594）。URLのコピーと、QRコードの表示。
// iOS Safari などで、コピーのAPI（navigator.clipboard）が使えないときは、URLを選択状態で出す。例外は投げない。
// <dialog> の showModal が無い環境でも、open 属性で開く。QRコードの部品が読み込めていないときは、QRコードを出さない
function renderShareScript() {
  return `(function () {
  var dialog = document.getElementById("share-dialog");
  var pageButton = document.getElementById("share-page");
  var list = document.getElementById("apps");
  if (!dialog || !list) return;
  var qrBox = document.getElementById("share-qr");
  var nameEl = document.getElementById("share-name");
  var urlInput = document.getElementById("share-url");
  var message = document.getElementById("share-message");
  function close() {
    if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open");
  }
  function draw(url) {
    qrBox.textContent = "";
    if (typeof qrcode !== "function") return;
    try {
      var qr = qrcode(0, "M");
      qr.addData(url);
      qr.make();
      qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
    } catch (error) {
      qrBox.textContent = "";
    }
  }
  function selectUrl() {
    urlInput.focus();
    urlInput.select();
    try { urlInput.setSelectionRange(0, urlInput.value.length); } catch (error) { /* 選択できなくても、長押しで選べる */ }
  }
  function open(url, name) {
    nameEl.textContent = name;
    urlInput.value = url;
    message.textContent = "";
    draw(url);
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  }
  function copy() {
    var url = urlInput.value;
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(url).then(function () {
        message.textContent = "コピーしました";
      }, function () {
        selectUrl();
        message.textContent = "コピーできませんでした。URLを長押しして、コピーしてください";
      });
      return;
    }
    selectUrl();
    var done = false;
    try { done = !!(document.execCommand && document.execCommand("copy")); } catch (error) { done = false; }
    message.textContent = done ? "コピーしました" : "URLを選びました。長押しして、コピーしてください";
  }
  Array.prototype.forEach.call(list.querySelectorAll(".app-share-btn"), function (button) { button.hidden = false; });
  if (pageButton) {
    pageButton.parentNode.hidden = false;
    pageButton.addEventListener("click", function () { open(location.href, "アプリ一覧（いま見ている絞り込み）"); });
  }
  list.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest(".app-share-btn") : null;
    if (button) open(button.getAttribute("data-share-url"), button.getAttribute("data-share-name"));
  });
  document.getElementById("share-copy").addEventListener("click", copy);
  document.getElementById("share-close").addEventListener("click", close);
  dialog.addEventListener("click", function (event) { if (event.target === dialog) close(); });
  dialog.addEventListener("keydown", function (event) { if (event.key === "Escape") close(); });
})();`;
}

function ogImageUrl(siteDir = siteRoot) {
  const base = `${HUB_URL}${OG_IMAGE_FILE}`;
  const file = path.join(siteDir, OG_IMAGE_FILE);
  if (!fs.existsSync(file)) return base;
  return `${base}?v=${crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 8)}`;
}

function renderOgpMeta() {
  const title = `${SITE_TITLE}｜${SITE_SUBTITLE}`;
  const imageUrl = ogImageUrl();
  return [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_TITLE)}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(SITE_LEAD)}">`,
    `<meta property="og:url" content="${HUB_URL}">`,
    `<meta property="og:image" content="${imageUrl}">`,
    `<meta property="og:image:type" content="image/png">`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}">`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}">`,
    `<meta property="og:image:alt" content="${escapeHtml(`${SITE_TITLE}のアプリ一覧の画面`)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("\n");
}

// 共有用の画像を、公開物（dist）へコピーする。画像が無いときは、何もせず、falseを返す
function copyOgImage(distDir, siteDir = siteRoot) {
  const source = path.join(siteDir, OG_IMAGE_FILE);
  if (!fs.existsSync(source)) return false;
  fs.copyFileSync(source, path.join(distDir, OG_IMAGE_FILE));
  return true;
}

function renderIndexHtml(groups, techGroups = []) {
  // 用途ごとの階層で出す。用途の中はコミット数の多い順で、ページ送りはしない
  const cards = groups.flatMap((group) => sortApps(group.apps).map((app) => ({ ...app, categoryName: group.name })));
  const sections = groups.map((group) => {
    const groupCards = sortApps(group.apps).map((app) => ({ ...app, categoryName: group.name }));
    return `    <section class="app-group" data-category-group="${escapeHtml(group.id)}">
      <h2 class="app-group-title">${escapeHtml(group.name)}（${groupCards.length}件）</h2>
      <ul class="apps">${groupCards.map(renderCard).join("\n")}
      </ul>
    </section>`;
  }).join("\n");
  const categories = groups.map((group) => ({ id: group.id, name: group.name, count: group.apps.length }));
  // 絞り込みの技術は、1つ以上のアプリが使うものだけを、語彙の並びで渡す
  const usedTechs = new Map(cards.flatMap((card) => (card.techList || []).map((tech) => [tech.id, tech])));
  const techFacets = [...usedTechs.values()]
    .sort((left, right) => left.order - right.order)
    .map(({ id, name, group }) => ({ id, name, group }));
  // 区分は、使われている技術のあるものだけを、定義の並びで渡す（画面の並び）
  const usedGroupIds = new Set(techFacets.map((facet) => facet.group));
  const groupFacets = techGroups.filter((group) => usedGroupIds.has(group.id)).map(({ id, name }) => ({ id, name }));

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(SITE_TITLE)}｜${escapeHtml(SITE_SUBTITLE)}</title>
<meta name="description" content="${escapeHtml(SITE_LEAD)}">
${renderOgpMeta()}
<link rel="icon" type="image/png" href="${AVATAR_FILE}">
<link rel="apple-touch-icon" href="${AVATAR_FILE}">
${fontStylesheetLink("")}
<style>
  :root { color-scheme: light dark; --accent: #2f5aa8; --accent-text: #fff; --line: color-mix(in srgb, currentColor 20%, transparent); }
  @media (prefers-color-scheme: dark) { :root { --accent: #8fb0ee; --accent-text: #0d1b33; } }
  [hidden] { display: none !important; }
  button, input, select, textarea { font: inherit; }
  body {
    font-family: ${FONT_FAMILY};
    max-width: 640px;
    margin: 0 auto;
    padding: 1.5rem 1rem 3rem;
    line-height: 1.6;
  }
  .hero { padding: 1.5rem 0 1rem; }
  .hero-head { display: flex; align-items: center; gap: 1rem; }
  .avatar-link { flex: none; line-height: 0; border-radius: 50%; }
  .avatar { flex: none; width: 72px; height: 72px; border-radius: 50%; object-fit: cover; border: 2px solid var(--line); }
  h1 { font-size: 1.9rem; line-height: 1.2; margin: 0; }
  .subtitle { margin: 0.35rem 0 0; font-size: 1.05rem; opacity: 0.8; }
  .lead { margin: 0.9rem 0 0; }
  ul { list-style: none; padding: 0; margin: 0; }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1.25rem 0 0.5rem; }
  .tabs a, .tech-chips a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    padding: 0 0.9rem;
    border: 1px solid var(--line);
    border-radius: 22px;
    color: inherit;
    text-decoration: none;
    box-sizing: border-box;
  }
  .tabs a[aria-current], .tech-chips a[aria-current] { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: bold; }
  .tech-filter { margin: 0.25rem 0 0.5rem; }
  .tech-filter summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
  .tech-chips { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-bottom: 0.5rem; }
  .chip-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; width: 100%; }
  .chip-group-name { width: 100%; font-size: 0.75rem; opacity: 0.65; }
  .app-group-title { font-size: 1.25rem; margin: 1.75rem 0 0.75rem; }
  .status { font-size: 0.85rem; opacity: 0.7; margin: 0.25rem 0 0.75rem; }
  .apps { display: grid; gap: 1rem; }
  .app-card { border: 1px solid var(--line); border-radius: 14px; padding: 1rem; }
  .app-head { display: flex; align-items: flex-start; gap: 0.85rem; }
  .app-icon-link { flex: none; line-height: 0; border-radius: 12px; }
  .app-icon { flex: none; width: 56px; height: 56px; border-radius: 12px; object-fit: contain; }
  .app-icon-initial {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--accent);
    color: var(--accent-text);
    font-size: 1.6rem;
    font-weight: bold;
  }
  .app-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .app-category { display: block; font-size: 0.75rem; opacity: 0.65; }
  .app-name { font-size: 1.1rem; margin: 0; }
  .app-name-link { color: inherit; text-decoration: none; }
  .app-name-link:hover { text-decoration: underline; }
  .app-description { font-size: 0.9rem; opacity: 0.8; margin: 0.15rem 0 0; }
  .tech-tags { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.75rem; }
  .tech-tag[role="button"] { cursor: pointer; }
  .tech-tag[aria-pressed="true"] { background: var(--accent); color: var(--accent-text); }
  .tech-tag {
    font-size: 0.75rem;
    padding: 0.1rem 0.55rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 16%, transparent);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 1.2rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    color: inherit;
    text-decoration: none;
    box-sizing: border-box;
  }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: bold; }
  .app-meta {
    margin-top: 0.6rem;
    padding-top: 0.5rem;
    border-top: 1px dashed var(--line);
    font-size: 0.8rem;
    display: flex;
    align-items: center;
    gap: 0.5rem 1rem;
    overflow-wrap: anywhere;
  }
  .app-meta-text { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; opacity: 0.7; }
  .app-source-btn, .app-share-btn { flex: none; min-height: 44px; padding: 0 0.85rem; font-size: 0.85rem; }
  .app-share-btn, .share-bar button, .share-dialog button { background: none; color: inherit; font: inherit; cursor: pointer; }
  .app-share-btn[hidden], .share-bar[hidden] { display: none; }
  .share-bar { display: flex; justify-content: flex-end; margin: 0 0 0.5rem; }
  dialog.share-dialog { border: 1px solid var(--line); border-radius: 16px; background: Canvas; color: CanvasText; width: min(92vw, 360px); padding: 0; }
  dialog.share-dialog::backdrop { background: rgb(0 0 0 / 45%); }
  .share-body { padding: 1rem; text-align: center; }
  .share-body h2 { margin: 0 0 0.25rem; font-size: 1.1rem; }
  .share-name { margin: 0 0 0.5rem; opacity: 0.8; overflow-wrap: anywhere; }
  .share-qr { display: flex; justify-content: center; margin: 0.5rem 0; }
  .share-qr svg { width: min(70vw, 240px); height: auto; background: #fff; border-radius: 8px; }
  .share-url { width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 0.5rem; border: 1px solid var(--line); border-radius: 8px; background: transparent; color: inherit; font: inherit; font-size: 0.85rem; }
  .share-message { min-height: 1.4em; margin: 0.5rem 0; font-size: 0.85rem; }
  .share-actions { display: flex; gap: 0.5rem; justify-content: center; }
  .share-actions .btn { flex: 1; }
  code { font-size: 0.85em; }
  .lock { font-size: 0.9em; }
  .hint-btn { background: none; border: none; padding: 0.5rem 0; font: inherit; color: inherit; text-decoration: underline; cursor: pointer; min-height: 44px; }
  dialog.prompt-help { border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--app-fg); max-width: min(92vw, 560px); padding: 1.25rem; line-height: 1.75; }
  dialog.prompt-help::backdrop { background: rgb(0 0 0 / 45%); }
  dialog.prompt-help h2 { margin-top: 0; }
  footer { margin-top: 2rem; font-size: 0.8rem; opacity: 0.6; }
  @media (min-width: 720px) {
    body { max-width: 960px; }
    .apps { grid-template-columns: 1fr 1fr; }
  }
</style>
</head>
<body>
  <header class="hero">
    <div class="hero-head">
      <a class="avatar-link" href="${GITHUB_PROFILE_URL}" aria-label="GitHubアカウント（bamiyanapp）"><img class="avatar" src="${AVATAR_FILE}" alt="" width="72" height="72"></a>
      <div>
        <h1>${escapeHtml(SITE_TITLE)}</h1>
        <p class="subtitle">${escapeHtml(SITE_SUBTITLE)}</p>
      </div>
    </div>
    <p class="lead">${escapeHtml(SITE_LEAD)}</p>
    <p class="lead"><a class="btn btn-primary" href="ai/">かんたんAI駆動開発ガイド</a></p>
  </header>
  <nav id="controls" aria-label="用途と技術で絞り込む" data-categories="${escapeHtml(JSON.stringify(categories))}" data-techs="${escapeHtml(JSON.stringify(techFacets))}" data-groups="${escapeHtml(JSON.stringify(groupFacets))}" hidden>
    <div id="tabs" class="tabs"></div>
    <details id="tech-filter" class="tech-filter">
      <summary id="tech-summary">区分・技術で絞り込む</summary>
      <div id="tech-chips" class="tech-chips"></div>
    </details>
  </nav>
  <div class="share-bar" hidden><button type="button" class="btn" id="share-page">このページを共有</button></div>
  <p id="status" class="status" aria-live="polite"></p>
  <div id="apps">
${sections}
  </div>
  <footer>
    <p>このページは<code>site/apps.json</code>から自動生成されています（<a href="https://github.com/bamiyanapp/dev-standards">bamiyanapp/dev-standards</a>）。</p>
    <p style="text-align:center"><a class="btn btn-primary" href="docs/">開発共通ドキュメント一覧</a></p>
  </footer>
  <dialog id="share-dialog" class="share-dialog" aria-labelledby="share-title">
    <div class="share-body">
      <h2 id="share-title">共有</h2>
      <p id="share-name" class="share-name"></p>
      <div id="share-qr" class="share-qr" role="img" aria-label="共有するURLのQRコード"></div>
      <input id="share-url" class="share-url" type="text" readonly aria-label="共有するURL">
      <p id="share-message" class="share-message" role="status" aria-live="polite"></p>
      <div class="share-actions">
        <button type="button" class="btn btn-primary" id="share-copy">URLをコピー</button>
        <button type="button" class="btn" id="share-close">閉じる</button>
      </div>
    </div>
  </dialog>
<script src="${QR_SCRIPT_FILE}" defer></script>
<script>
${renderClientScript()}
${renderShareScript()}
</script>
${renderUpdateNoticeScript("")}
</body>
</html>
`;
}

// かんたんAI駆動開発ガイド（issue #2293）。内容の正は
// docs/ai/ai-driven-app-curriculum.mdと各フェーズの文書で、生成時に読み取って
// Webページとして再構成する。リンク先もこのサイト内のページにし、
// GitHubへは飛ばない。プロンプトは畳み込みで数行だけ見せ、コピーボタンで
// 全文をコピーできる。ガイド本文にはプロンプトを重複して載せない。
// 見た目はshared/ui/bootstrap-theme.cssとcommon-theme.cssの配色・丸み・
// ボタン押下フィードバックを取り込む。Bootstrap本体はsite生成にバンドル
// 仕組みが無く、外部CDN読み込みは規約（render-blocking回避）で避けるため、
// 本体CSSは読み込まない。
const AI_TITLE = "かんたんAI駆動開発ガイド";
const AI_LEAD = "私のアプリは、スマホだけで開発してきました。PCも開かず、コードも触っていません。AIと対話すれば、いつでも、どこでも、寝ている間でも開発が進んでいきます。その進め方を、フェーズ0から6まで順にまとめました。";
const AI_PHASES = [
  { slug: "phase0", title: "フェーズ0：環境準備", summary: "スマホから始めるための準備を、チェックリストで確かめます。", doc: "ai-driven-app-phase0-environment.md", anchor: null },
  { slug: "phase1", title: "フェーズ1：アイデアを決める", summary: "何を作るか決まっていない段階で、興味や困りごとから候補を出し、1つに絞ります。", doc: "ai-driven-app-phase1-idea.md", anchor: "フェーズ1のプロンプト" },
  { slug: "phase2", title: "フェーズ2：アイデアをアプリにする", summary: "最速で動く形にします。最小限のCIと自動マージは最初から入れ、品質基準の厳格化は後回しにします。", doc: "ai-driven-app-phase2-minimum-app.md", anchor: "フェーズ2のプロンプト" },
  { slug: "phase3", title: "フェーズ3：構成のリファクタリング", summary: "方向性が固まったら、ログインや配信先などの技術構成を見直します。", doc: "ai-driven-app-phase3-refactoring.md", anchor: "フェーズ3のプロンプト" },
  { slug: "phase4", title: "フェーズ4：モダナイズ", summary: "構成が安定したら、テストやlintなどの品質基準を観点ごとに適用します。", doc: "ai-driven-app-phase4-modernize.md", anchor: "フェーズ4のプロンプト" },
  { slug: "phase5", title: "フェーズ5：品質課題の棚卸し", summary: "機械的な基準では検知できない品質課題を棚卸しし、イシューにして改善します。", doc: "ai-driven-app-inventory-phase.md", anchor: "フェーズ5のプロンプト" },
  { slug: "phase6", title: "フェーズ6：イシューの自動消化", summary: "自動実行の仕組みがまだ無いとき、AIに初期設定をしてもらいます。", doc: "ai-driven-app-phase6-auto-pickup.md", anchor: "フェーズ6のプロンプト" },
];

// AI駆動開発ガイド側（ai/配下）で既に公開している文書。ドキュメント一覧側では
// 重複するため載せず、文書内リンクはai/配下のページへ置き換える
const AI_DOC_PATHS = new Set([
  "docs/ai/ai-driven-app-curriculum.md",
  ...AI_PHASES.map((phase) => `docs/ai/${phase.doc}`),
]);

function loadGuideDoc(doc) {
  return fs.readFileSync(path.join(repoRoot, "docs", "ai", doc), "utf-8");
}

// カリキュラムのプロンプト集から、見出しに対応するコードブロック全文を取り出す
function extractPrompt(curriculum, anchor) {
  const start = curriculum.indexOf(`### ${anchor}`);
  if (start === -1) throw new Error(`プロンプトが見つかりません: ${anchor}`);
  const fence = curriculum.indexOf("```", start);
  const end = curriculum.indexOf("```", fence + 3);
  if (fence === -1 || end === -1) throw new Error(`プロンプトのコードブロックが見つかりません: ${anchor}`);
  return curriculum.slice(curriculum.indexOf("\n", fence) + 1, end).replace(/\n$/, "");
}

// プロンプト集の各フェーズに付いていた説明（使う場面・要点等）を、
// コードブロックを除いて段落の配列で取り出す。トップの各フェーズで
// 💡モーダルとして出す（ガイド本文には重複して載せない）
function extractPromptNotes(curriculum, anchor) {
  const start = curriculum.indexOf(`### ${anchor}`);
  if (start === -1) throw new Error(`プロンプトが見つかりません: ${anchor}`);
  const rest = curriculum.slice(curriculum.indexOf("\n", start) + 1);
  const next = rest.search(/^#{2,3} /m);
  const section = next === -1 ? rest : rest.slice(0, next);
  return section
    .replace(/```[\s\S]*?```/g, "")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\n/g, "").trim())
    .filter(Boolean);
}

// 文書内のアンカーリンク（GitHub形式のslug）と一致させる
function headingId(text) {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*~]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\- ]/gu, "")
    .replace(/\s+/g, "-");
}

// 文書へのリンクを、このサイト内のページへ置き換える。対応するページが無い
// リンクやGitHubへのリンクは、リンクにせず文字だけ残す（GitHubへ飛ばない）。
// contextは文字列（lp/guide/phase）か、{ type, docDir, rootPrefix }。
// docDirはリンク元文書のリポジトリ内ディレクトリ、rootPrefixは生成ページから
// サイトのルートへ戻る相対パス
function normalizeContext(context) {
  if (context && typeof context === "object") return context;
  if (context === "lp") return { type: "lp", docDir: "docs/ai", rootPrefix: "../" };
  return { type: context, docDir: "docs/ai", rootPrefix: "../../" };
}

// Webページのslugは、元のMarkdownの置き場所（分類ディレクトリ）に依らず
// ファイル名（分割文書はディレクトリ名）で決める。階層を直してもURLは変わらない
function docSlug(repoPath) {
  if (repoPath.endsWith("/README.md")) {
    return path.posix.basename(path.posix.dirname(repoPath));
  }
  const part = repoPath.match(/\/([^/]+)\/\1-\d+\.md$/);
  if (part) return part[1];
  return path.posix.basename(repoPath).replace(/\.md$/, "");
}

// サンプルコードは内容ページを作らず、ラインナップの索引
// （docs/examples/sample-code-lineup.md）とジャンル別ファイルで何があるかだけを示す。
// 表のパスのリンクは、ソース（GitHub上のファイル）へ飛ぶ。
// docs/examples/以外で、参照側へコピー・継承・symlinkして使うものも
// ラインナップに含める。shared/の共有ライブラリ本体はドキュメント側で
// 説明する共通部品のため、ここには入れない
const SAMPLE_CODE_LINEUP_PATH = "docs/examples/sample-code-lineup.md";
const SAMPLE_CODE_GENRE_PATHS = [
  "docs/examples/blue-green.md",
  "docs/examples/css-theme.md",
  "docs/examples/shared-config.md",
  "docs/examples/templates.md",
  "docs/examples/other.md",
];
const SAMPLE_CODE_FILES = [
  "shared/ui/common-theme.css",
  "shared/ui/bootstrap-theme.css",
  "shared/ui/theme-init.js",
  "shared/config/eslint.config.shared.js",
  "shared/config/eslint.shared-rules.js",
  "shared/config/oxlintrc.base.json",
  "shared/config/tsconfig.app.base.json",
  "shared/config/tsconfig.node.base.json",
  "shared/e2e/playwright.config.base.js",
  "default.json",
  "templates/CODEOWNERS",
  "templates/SECURITY.md",
  ".github/ISSUE_TEMPLATE/auto-pickup.md",
  ".github/actions/github-pages-migration-page/templates/index.html",
  ".github/actions/github-pages-migration-page/templates/sw.js",
];
const SAMPLE_CODE_FILE_SET = new Set(SAMPLE_CODE_FILES);
function exampleSlug(repoPath) {
  return `examples/${path.posix.basename(repoPath).replace(/\.[^.]+$/, "")}`;
}

// 長い文書は、索引（README.md）と分割ファイル（<slug>-NN.md）の形で置く。
// 索引・分割ファイルのどちらを指しても、分割ファイル一覧を返す
function splitPartFiles(repoPath) {
  const dir = path.posix.dirname(repoPath);
  const slug = path.posix.basename(dir);
  const isIndex = path.posix.basename(repoPath) === "README.md";
  const isPart = new RegExp(`^${slug}-\\d+\\.md$`).test(path.posix.basename(repoPath));
  if (!isIndex && !isPart) return null;
  try {
    const parts = fs.readdirSync(path.join(repoRoot, dir))
      .filter((name) => new RegExp(`^${slug}-\\d+\\.md$`).test(name))
      .sort()
      .map((name) => `${dir}/${name}`);
    return parts.length > 0 ? parts : null;
  } catch { return null; }
}

// 分割ファイル2件目以降の先頭には、単独で開いても分かるよう文書名の見出しを
// 置く。Webページへ再構成する際は、その見出しを外して元の本文に戻す
function readSplitPart(repoPath, index, total) {
  const markdown = fs.readFileSync(path.join(repoRoot, repoPath), "utf-8");
  if (index === 0) return markdown;
  return markdown.replace(new RegExp(`^# [^\n]*（${index + 1} / ${total}）\n\n`), "");
}

function readDocMarkdown(repoPath) {
  const parts = splitPartFiles(repoPath);
  if (!parts) return fs.readFileSync(path.join(repoRoot, repoPath), "utf-8");
  return parts.map((part, index) => readSplitPart(part, index, parts.length)).join("\n");
}

// 文書の分割ページ。元のMarkdownが分割済みならその分割をそのまま使い、
// そうでなければ見出し単位で4スクロール分目安以下へ分割する
function docParts(repoPath) {
  const parts = splitPartFiles(repoPath);
  if (!parts) return splitDocParts(fs.readFileSync(path.join(repoRoot, repoPath), "utf-8"));
  return parts.map((part, index) => makeDocPart(readSplitPart(part, index, parts.length)));
}

const docTitleCache = new Map();
function docTitle(repoPath) {
  if (!docTitleCache.has(repoPath)) {
    let title = path.basename(repoPath);
    try {
      const first = fs.readFileSync(path.join(repoRoot, repoPath), "utf-8").match(/^#\s+(.+)$/m);
      if (first) title = first[1].replace(/[`*]/g, "").trim();
    } catch { /* 読めない文書はファイル名のまま */ }
    docTitleCache.set(repoPath, title);
  }
  return docTitleCache.get(repoPath);
}

// 文書の見出しが階層のどのページにあるか。リンク先のページを決める
const DOC_ANCHOR_PARTS = new Map();
// 文書内のアンカー表記ゆれ（ハイフンの有無）を、実際の見出しidへ寄せる
function findAnchorId(anchorParts, anchor) {
  const decoded = decodeURIComponent(anchor);
  if (anchorParts.has(decoded)) return decoded;
  const squashed = decoded.replace(/-/g, "");
  for (const id of anchorParts.keys()) {
    if (id.replace(/-/g, "") === squashed) return id;
  }
  return null;
}

function anchorPartSegment(repoPath, anchor) {
  if (!anchor || !repoPath.endsWith(".md") || AI_DOC_PATHS.has(repoPath)) return "";
  if (!DOC_ANCHOR_PARTS.has(repoPath)) {
    try {
      // collectDocsより前に描画されるページ（AIガイド等）でも、行き先は
      // 数値ページではなく見出し階層のページにそろえる
      const parts = docParts(repoPath);
      const markdown = readDocMarkdown(repoPath);
      const tree = parts.length >= 2 ? buildDocTree(docTitle(repoPath), markdown) : null;
      const anchorParts = buildAnchorParts(markdown, parts, tree);
      DOC_ANCHOR_PARTS.set(repoPath, { anchorParts });
    } catch { return ""; }
  }
  const id = findAnchorId(DOC_ANCHOR_PARTS.get(repoPath).anchorParts, anchor);
  const target = id ? DOC_ANCHOR_PARTS.get(repoPath).anchorParts.get(id) : null;
  return typeof target === "string" ? target : "";
}

function resolveHref(href, context) {
  const ctx = normalizeContext(context);
  if (href.startsWith("#")) {
    // 階層化した文書では、見出しのあるページへ飛ぶ
    const id = ctx.anchorParts && findAnchorId(ctx.anchorParts, href.slice(1));
    const target = id ? ctx.anchorParts.get(id) : null;
    if (typeof target === "string" && target !== (ctx.currentPath || "")) {
      const depth = (ctx.currentPath || "").split("/").filter(Boolean).length;
      return `${"../".repeat(depth)}${target}#${encodeURIComponent(id)}`;
    }
    return id ? `#${encodeURIComponent(id)}` : href;
  }
  let file = href;
  let anchor = "";
  if (/^https?:\/\//.test(href)) {
    // 自リポジトリの文書へのGitHubリンクは、サイト内のページへ置き換える
    const own = href.match(repoBlobPattern());
    if (!own) {
      return /^https?:\/\/([^/]*\.)?(github\.com|githubusercontent\.com)\//.test(href) ? null : href;
    }
    file = own[1];
    anchor = own[2] ? own[2].slice(1) : "";
  } else {
    [file, anchor = ""] = href.split("#");
    if (!file) return anchor ? `#${anchor}` : null;
    // docs/・.claude/・CLAUDE.md・README.mdで始まるリンクはリポジトリ直下基準
    file = /^(docs\/|\.claude\/|\.clinerules\/|CLAUDE\.md$|README\.md$|SECURITY\.md$|THIRD_PARTY_NOTICES\.md$)/.test(file)
      ? path.posix.normalize(decodeURIComponent(file))
      : path.posix.normalize(path.posix.join(ctx.docDir, decodeURIComponent(file)));
  }
  const suffix = anchor ? `#${encodeURIComponent(decodeURIComponent(anchor))}` : "";
  // 分割ページと実際の見出しidへ寄せた、文書リンク用の末尾
  const segment = anchorPartSegment(file, anchor);
  const entry = DOC_ANCHOR_PARTS.get(file);
  const actualId = anchor && entry ? findAnchorId(entry.anchorParts, anchor) : null;
  const docSuffix = `${segment}${actualId ? `#${encodeURIComponent(actualId)}` : suffix}`;
  // AI駆動開発ガイド配下では、ガイド本文とフェーズ詳細はai/配下のページへ
  if (ctx.type === "lp" || ctx.type === "guide" || ctx.type === "phase") {
    const prefix = ctx.type === "lp" ? "" : "../";
    if (file === "docs/ai/ai-driven-app-curriculum.md") {
      // プロンプト集はガイド本文に載せずトップにあるため、トップへ飛ぶ
      if (/^フェーズ\dのプロンプト$/.test(decodeURIComponent(anchor))) return prefix || "./";
      return `${prefix}guide/${suffix}`;
    }
    const phase = AI_PHASES.find((item) => `docs/ai/${item.doc}` === file);
    if (phase) return `${prefix}${phase.slug}/${suffix}`;
  }
  if (file === "docs/ai/ai-driven-app-curriculum.md") return `${ctx.rootPrefix}ai/guide/${suffix}`;
  const aiPhase = AI_PHASES.find((item) => `docs/ai/${item.doc}` === file);
  if (aiPhase) return `${ctx.rootPrefix}ai/${aiPhase.slug}/${suffix}`;
  if (file === "README.md") return `${ctx.rootPrefix}${suffix}`;
  // 索引（README.md）へのリンクは、対応する一覧ページへ置き換える。
  // 分割文書の索引は文書ページそのものである
  if (file === "docs/README.md") return `${ctx.rootPrefix}docs/`;
  if (file === "docs/ai/README.md") return `${ctx.rootPrefix}ai/`;
  const index = file.match(/^docs\/([^/]+)(?:\/([^/]+))?\/README\.md$/);
  if (index && !splitPartFiles(file)) {
    const category = DOC_CATEGORIES.find((node) => node.slug === index[1]);
    if (category && !index[2]) return `${ctx.rootPrefix}docs/category/${category.slug}/`;
    if (category && (category.subgroups || []).some((sub) => sub.slug === index[2])) {
      return `${ctx.rootPrefix}docs/category/${category.slug}/${index[2]}/`;
    }
  }
  if (file === "CLAUDE.md") return `${ctx.rootPrefix}docs/claude-md/${docSuffix}`;
  if (file === "SECURITY.md") return `${ctx.rootPrefix}docs/security/${docSuffix}`;
  if (file === "THIRD_PARTY_NOTICES.md") {
    return `${ctx.rootPrefix}docs/third-party-notices/${docSuffix}`;
  }
  const clinerule = file.match(/^\.clinerules\/(.+)\.md$/);
  if (clinerule) return `${ctx.rootPrefix}docs/clinerules/${clinerule[1]}/${docSuffix}`;
  const skill = file.match(/^\.claude\/skills\/([^/]+)\/(.+)$/);
  if (skill) {
    const slug = skill[2] === "SKILL.md"
      ? `skills/${skill[1]}`
      : `skills/${skill[1]}/${skill[2].replace(/\.[^.]+$/, "")}`;
    return `${ctx.rootPrefix}docs/${slug}/${docSuffix}`;
  }
  // サンプルコード自体へのリンクは、内容ページではなくソースへ飛ぶ。
  // ジャンル別文書（docs/examples/配下のMarkdown）は文書ページへ飛ぶ
  if ((/^docs\/examples\/.+$/.test(file) && !file.endsWith(".md"))
    || SAMPLE_CODE_FILE_SET.has(file)) {
    return `${REPO_URL}/blob/main/${file}`;
  }
  if (/^docs\/.+\.md$/.test(file)) return `${ctx.rootPrefix}docs/${docSlug(file)}/${docSuffix}`;
  return null;
}

function guideHref(href, context) {
  return resolveHref(href, context);
}

// 関連ドキュメントの項目は、Webページとしてリンクできるものだけ残し、
// マークダウンファイル名の表示は文書のタイトルへ直す。リンクできない
// 項目は削除する（nullを返す）
function relatedDocumentItem(item, context) {
  const ctx = normalizeContext(context);
  let linked = false;
  const transformed = item.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
    if (!resolveHref(href, ctx)) return "";
    linked = true;
    const file = href.split("#")[0];
    const repoPath = /^https?:/.test(file) ? file : path.posix.normalize(path.posix.join(ctx.docDir, file));
    const phase = AI_PHASES.find((entry) => `docs/ai/${entry.doc}` === repoPath);
    const title = phase ? phase.title
      : repoPath === "docs/ai/ai-driven-app-curriculum.md" ? AI_TITLE
        : repoPath === "CLAUDE.md" ? "CLAUDE.md（恒久ルール）"
          : /^\.claude\/skills\/([^/]+)\/SKILL\.md$/.test(repoPath)
            ? `スキル：${repoPath.split("/")[2]}`
            : /^docs\/.+\.md$/.test(repoPath) ? docTitle(repoPath)
              : label.replace(/`/g, "");
    return `[${title}](${href})`;
  });
  if (!linked) return null;
  return transformed.replace(/^[・\s]+/, "").replace(/・\s*:/, ":").trim();
}

// HTMLコメント（jscpd:ignore-start/end等の目印）は画面に出さない。
// コードスパンの中のコメント記法は説明として見せるため残す。
// 元のMarkdownのタグ自体は消さない
function stripHtmlComments(text) {
  return text.split(/(`[^`]+`)/g)
    .map((part, index) => (index % 2 ? part : part.replace(/<!--[\s\S]*?-->/g, "")))
    .join("");
}

function renderInline(rawText, context) {
  const text = stripHtmlComments(rawText);
  const pattern = /`([^`]+)`|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*]+)\*|<(https?:\/\/[^>\s]+)>|<br\s*\/>/g;
  let html = "";
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    html += escapeHtml(text.slice(last, match.index));
    if (match[1] !== undefined) {
      html += `<code>${escapeHtml(match[1])}</code>`;
    } else if (match[2] !== undefined) {
      // 図（mermaidのレンダリング画像）はそのまま表示し、代替テキストを添える。
      // プレースホルダーの画像記法は文字だけ残す
      // 画像はタップでモーダル拡大表示できるようボタンで包む
      const alt = match[2].replace(/ \(rendered\)$/, "");
      html += /^https?:\/\//.test(match[3]) && !match[3].includes("<")
        ? `<button type="button" class="doc-img-btn" aria-label="${escapeHtml(alt)}を拡大表示">`
          + `<img class="doc-img" src="${escapeHtml(match[3])}" alt="${escapeHtml(alt)}" loading="lazy"></button>`
        : escapeHtml(match[2]);
    } else if (match[4] !== undefined) {
      const href = resolveHref(match[5], context);
      const label = renderInline(match[4], context);
      html += href ? `<a href="${escapeHtml(href)}">${label}</a>` : label;
    } else if (match[6] !== undefined) {
      html += `<strong>${renderInline(match[6], context)}</strong>`;
    } else if (match[7] !== undefined) {
      html += `<del>${renderInline(match[7], context)}</del>`;
    } else if (match[8] !== undefined) {
      html += `<em>${renderInline(match[8], context)}</em>`;
    } else if (match[9] !== undefined) {
      const href = resolveHref(match[9], context);
      html += href ? `<a href="${escapeHtml(href)}">${escapeHtml(match[9])}</a>` : escapeHtml(match[9]);
    } else {
      html += "<br>";
    }
    last = match.index + match[0].length;
  }
  return html + escapeHtml(text.slice(last));
}

let copyBlockCount = 0;
// プロンプトは畳み込み、表示は冒頭の数行に抑える。「全文を見る」は
// プロンプトの上に置き、開いたら頭数行のプレビューを消して全文に差し替える。
// 「コピー」ボタンはテキストボックス右上に置き、畳んだままでも全文を
// クリップボードへ入れる
function renderCopyBlock(text, hintTarget = null) {
  copyBlockCount += 1;
  const id = `copy-${copyBlockCount}`;
  const lines = text.split("\n");
  const preview = lines.slice(0, 3).join("\n") + (lines.length > 3 ? "\n…" : "");
  // 説明モーダルへの入口は「全文を見る」の隣に💡だけ置く
  const hint = hintTarget
    ? `<button type="button" class="hint-btn hint-icon" data-dialog-target="${hintTarget}" aria-label="このプロンプトの説明" title="このプロンプトの説明">💡</button>`
    : "";
  return `<div class="prompt"><div class="prompt-head"><details class="prompt-details"><summary>プロンプト全文を見る</summary></details>${hint}</div>`
    + `<div class="prompt-box"><pre class="prompt-full" id="${id}">${escapeHtml(text)}</pre>`
    + `<pre class="prompt-preview" aria-hidden="true">${escapeHtml(preview)}</pre>`
    + `<button type="button" class="btn copy-btn" data-copy="${id}">コピー</button></div></div>`;
}

// ドキュメント本文のコードは、短いものはそのまま、長いものは畳み込みで
// 数行だけ見せ、「コピー」で全文をクリップボードへ入れる
function renderCodeBlock(text, lang) {
  copyBlockCount += 1;
  const id = `copy-${copyBlockCount}`;
  const lines = text.split("\n");
  const label = lang ? `<span class="code-lang">${escapeHtml(lang)}</span>` : "";
  const button = `<button type="button" class="btn copy-btn code-copy-btn" data-copy="${id}">コピー</button>`;
  if (lines.length <= 15) {
    return `<div class="code-box">${label}${button}<pre id="${id}">${escapeHtml(text)}</pre></div>`;
  }
  const preview = lines.slice(0, 5).join("\n") + "\n…";
  return `<div class="prompt code-box">${label}`
    + `<details class="prompt-details"><summary>コード全文を見る（${lines.length}行）</summary></details>`
    + `<pre class="prompt-full" id="${id}">${escapeHtml(text)}</pre>`
    + `<pre class="prompt-preview" aria-hidden="true">${escapeHtml(preview)}</pre>${button}</div>`;
}

// ガイド文書（Markdown）を、スマホで読めるWebページの本文へ再構成する。
// ガイド本文（context === "guide"）では、トップページと重複するプロンプトの
// コードブロックを載せず、コピー先への案内だけ残す
// 表の列ごとの最小幅（em）。いちばん長いセルの文字数から決める（issue #2524）。
// 全角は1文字を1、半角は0.55と数える。上限を超える文は、列の中で折り返す。
// 列の最小幅の合計が画面より広いときは、.table-wrapの中を、横にスクロールする
const TABLE_COLUMN_MIN_EM = 4;
const TABLE_COLUMN_MAX_EM = 9;
const TABLE_COLUMN_PADDING_EM = 1.5;

function tableTextLength(markdownCell) {
  const text = markdownCell
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/[`*]/g, "");
  let length = 0;
  for (const char of text) length += char.codePointAt(0) > 0x7f ? 1 : 0.55;
  return length;
}

function tableColumnWidths(head, rows) {
  return head.map((cell, index) => {
    const longest = Math.max(tableTextLength(cell), ...rows.map((row) => tableTextLength(row[index] || "")));
    const width = Math.ceil(longest) + TABLE_COLUMN_PADDING_EM;
    return Math.min(TABLE_COLUMN_MAX_EM, Math.max(TABLE_COLUMN_MIN_EM, width));
  });
}

function renderGuideMarkdown(markdown, context, options = {}) {
  copyBlockCount = 0;
  const lines = markdown.split("\n");
  const html = [];
  let paragraph = [];
  let list = null;
  let inPromptSection = false;
  let skipPromptCollection = false;
  let inRelatedSection = false;
  let pendingRelatedHeading = null;
  let quote = false;
  const flushParagraph = () => {
    if (paragraph.length) {
      const inner = renderInline(paragraph.join(""), context);
      html.push(quote ? `<blockquote><p>${inner}</p></blockquote>` : `<p>${inner}</p>`);
    }
    paragraph = [];
    quote = false;
  };
  const flushList = () => {
    if (list) {
      const items = list.items.map((item) => {
        const check = item.checked === null ? "" : `<input type="checkbox" disabled${item.checked ? " checked" : ""}> `;
        const style = item.depth > 0 ? ` style="margin-left:${item.depth * 1.2}em"` : "";
        return `<li${style}>${check}${renderInline(item.text, context)}</li>`;
      }).join("");
      html.push(`<${list.tag}>${items}</${list.tag}>`);
    }
    list = null;
  };
  let titleSkipped = false;
  let inHtmlComment = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // HTMLコメントだけの行（複数行にわたるものも含む）は表示しない。
    // コードブロックの中は手前の分岐で消費されるため、ここには来ない
    if (inHtmlComment) {
      if (line.includes("-->")) inHtmlComment = false;
      continue;
    }
    if (/^<!--[\s\S]*-->$/.test(line.trim())) continue;
    if (line.trim().startsWith("<!--") && !line.includes("-->")) {
      inHtmlComment = true;
      continue;
    }
    // ガイド本文ではプロンプト集（説明と各フェーズの見出し）を載せない。
    // 説明はトップの💡モーダル、プロンプト自体はトップの各フェーズにある
    if (skipPromptCollection) {
      const next = line.match(/^(#{1,2})\s+/);
      if (!next) continue;
      skipPromptCollection = false;
    }
    if (line.startsWith("```")) {
      flushParagraph(); flushList();
      const lang = line.slice(3).trim().split(/\s+/)[0];
      const block = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) { block.push(lines[i]); i += 1; }
      if (context === "guide" && inPromptSection) {
        html.push(`<p class="prompt-note">プロンプトは<a href="../">ガイドのトップ</a>の各フェーズからコピーできます。</p>`);
      } else if (normalizeContext(context).type === "doc") {
        html.push(renderCodeBlock(block.join("\n"), lang));
      } else {
        html.push(renderCopyBlock(block.join("\n")));
      }
      continue;
    }
    // 畳み込み（details/summary）はそのままWebの畳み込みとして出す
    if (/^<details>\s*$/.test(line.trim())) { flushParagraph(); flushList(); html.push('<details class="doc-details">'); continue; }
    if (/^<\/details>\s*$/.test(line.trim())) { flushParagraph(); flushList(); html.push("</details>"); continue; }
    const summary = line.trim().match(/^<summary>(.*)<\/summary>$/);
    if (summary) { flushParagraph(); flushList(); html.push(`<summary>${renderInline(summary[1], context)}</summary>`); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph(); flushList();
      inPromptSection = /のプロンプト\s*$/.test(heading[2]);
      inRelatedSection = heading[2] === "関連ドキュメント";
      pendingRelatedHeading = null;
      if (context === "guide" && heading[2] === "プロンプト集") {
        skipPromptCollection = true;
        continue;
      }
      // ドキュメントページでは、文書タイトル（H1）はヒーローに出すため本文では省く
      if (options.skipTitle && !titleSkipped && heading[1].length === 1) {
        titleSkipped = true;
        continue;
      }
      const isDoc = normalizeContext(context).type === "doc";
      const level = isDoc ? Math.max(2, heading[1].length) : Math.min(heading[1].length + 1, 6);
      if (options.headings && heading[1].length >= 2 && heading[1].length <= 3) {
        options.headings.push({ level: heading[1].length, text: heading[2].replace(/[`*]/g, ""), id: headingId(heading[2]) });
      }
      const headingHtml = `<h${level} id="${escapeHtml(headingId(heading[2]))}">${renderInline(heading[2], context)}</h${level}>`;
      // 関連ドキュメントは、リンクできる項目が残る場合だけ見出しも出す
      if (inRelatedSection) pendingRelatedHeading = headingHtml;
      else html.push(headingHtml);
      continue;
    }
    if (/^\|.*\|\s*$/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) {
      flushParagraph(); flushList();
      const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      let head = cells(line);
      let rows = [];
      i += 2;
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i += 1; }
      i -= 1;
      // ガイド本文のフェーズ一覧表のプロンプト列は、Webでは飛べないため列ごと外す
      if (context === "guide") {
        const drop = head.map((cell, index) => (cell === "プロンプト" ? index : -1)).filter((index) => index >= 0);
        if (drop.length) {
          head = head.filter((_, index) => !drop.includes(index));
          rows = rows.map((row) => row.filter((_, index) => !drop.includes(index)));
        }
      }
      const widths = tableColumnWidths(head, rows);
      html.push(`<div class="table-wrap"><table><thead><tr>${head.map((cell, index) => `<th style="min-width:${widths[index]}em">${renderInline(cell, context)}</th>`).join("")}</tr></thead>`
        + `<tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell, context)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    const item = line.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/);
    if (item) {
      flushParagraph();
      const check = item[2].match(/^\[([ x])\]\s*/);
      let text = item[2].replace(/^\[[ x]\]\s*/, "");
      if (inRelatedSection) {
        text = relatedDocumentItem(text, context);
        if (!text) continue;
        if (pendingRelatedHeading) { html.push(pendingRelatedHeading); pendingRelatedHeading = null; }
      }
      const tag = /^\s*\d+\./.test(line) ? "ol" : "ul";
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push({
        text,
        depth: Math.min(3, Math.floor(item[1].length / 2)),
        checked: check ? check[1] === "x" : null,
      });
      continue;
    }
    if (/^\s{2,}\S/.test(line) && list) {
      list.items[list.items.length - 1].text += line.trim();
      continue;
    }
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    if (/^---+$/.test(line.trim())) { flushParagraph(); flushList(); html.push("<hr>"); continue; }
    flushList();
    if (/^>\s?/.test(line)) {
      if (paragraph.length && !quote) flushParagraph();
      quote = true;
      paragraph.push(line.replace(/^>\s?/, ""));
    } else {
      if (quote) flushParagraph();
      paragraph.push(line);
    }
  }
  flushParagraph(); flushList();
  return html.join("\n");
}

const AI_STYLE = `
  /* shared/ui/bootstrap-theme.css・common-theme.cssの配色と丸みを取り込む。
     Bootstrap本体はバンドル仕組みが無く、CDN読み込みは規約で避ける */
  :root { color-scheme: light dark; --app-bg: #f4f7fb; --app-fg: #213547; --surface: #fff; --accent: #2f5aa8; --accent-text: #fff; --line: color-mix(in srgb, currentColor 16%, transparent); --shadow: 0 2px 10px rgb(33 53 71 / 8%); }
  @media (prefers-color-scheme: dark) { :root { --app-bg: #121212; --app-fg: #e4e4e4; --surface: #1e1e1e; --accent: #8fb0ee; --accent-text: #0d1b33; --shadow: none; } }
  * { box-sizing: border-box; }
  button, input, select, textarea { font: inherit; }
  body { font-family: ${FONT_FAMILY}; background: var(--app-bg); color: var(--app-fg); max-width: 640px; margin: 0 auto; padding: 1rem 1rem 3rem; line-height: 1.75; overflow-wrap: anywhere; }
  .hero { background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 55%, #7fb2d9)); color: var(--accent-text); border-radius: 20px; padding: 1.6rem 1.25rem; box-shadow: var(--shadow); }
  .hero a { color: inherit; }
  /* hero内のボタンは面が--surfaceのため、heroの文字色（--accent-text）を
     継承すると同化して読めない。ガイドボタンと同じ--accentにする */
  .hero .btn { color: var(--accent); }
  .hero .btn-primary { background: var(--surface); border-color: transparent; color: var(--accent); }
  h1 { font-size: 1.9rem; line-height: 1.3; margin: 0; }
  h2 { font-size: 1.3rem; line-height: 1.4; margin: 1.8rem 0 0.5rem; }
  h3 { font-size: 1.1rem; margin: 1.4rem 0 0.4rem; }
  .lead { margin: 0.9rem 0 0; }
  main > p, main > ul, main > ol { margin: 0.7rem 0; }
  li { margin: 0.3rem 0; }
  a { color: var(--accent); text-underline-offset: 0.2em; }
  .phase { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 1.1rem; margin-top: 1rem; box-shadow: var(--shadow); }
  .phase h2 { font-size: 1.15rem; margin: 0 0 0.5rem; }
  .phase p { margin: 0.5rem 0 0; }
  .prompt-note { font-size: 0.9rem; opacity: 0.85; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; background: color-mix(in srgb, var(--accent) 10%, transparent); border-radius: 12px; padding: 0.75rem; margin: 0.35rem 0 0; font-size: 0.9rem; line-height: 1.6; }
  .prompt-box { position: relative; margin-top: 0.35rem; }
  .prompt-box pre { margin: 0; padding-top: 3.1rem; }
  .prompt-full { display: none; }
  .prompt-preview { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; opacity: 0.85; }
  .prompt:has(.prompt-details[open]) .prompt-preview { display: none; }
  .prompt:has(.prompt-details[open]) .prompt-full { display: block; }
  .prompt-head { display: flex; align-items: center; gap: 0.25rem; }
  .prompt-details summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; color: var(--accent); font-weight: bold; }
  .hint-btn.hint-icon { text-decoration: none; padding: 0.5rem; min-width: 44px; }
  code { font-size: 0.9em; background: color-mix(in srgb, currentColor 8%, transparent); border-radius: 6px; padding: 0.1em 0.35em; }
  pre code { background: none; padding: 0; }
  .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 1.2rem; border: 1px solid var(--line); border-radius: 999px; color: inherit; text-decoration: none; background: var(--surface); font: inherit; cursor: pointer; transition: transform 0.2s, opacity 0.2s; }
  .btn:active { transform: translateY(2px); }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: bold; }
  .copy-btn { position: absolute; top: 0.35rem; right: 0.35rem; padding: 0 0.9rem; }
  .table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; }
  table { border-collapse: collapse; font-size: 0.9rem; width: 100%; }
  th, td { border-bottom: 1px solid var(--line); padding: 0.45rem 0.65rem; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
  th:first-child, td:first-child { width: 34%; min-width: 7em; }
  .hint-btn { background: none; border: none; padding: 0.5rem 0; font: inherit; color: inherit; text-decoration: underline; cursor: pointer; min-height: 44px; }
  dialog.prompt-help { border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--app-fg); max-width: min(92vw, 560px); padding: 1.25rem; line-height: 1.75; }
  dialog.prompt-help::backdrop { background: rgb(0 0 0 / 45%); }
  dialog.prompt-help h2 { margin-top: 0; }
  footer { margin-top: 2rem; font-size: 0.85rem; opacity: 0.75; }
  .doc-img { max-width: 100%; height: auto; border-radius: 12px; border: 1px solid var(--line); background: var(--surface); }
  .doc-img-btn { display: block; max-width: 100%; padding: 0; margin: 0.5rem 0; border: none; background: none; cursor: zoom-in; }
  .doc-img-btn .doc-img { display: block; }
  dialog.image-modal { border: none; border-radius: 16px; background: var(--surface); color: var(--app-fg); width: 96vw; max-width: 96vw; max-height: 92dvh; padding: 0.75rem; }
  dialog.image-modal::backdrop { background: rgb(0 0 0 / 70%); }
  /* 図中の文字が読めるよう、表示幅のおおよそ2倍まで拡大し、
     はみ出す分はモーダルの中でスクロールして見る */
  /* 1本指はスクロール、2本指のピンチはスクリプトで画像幅を変える。
     ブラウザ側のピンチ拡大を許可すると競合するため許可しない */
  .image-modal-scroll { overflow: auto; max-height: calc(92dvh - 7rem); border-radius: 8px; touch-action: pan-x pan-y; }
  dialog.image-modal img { display: block; max-width: none; height: auto; border-radius: 8px; }
  dialog.image-modal p { margin: 0.6rem 0 0; font-size: 0.9rem; line-height: 1.6; }
  dialog.image-modal .btn { margin-top: 0.6rem; }
  blockquote { margin: 0.8rem 0; padding: 0.2rem 0 0.2rem 1rem; border-left: 4px solid var(--accent); opacity: 0.92; }
  hr { border: none; border-top: 1px solid var(--line); margin: 1.6rem 0; }
  .doc-details { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 0.6rem 1rem; margin: 0.8rem 0; }
  .doc-details summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; font-weight: bold; color: var(--accent); }
  .code-box { position: relative; margin: 0.8rem 0; }
  .code-box pre { padding-top: 3.1rem; }
  .code-lang { position: absolute; top: 0.75rem; left: 0.85rem; font-size: 0.75rem; opacity: 0.65; }
  .code-copy-btn { position: absolute; top: 0.35rem; right: 0.35rem; }
  .chip { display: inline-block; font-size: 0.75rem; padding: 0.1rem 0.6rem; border-radius: 999px; background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .search { width: 100%; min-height: 48px; font: inherit; padding: 0 1rem; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--app-fg); margin-top: 1rem; }
  .doc-list { list-style: none; padding: 0; margin: 0.6rem 0 0; display: grid; gap: 0.7rem; }
  .doc-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 0.95rem 1.05rem; box-shadow: var(--shadow); }
  .doc-card a { font-weight: bold; text-decoration: none; font-size: 1.02rem; }
  .doc-card p { margin: 0.3rem 0 0; font-size: 0.88rem; opacity: 0.82; }
  .doc-pager { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 2rem; }
  .bottom-link { margin-top: 2.2rem; text-align: center; }
  .breadcrumb { margin: 0 0 0.8rem; font-size: 0.85rem; }
  .breadcrumb ol { list-style: none; display: flex; flex-wrap: wrap; gap: 0.3rem; padding: 0; margin: 0; }
  .breadcrumb li + li::before { content: "›"; margin-right: 0.3rem; opacity: 0.6; }
  .breadcrumb [aria-current="page"] { font-weight: bold; }
  /* ページツリーは畳まず全枝を最初から開いて1ページに書き出す。
     フォント・文字色・面・丸み・影は開発共通コードのCSS
     （shared/ui/common-theme.css・bootstrap-theme.css）を踏襲する。
     共通フォントは 'M PLUS Rounded 1c', sans-serif、文字色は
     --app-fg（ライト #213547／ダーク #e4e4e4）で、枠線（--line）と
     同化しないようリンク・件数も含めて明示する */
  .page-tree, .page-tree ul { list-style: none; padding-left: 1.1rem; margin: 0.3rem 0; color: var(--app-fg); font-family: 'M PLUS Rounded 1c', sans-serif; }
  .page-tree { padding: 1rem 1.1rem; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow); }
  .page-tree ul { border-left: 1px solid var(--line); }
  .page-tree li { margin: 0.35rem 0; color: var(--app-fg); }
  .page-tree .tree-label { min-height: 44px; display: flex; align-items: center; gap: 0.4rem; color: var(--app-fg); }
  .page-tree a { color: var(--app-fg); font-weight: bold; }
  .page-tree .tree-count { font-size: 0.8rem; color: var(--app-fg); opacity: 0.8; }
  .page-tree .tree-path { font-size: 0.78rem; color: var(--app-fg); opacity: 0.8; }
`;

// 画像タップ時の拡大表示モーダル。各ページに1つ置き、開くときに
// 押された画像のsrcと代替テキストを差し替える
const IMAGE_MODAL = `<dialog class="image-modal" id="image-modal" aria-label="画像の拡大表示">
  <div class="image-modal-scroll"><img id="image-modal-img" alt=""></div>
  <p id="image-modal-caption"></p>
  <button type="button" class="btn" data-image-modal-close>閉じる</button>
</dialog>`;

const COPY_SCRIPT = `${IMAGE_MODAL}
<script>
document.querySelectorAll("[data-dialog-target]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById(button.dataset.dialogTarget).showModal();
  });
});
document.querySelectorAll("dialog.prompt-help").forEach((dialog) => {
  dialog.querySelector("[data-dialog-close]").addEventListener("click", () => dialog.close());
});
const imageModal = document.getElementById("image-modal");
if (imageModal) {
  const modalImg = document.getElementById("image-modal-img");
  const modalCaption = document.getElementById("image-modal-caption");
  const modalScroll = imageModal.querySelector(".image-modal-scroll");
  // ピンチズームの基準。開いた直後の幅を基準に、画面に収まる幅から
  // 基準の4倍まで調整できる
  let baseWidth = 0;
  let currentWidth = 0;
  document.querySelectorAll(".doc-img-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const img = button.querySelector("img");
      modalImg.src = img.src;
      modalImg.alt = img.alt;
      modalCaption.textContent = img.alt;
      // 文字が読める程度まで拡大する。目安は表示幅のおおよそ2倍で、
      // 元画像が大きい図は実寸に寄せて最大3倍まで広げる
      const shown = button.clientWidth || img.clientWidth;
      const natural = img.naturalWidth || shown * 2;
      baseWidth = Math.max(shown * 2, Math.min(natural, shown * 3));
      currentWidth = baseWidth;
      modalImg.style.width = currentWidth + "px";
      imageModal.showModal();
      modalScroll.scrollTo(0, 0);
    });
  });
  imageModal.querySelector("[data-image-modal-close]").addEventListener("click", () => imageModal.close());
  imageModal.addEventListener("click", (event) => {
    if (event.target === imageModal) imageModal.close();
  });
  // 2本指のピンチで画像幅を変える。指の中点を中心に拡大・縮小し、
  // 見ていた場所がずれないようスクロール位置も追随させる
  const pointers = new Map();
  let pinchStartDistance = 0;
  let pinchStartWidth = 0;
  const pointerDistance = () => {
    const points = [...pointers.values()];
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  };
  modalScroll.addEventListener("pointerdown", (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      pinchStartDistance = pointerDistance();
      pinchStartWidth = currentWidth;
    }
  });
  modalScroll.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size !== 2 || pinchStartDistance === 0) return;
    event.preventDefault();
    const points = [...pointers.values()];
    const midX = (points[0].x + points[1].x) / 2;
    const midY = (points[0].y + points[1].y) / 2;
    const rect = modalScroll.getBoundingClientRect();
    const contentX = modalScroll.scrollLeft + (midX - rect.left);
    const contentY = modalScroll.scrollTop + (midY - rect.top);
    const minWidth = Math.min(baseWidth, modalScroll.clientWidth);
    const nextWidth = Math.min(
      baseWidth * 4,
      Math.max(minWidth, pinchStartWidth * (pointerDistance() / pinchStartDistance)),
    );
    const ratio = nextWidth / currentWidth;
    currentWidth = nextWidth;
    modalImg.style.width = currentWidth + "px";
    modalScroll.scrollLeft = contentX * ratio - (midX - rect.left);
    modalScroll.scrollTop = contentY * ratio - (midY - rect.top);
  });
  const releasePointer = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStartDistance = 0;
  };
  modalScroll.addEventListener("pointerup", releasePointer);
  modalScroll.addEventListener("pointercancel", releasePointer);
  // Safariはピンチでページ自体を拡大しようとするため、モーダル内では止める
  imageModal.addEventListener("gesturestart", (event) => event.preventDefault());
  imageModal.addEventListener("gesturechange", (event) => event.preventDefault());
}
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const text = document.getElementById(button.dataset.copy).textContent;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    button.textContent = "コピーしました";
    setTimeout(() => { button.textContent = "コピー"; }, 2000);
  });
});
</script>`;

// ヘッダのパンくずリスト。最後の項目は現在ページ（リンクなし）
function renderBreadcrumb(items) {
  const lis = items.map((item, index) => (index === items.length - 1 || !item.href
    ? `<li aria-current="page">${escapeHtml(item.label)}</li>`
    : `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`)).join("");
  return `  <nav class="breadcrumb" aria-label="パンくずリスト"><ol>${lis}</ol></nav>`;
}

function renderAiPage({ title, description, body, avatarPrefix }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}｜${escapeHtml(SITE_TITLE)}</title>
<meta name="description" content="${escapeHtml(description)}">
${HAS_AVATAR ? `<link rel="icon" type="image/png" href="${avatarPrefix}${AVATAR_FILE}">
<link rel="apple-touch-icon" href="${avatarPrefix}${AVATAR_FILE}">
` : ""}${fontStylesheetLink(avatarPrefix)}
<style>${AI_STYLE}</style>
</head>
<body>
${body}
${COPY_SCRIPT}
${STANDALONE ? "" : renderUpdateNoticeScript(avatarPrefix)}
</body>
</html>
`;
}

function renderAiLandingHtml() {
  copyBlockCount = 0;
  const curriculum = loadGuideDoc("ai-driven-app-curriculum.md");
  const phases = AI_PHASES.map((phase) => {
    const notes = phase.anchor
      ? extractPromptNotes(curriculum, phase.anchor)
        .map((paragraph) => `    <p>${renderInline(paragraph, "lp")}</p>`)
        .join("\n")
      : "";
    const prompt = phase.anchor
      ? `\n      ${renderCopyBlock(extractPrompt(curriculum, phase.anchor), `prompt-help-${phase.slug}`)}`
        + `\n      <dialog class="prompt-help" id="prompt-help-${phase.slug}" aria-labelledby="prompt-help-${phase.slug}-title">`
        + `\n    <h2 id="prompt-help-${phase.slug}-title">💡 ${escapeHtml(phase.title)}のプロンプト</h2>`
        + `\n${notes}`
        + `\n    <p><button type="button" class="btn" data-dialog-close>閉じる</button></p>`
        + `\n      </dialog>`
      : "";
    return `    <section class="phase">
      <h2><a href="${phase.slug}/">${escapeHtml(phase.title)}</a></h2>
      <p>${escapeHtml(phase.summary)}</p>${prompt}
    </section>`;
  }).join("\n");
  const body = `${renderBreadcrumb([{ label: "アプリ一覧", href: "../" }, { label: AI_TITLE }])}
  <header class="hero">
    <h1>${AI_TITLE}</h1>
    <p class="lead">${AI_LEAD}<button type="button" class="hint-btn hint-icon" data-dialog-target="prompt-help" aria-label="プロンプトの使い方" title="プロンプトの使い方">💡</button></p>
    <p class="lead"><a class="btn btn-primary" href="guide/">ガイド本文を読む</a></p>
  </header>
  <dialog class="prompt-help" id="prompt-help" aria-labelledby="prompt-help-title">
    <h2 id="prompt-help-title">💡 プロンプトの使い方</h2>
    <p>各フェーズのプロンプトは、書き換えずにコピーして、Claude Code on the webへ貼って使います。必要な情報が足りなければAIから質問されるので、対話で答えてください。進める中で疑問があれば、その都度確認されます。</p>
    <p><button type="button" class="btn" data-dialog-close>閉じる</button></p>
  </dialog>
  <main>
${phases}
  </main>
  <footer>
    <p><a href="../">作ったアプリの一覧へ戻る</a></p>
    <p class="bottom-link"><a class="btn btn-primary" href="../docs/">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: AI_TITLE,
    description: "スマホだけで、AIと対話しながらアプリを開発する進め方を、フェーズ0から6までスマホで読みやすくまとめました。",
    body,
    avatarPrefix: "../",
  });
}

function renderAiGuideHtml() {
  const body = `${renderBreadcrumb([
    { label: "アプリ一覧", href: "../../" },
    { label: AI_TITLE, href: "../" },
    { label: "ガイド本文" },
  ])}
  <header class="hero">
    <h1>${AI_TITLE}</h1>
    <p class="lead"><a href="../">ガイドのトップへ戻る</a></p>
  </header>
  <main>
${renderGuideMarkdown(loadGuideDoc("ai-driven-app-curriculum.md"), "guide")}
  </main>
  <footer>
    <p><a href="../../">作ったアプリの一覧へ戻る</a></p>
    <p class="bottom-link"><a class="btn btn-primary" href="../../docs/">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({ title: AI_TITLE, description: AI_LEAD, body, avatarPrefix: "../../" });
}

function renderAiPhaseHtml(phase) {
  const body = `${renderBreadcrumb([
    { label: "アプリ一覧", href: "../../" },
    { label: AI_TITLE, href: "../" },
    { label: phase.title },
  ])}
  <header class="hero">
    <h1>${escapeHtml(phase.title)}</h1>
    <p class="lead"><a href="../">${AI_TITLE}へ戻る</a></p>
  </header>
  <main>
${renderGuideMarkdown(loadGuideDoc(phase.doc), "phase")}
  </main>
  <footer>
    <p><a href="../guide/">ガイド本文を読む</a>・<a href="../../">作ったアプリの一覧へ戻る</a></p>
    <p class="bottom-link"><a class="btn btn-primary" href="../../docs/">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({ title: `${phase.title}｜${AI_TITLE}`, description: phase.summary, body, avatarPrefix: "../../" });
}

// 開発共通ドキュメント全量のWeb再構成（issue #2311）。内容の正はdocs/配下の
// Markdown・CLAUDE.md・.claude/skills/配下で、生成時に読み取ってWebページ
// として再構成する（二重管理しない）。docs/generated/のJSONは生成データの
// ため対象外。1ページのカードは11件以下とし、ページングではなく階層構造
// （分類→小分類→文書）で分ける。長い文書はスマホ画面で4スクロール分
// 目安以下になるよう、見出し単位で分割する。3ページ以上になる文書は
// 元のMarkdownも索引＋分割ファイルへ分け、ページ一覧から直接飛べるようにする
const DOCS_TITLE = docsConfig.docsTitle || "開発共通ドキュメント";
// 文書サイトの一番上のパンくずの名前（戻り先は、文書サイトの1つ上のページ）
const HOME_LABEL = docsConfig.homeLabel || "アプリ一覧";
const PAGE_TREE_TITLE = "ページツリー";
const DOCS_MAX_CARDS = 11;
// スマホ画面4スクロール分の目安（表示行数換算）。ヒーローとパンくずの分を
// 差し引いて、本文はこの重さ以下に分割する
const DOC_PART_WEIGHT = 105;

// 分類・小分類の名前と並び。文書の割り当てと並びは、元のMarkdownの
// ディレクトリ構成（docs/<分類>/[<小分類>/]）と各索引（README.md）の
// 記載順から導出する。CLAUDE.mdとスキルはツール規約上の置き場所のため
// 移動せず、docs/skills/README.mdの索引で階層を示す
// 分類は、site/docs-site.json（dev-standards自身の設定）で定める（issue #2518）
const DOC_CATEGORIES = docsConfig.categories || [];

function walkFiles(dir, base) {
  const found = [];
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const repoPath = `${base}/${entry.name}`;
    if (entry.isDirectory()) {
      if (repoPath !== "docs/generated") found.push(...walkFiles(path.join(dir, entry.name), repoPath));
    } else {
      found.push(repoPath);
    }
  }
  return found;
}

function firstParagraph(markdown) {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/^#\s+.+$/m, "");
  const paragraph = body.split(/\n\s*\n/).map((part) => part.trim())
    .find((part) => part && !/^[#>|`-]/.test(part) && !part.startsWith("<"));
  return paragraph ? paragraph.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "").replace(/\n/g, "") : "";
}

function frontmatterField(markdown, field) {
  const match = markdown.match(new RegExp(`^---\\n[\\s\\S]*?^${field}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

function skillDoc(repoPath) {
  const markdown = repoPath.endsWith(".md")
    ? fs.readFileSync(path.join(repoRoot, repoPath), "utf-8") : "";
  const isSkill = path.posix.basename(repoPath) === "SKILL.md";
  const slug = isSkill
    ? `skills/${path.posix.basename(path.posix.dirname(repoPath))}`
    : `skills/${repoPath.replace(/^\.claude\/skills\//, "").replace(/\.[^.]+$/, "")}`;
  return {
    repoPath,
    slug,
    title: isSkill
      ? `スキル：${frontmatterField(markdown, "name") || path.posix.basename(path.posix.dirname(repoPath))}`
      : path.posix.basename(repoPath),
    description: isSkill
      ? frontmatterField(markdown, "description")
      : (markdown ? firstParagraph(markdown) : ""),
    kind: repoPath.endsWith(".md") ? "doc" : "example",
  };
}

// 索引（README.md）の箇条書きから、文書の並びと説明を読む。
// 形式は「- [`ファイル名`](相対パス): 説明」（説明は省略可）
function indexEntries(indexPath) {
  return indexSections(indexPath).flatMap((section) => section.entries);
}

// 索引（README.md）をグループ見出し（##）ごとに読む。見出しより前の
// 箇条書きはtitleがnullの先頭グループになる。1つの索引が11件を超える
// 場合は、グループ見出しで分けて小分類として扱う（文書は移動しない）
function indexSections(indexPath) {
  let markdown;
  try {
    markdown = fs.readFileSync(path.join(repoRoot, indexPath), "utf-8");
  } catch { return []; }
  const dir = path.posix.dirname(indexPath);
  const sections = [{ title: null, entries: [] }];
  for (const line of markdown.split("\n")) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      sections.push({ title: heading[1].trim(), entries: [] });
      continue;
    }
    const item = line.match(/^- \[[^\]]+\]\(([^)\s]+)\)(?::\s*(.+))?$/);
    if (!item) continue;
    sections[sections.length - 1].entries.push({
      repoPath: path.posix.normalize(path.posix.join(dir, decodeURIComponent(item[1]))),
      description: item[2] ? item[2].trim() : "",
    });
  }
  return sections.filter((section) => section.entries.length > 0);
}

function makeDoc(repoPath, description = "") {
  if (repoPath.startsWith("docs/examples/") && !repoPath.endsWith(".md")) {
    return {
      repoPath, slug: exampleSlug(repoPath), title: path.basename(repoPath),
      description, kind: "example",
    };
  }
  const rootSlug = { "SECURITY.md": "security", "THIRD_PARTY_NOTICES.md": "third-party-notices" };
  return {
    repoPath, slug: rootSlug[repoPath] || docSlug(repoPath), title: docTitle(repoPath),
    description: description || firstParagraph(readDocMarkdown(repoPath)),
    kind: "doc",
  };
}

// Markdownの表の行（| [名前](相対パス) | 説明 | ...）から、文書ごとの説明を読む。
// 相対パスは、そのMarkdownのあるディレクトリからの位置として、リポジトリ直下の位置へ直す
function tableDescriptions(relativePath) {
  const result = new Map();
  if (!relativePath) return result;
  const dir = path.posix.dirname(relativePath);
  const markdown = fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
  for (const line of markdown.split("\n")) {
    const row = line.match(/^\|\s*\[[^\]]+\]\(([^)\s#]+)\)\s*\|\s*([^|]+?)\s*\|/);
    if (!row || !row[1].endsWith(".md")) continue;
    result.set(path.posix.normalize(path.posix.join(dir, decodeURIComponent(row[1]))), row[2]);
  }
  return result;
}

function collectDocs() {
  const categories = DOC_CATEGORIES.map((node) => ({
    name: node.name,
    slug: node.slug,
    subgroups: (node.subgroups || []).map((sub) => ({
      name: sub.name, slug: sub.slug, docs: [],
    })),
    docs: [],
  }));
  const seen = new Set();
  const rest = [];
  const add = (category, subgroup, doc) => {
    if (seen.has(doc.repoPath)) return;
    seen.add(doc.repoPath);
    if (!category) { rest.push(doc); return; }
    if (subgroup) subgroup.docs.push(doc);
    category.docs.push(doc);
  };
  // 分類・小分類の索引に書かれた並びを正とする。AI駆動開発ガイド側
  // （docs/ai/）と重複する文書は、ドキュメント一覧には載せない
  for (const category of categories) {
    if (category.slug === "skills") continue;
    const groups = category.subgroups.length > 0
      ? category.subgroups.map((sub) => [sub, `docs/${category.slug}/${sub.slug}/README.md`])
      : [[null, `docs/${category.slug}/README.md`]];
    for (const [subgroup, indexPath] of groups) {
      const sections = indexSections(indexPath);
      const grouped = sections.some((section) => section.title !== null);
      if (!grouped) {
        for (const entry of sections.flatMap((section) => section.entries)) {
          if (AI_DOC_PATHS.has(entry.repoPath)) continue;
          add(category, subgroup, makeDoc(entry.repoPath, entry.description));
        }
        continue;
      }
      // グループ見出しのある索引は、見出しごとに小分類へ分ける。
      // 元の小分類は、見出しグループに置き換える
      const parentSlug = subgroup ? subgroup.slug : category.slug;
      const parentName = subgroup ? subgroup.name : null;
      // 見出しグループは、元の小分類の位置へ差し込み、設定の並びを保つ
      let position = subgroup ? category.subgroups.indexOf(subgroup) : category.subgroups.length;
      if (subgroup) category.subgroups.splice(position, 1);
      let groupIndex = 0;
      for (const section of sections) {
        groupIndex += 1;
        const name = section.title === null
          ? (parentName || category.name)
          : (parentName ? `${parentName}・${section.title}` : section.title);
        const group = { name, slug: `${parentSlug}-g${groupIndex}`, docs: [], indexPath, parentSlug };
        category.subgroups.splice(position, 0, group);
        position += 1;
        for (const entry of section.entries) {
          if (AI_DOC_PATHS.has(entry.repoPath)) continue;
          add(category, group, makeDoc(entry.repoPath, entry.description));
        }
      }
    }
  }
  // 参照側の設定: 分類ごとに、文書を並べて指定できる（階層のない文書のため。issue #2518）。
  // 説明は、descriptionsFromのMarkdownの表（| [名前](パス) | 説明 |）から読む
  if (STANDALONE) {
    const described = tableDescriptions(docsConfig.descriptionsFrom);
    for (const node of docsConfig.categories || []) {
      const category = categories.find((item) => item.slug === node.slug);
      for (const file of node.docs || []) {
        if (!fs.existsSync(path.join(repoRoot, file))) {
          throw new Error(`設定の文書が見つかりません: ${file}（分類: ${node.slug}）`);
        }
        add(category, null, makeDoc(file, described.get(file) || ""));
      }
    }
  }
  // CLAUDE.mdとスキルは、docs/skills/README.mdの小分類見出しごとに並べる
  const skillsCategory = categories.find((category) => category.slug === "skills");
  const skillsIndex = STANDALONE ? "" : fs.readFileSync(path.join(repoRoot, "docs/skills/README.md"), "utf-8");
  const sections = skillsIndex.split(/^## /m).slice(1);
  sections.forEach((section, index) => {
    const subgroup = skillsCategory.subgroups[index];
    if (!subgroup) return;
    for (const line of section.split("\n")) {
      const item = line.match(/^- \[[^\]]+\]\(([^)\s]+)\)/);
      if (!item) continue;
      const repoPath = path.posix.normalize(
        path.posix.join("docs/skills", decodeURIComponent(item[1])));
      if (repoPath === "CLAUDE.md") {
        const markdown = fs.readFileSync(path.join(repoRoot, "CLAUDE.md"), "utf-8");
        add(skillsCategory, subgroup, {
          repoPath, slug: "claude-md", title: "CLAUDE.md（恒久ルール）",
          description: firstParagraph(markdown), kind: "doc",
        });
      } else if (repoPath.startsWith(".clinerules/")) {
        const markdown = fs.readFileSync(path.join(repoRoot, repoPath), "utf-8");
        add(skillsCategory, subgroup, {
          repoPath,
          slug: `clinerules/${path.posix.basename(repoPath, ".md")}`,
          title: docTitle(repoPath),
          description: firstParagraph(markdown), kind: "doc",
        });
      } else {
        add(skillsCategory, subgroup, skillDoc(repoPath));
      }
    }
  // ラインナップに載っていないサンプルコードがあれば生成を止める（抜け漏れ防止）
  const lineup = [SAMPLE_CODE_LINEUP_PATH, ...SAMPLE_CODE_GENRE_PATHS]
    .map((file) => fs.readFileSync(path.join(repoRoot, file), "utf-8")).join("\n");
  const samplePaths = [
    ...walkFiles(path.join(repoRoot, "docs"), "docs")
      .filter((file) => file.startsWith("docs/examples/") && !file.endsWith(".md")),
    ...SAMPLE_CODE_FILES,
  ];
  const missing = samplePaths.filter((file) => !lineup.includes(`\`${file}\``));
  if (missing.length > 0) {
    throw new Error(`サンプルコードのラインナップに載っていないファイルがあります: ${missing.join(", ")}`);
  }
  });
  // 索引に無い文書も落とさない。置き場所の分類・小分類へ入れ、
  // 分類が決まらないものは「その他」へ回す
  for (const file of walkFiles(path.join(repoRoot, "docs"), "docs")) {
    if (seen.has(file) || AI_DOC_PATHS.has(file)) continue;
    if (file.startsWith("docs/ai/") || file.endsWith("/README.md")) continue;
    // サンプルコードは内容ページを作らず、ラインナップ文書で示す
    if (file.startsWith("docs/examples/") && !file.endsWith(".md")) continue;
    if (splitPartFiles(file)) continue;
    if (!file.endsWith(".md") && !file.startsWith("docs/examples/")) continue;
    const segments = file.split("/");
    const category = categories.find((node) => node.slug === segments[1]);
    const subgroup = category
      ? category.subgroups.find((sub) => sub.slug === segments[2]) : null;
    add(category && category.slug !== "skills" ? category : null,
      subgroup, makeDoc(file));
  }
  for (const file of STANDALONE ? [] : walkFiles(path.join(repoRoot, ".claude", "skills"), ".claude/skills")) {
    if (!seen.has(file)) add(null, null, skillDoc(file));
  }
  if (!STANDALONE && !seen.has("CLAUDE.md")) {
    const markdown = fs.readFileSync(path.join(repoRoot, "CLAUDE.md"), "utf-8");
    add(null, null, {
      repoPath: "CLAUDE.md", slug: "claude-md", title: "CLAUDE.md（恒久ルール）",
      description: firstParagraph(markdown), kind: "doc",
    });
  }
  // ルート直下とCline向けルールの文書も落とさない（通常は索引から入る）。
  // README.mdはハブ自体、CHANGELOG.mdは自動生成のため対象外
  for (const [repoPath, slug] of STANDALONE ? [] : [
    ["SECURITY.md", "security"],
    ["THIRD_PARTY_NOTICES.md", "third-party-notices"],
  ]) {
    if (!seen.has(repoPath)) {
      const markdown = fs.readFileSync(path.join(repoRoot, repoPath), "utf-8");
      add(null, null, {
        repoPath, slug, title: docTitle(repoPath),
        description: firstParagraph(markdown), kind: "doc",
      });
    }
  }
  for (const file of STANDALONE ? [] : walkFiles(path.join(repoRoot, ".clinerules"), ".clinerules")) {
    if (!file.endsWith(".md") || seen.has(file)) continue;
    const markdown = fs.readFileSync(path.join(repoRoot, file), "utf-8");
    add(null, null, {
      repoPath: file,
      slug: `clinerules/${path.posix.basename(file, ".md")}`,
      title: docTitle(file),
      description: firstParagraph(markdown), kind: "doc",
    });
  }
  const visible = categories.filter((category) => category.docs.length > 0);
  // 割り当ての無い文書は「その他」へ。11件を超えたら頭文字で小分類に分ける
  if (rest.length > 0) {
    const subgroups = [];
    if (rest.length > DOCS_MAX_CARDS) {
      const groups = new Map();
      for (const doc of rest) {
        const key = doc.slug.charAt(0).toUpperCase();
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(doc);
      }
      for (const [key, docs] of [...groups.entries()].sort()) {
        subgroups.push({ name: `その他（${key}）`, slug: `other-${key.toLowerCase()}`, docs });
      }
    }
    visible.push({ name: "その他", slug: "other", subgroups, docs: rest });
  }
  for (const category of visible) {
    for (const doc of category.docs) {
      doc.category = category.name;
      doc.categorySlug = category.slug;
      const sub = category.subgroups.find((item) => item.docs.includes(doc));
      doc.subcategory = sub ? sub.name : null;
      doc.subcategorySlug = sub ? sub.slug : null;
    }
  }
  const docs = visible.flatMap((category) => category.docs);
  for (const doc of docs) {
    // 分割文書は、索引だけでなく分割ファイル全体を1つの文書として扱う。
    // 見出し階層（3ページ以上）とアンカーの行き先は、全体から導出する
    const markdown = doc.kind === "doc" ? readDocMarkdown(doc.repoPath) : "";
    doc.parts = doc.kind === "doc"
      ? docParts(doc.repoPath)
      : [{ markdown: "", weight: 0, headings: [] }];
    // 分割が必要になる文書（2ページ以上）は、数値のページ送りではなく
    // 見出し階層で辿る。1ページに収まる文書だけを平坦に出す
    doc.tree = doc.parts.length >= 2 ? buildDocTree(doc.title, markdown) : null;
    doc.pages = doc.tree ? flattenDocTree(doc.tree) : null;
    doc.anchorParts = buildAnchorParts(markdown, doc.parts, doc.tree);
    DOC_ANCHOR_PARTS.set(doc.repoPath, { slug: doc.slug, anchorParts: doc.anchorParts });
    for (const partFile of splitPartFiles(doc.repoPath) || []) {
      DOC_ANCHOR_PARTS.set(partFile, { slug: doc.slug, anchorParts: doc.anchorParts });
    }
  }
  const examples = docs.filter((doc) => doc.kind === "example");
  return { categories: visible, docs, examples };
}

// スマホ表示の重さ（表示行数換算）。コードは長いものが畳み込みになるため、
// 冒頭数行分だけ数える。表は行ごとに最も長いセルの折り返しで数える
function markdownWeight(markdown) {
  let weight = 0;
  let fenceLines = null;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) {
      if (fenceLines === null) fenceLines = 0;
      else { weight += Math.min(fenceLines, 6) + 2; fenceLines = null; }
      continue;
    }
    if (fenceLines !== null) { fenceLines += 1; continue; }
    if (!line.trim()) { weight += 0.3; continue; }
    if (/^#{1,6}\s/.test(line)) { weight += 3; continue; }
    if (/^\|.*\|\s*$/.test(line)) {
      if (/^\|[\s:|-]+\|\s*$/.test(line)) continue;
      const cells = line.trim().replace(/^\||\|$/g, "").split("|");
      weight += Math.max(1, Math.ceil(Math.max(...cells.map((cell) => cell.trim().length)) / 18));
      continue;
    }
    weight += Math.max(1, Math.ceil(line.length / 36));
  }
  if (fenceLines !== null) weight += Math.min(fenceLines, 6) + 2;
  return weight;
}

function splitByHeading(markdown, level) {
  const parts = [];
  let current = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    const heading = !inFence && line.match(/^(#{1,6})\s+/);
    if (heading && heading[1].length === level && current.some((item) => item.trim())) {
      parts.push(current.join("\n"));
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.some((item) => item.trim())) parts.push(current.join("\n"));
  return parts;
}

function splitBlocks(markdown) {
  const blocks = [];
  let current = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    if (!line.trim() && !inFence && current.length) {
      blocks.push(current.join("\n"));
      current = [];
    } else if (line.trim() || inFence) {
      current.push(line);
    }
  }
  if (current.length) blocks.push(current.join("\n"));
  return blocks;
}

function splitLongBlock(block) {
  const lines = block.split("\n");
  const isTable = lines.length > 2 && /^\|.*\|\s*$/.test(lines[0])
    && /^\|[\s:|-]+\|\s*$/.test(lines[1]);
  const chunks = [];
  let current = isTable ? lines.slice(0, 2) : [];
  for (const line of lines.slice(isTable ? 2 : 0)) {
    if (current.length > (isTable ? 2 : 0)
      && markdownWeight([...current, line].join("\n")) > DOC_PART_WEIGHT) {
      chunks.push(current.join("\n"));
      current = isTable ? [...lines.slice(0, 2), line] : [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > (isTable ? 2 : 0)) chunks.push(current.join("\n"));
  return chunks;
}

// 長い文書を、見出し単位で4スクロール分目安以下のページへ分割する。
// 情報は落とさず、分割した全ページを合わせると元の文書になる
function splitDocParts(markdown) {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, "");
  let units = splitByHeading(body, 2);
  units = units.flatMap((unit) => (markdownWeight(unit) > DOC_PART_WEIGHT
    ? splitByHeading(unit, 3) : [unit]));
  units = units.flatMap((unit) => (markdownWeight(unit) > DOC_PART_WEIGHT
    ? splitBlocks(unit) : [unit]));
  units = units.flatMap((unit) => (markdownWeight(unit) > DOC_PART_WEIGHT
    ? splitLongBlock(unit) : [unit]));
  const parts = [];
  let current = [];
  let weight = 0;
  for (const unit of units) {
    const unitWeight = markdownWeight(unit);
    if (current.length && weight + unitWeight > DOC_PART_WEIGHT) {
      parts.push(current.join("\n\n"));
      current = [];
      weight = 0;
    }
    current.push(unit);
    weight += unitWeight;
  }
  if (current.length) parts.push(current.join("\n\n"));
  return parts.map((part) => makeDocPart(part));
}

function makeDocPart(markdown) {
  const headings = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    const heading = !inFence && line.match(/^(#{2,3})\s+(.*)$/);
    if (heading) {
      headings.push({
        level: heading[1].length,
        text: heading[2].replace(/[`*]/g, ""),
        id: headingId(heading[2]),
      });
    }
  }
  return { markdown, weight: markdownWeight(markdown), headings };
}


// 分割が必要になる文書は、平坦なページ送りではなく見出しの階層で
// 辿る。文書トップ→節（11件超は節グループ）→小節・葉ページとし、
// どの索引ページもカード11件以下、葉ページは4スクロール分目安以下にする
function cleanHeadingTitle(text) {
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*~]/g, "").trim();
}

function headingSections(markdown, level) {
  const units = splitByHeading(markdown, level);
  const pattern = new RegExp(`^#{${level}}\\s+(.+)$`, "m");
  let intro = "";
  const sections = [];
  for (const unit of units) {
    const heading = unit.match(pattern);
    if (!heading && sections.length === 0) intro = unit;
    else if (heading) sections.push({ title: cleanHeadingTitle(heading[1]), markdown: unit });
    else if (sections.length) sections[sections.length - 1].markdown += `\n\n${unit}`;
  }
  return { intro, sections };
}

function countHeadings(markdown, level) {
  let count = 0;
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    else if (!inFence && new RegExp(`^#{${level}}\\s+`).test(line)) count += 1;
  }
  return count;
}

function chunkTitle(markdown) {
  const heading = markdown.match(/^#{1,6}\s+(.+)$/m);
  if (heading) return cleanHeadingTitle(heading[1]);
  const lines = markdown.split("\n").map((item) => item.trim()).filter(Boolean);
  const line = lines.find((item, index) => !item.startsWith("<!--")
    && !/^\|[\s:|-]+\|$/.test(item)
    && !(item.startsWith("|") && /^\|[\s:|-]+\|$/.test(lines[index + 1] || "")));
  if (!line) return "本文";
  const code = line.match(/`([^`]+)`/);
  const text = cleanHeadingTitle(line.replace(/^[-*]\s+/, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"));
  return (code ? code[1] : text).slice(0, 56);
}

// 小さい節は、4スクロール分目安に収まる範囲でまとめて細切れを防ぐ
function mergeSmallDocChildren(children) {
  const merged = [];
  let run = [];
  let weight = 0;
  const flush = () => {
    if (run.length === 1) merged.push(run[0]);
    else if (run.length > 1) {
      merged.push({
        title: `${run[0].title} 〜 ${run[run.length - 1].title}`,
        markdown: run.map((item) => item.markdown).join("\n\n"),
        children: [],
      });
    }
    run = [];
    weight = 0;
  };
  for (const child of children) {
    const childWeight = markdownWeight(child.markdown);
    if (child.children.length > 0 || weight + childWeight > DOC_PART_WEIGHT) flush();
    if (child.children.length > 0) merged.push(child);
    else { run.push(child); weight += childWeight; }
  }
  flush();
  return merged;
}

function groupDocChildren(children) {
  if (children.length <= DOCS_MAX_CARDS) return children;
  const groupCount = Math.ceil(children.length / DOCS_MAX_CARDS);
  const size = Math.ceil(children.length / groupCount);
  const groups = [];
  for (let index = 0; index < children.length; index += size) {
    const items = children.slice(index, index + size);
    groups.push({
      title: `${items[0].title} 〜 ${items[items.length - 1].title}`,
      markdown: "",
      children: items,
      group: true,
    });
  }
  return groups;
}

function buildDocNode(title, markdown, level) {
  if (markdownWeight(markdown) <= DOC_PART_WEIGHT) {
    return { title, markdown, children: [] };
  }
  const { intro, sections } = level <= 6
    ? headingSections(markdown, level) : { intro: markdown, sections: [] };
  if (sections.length >= 2 && markdownWeight(intro) <= DOC_PART_WEIGHT) {
    return {
      title,
      markdown: intro,
      children: groupDocChildren(mergeSmallDocChildren(
        sections.map((section) => buildDocNode(section.title, section.markdown, level + 1))
      )),
    };
  }
  const chunks = splitDocParts(markdown);
  if (chunks.length <= 1) return { title, markdown, children: [] };
  return {
    title,
    markdown: "",
    children: groupDocChildren(chunks.map((chunk) => ({
      title: chunkTitle(chunk.markdown),
      markdown: chunk.markdown,
      children: [],
    }))),
  };
}

function buildDocTree(title, markdown) {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, "");
  const level = countHeadings(body, 2) >= 2 ? 2
    : countHeadings(body, 1) >= 3 ? 1
      : countHeadings(body, 3) >= 2 ? 3 : 7;
  const { intro, sections } = level <= 6
    ? headingSections(body, level) : { intro: body, sections: [] };
  let root;
  if (sections.length >= 2) {
    const children = sections.map((section) => buildDocNode(section.title, section.markdown, level + 1));
    if (markdownWeight(intro) > DOC_PART_WEIGHT) {
      children.unshift(buildDocNode("概要", intro, level + 1));
      root = { title, markdown: "", children: groupDocChildren(mergeSmallDocChildren(children)) };
    } else {
      root = { title, markdown: intro, children: groupDocChildren(mergeSmallDocChildren(children)) };
    }
  } else {
    root = buildDocNode(title, body, level);
    root.title = title;
  }
  assignDocTreePaths(root, "", []);
  return root;
}

function assignDocTreePaths(node, nodePath, trail) {
  node.path = nodePath;
  node.trail = trail;
  node.children.forEach((child, index) => {
    const segment = `${child.group ? "g" : "s"}${index + 1}/`;
    assignDocTreePaths(child, `${nodePath}${segment}`, [...trail, node]);
  });
}

function flattenDocTree(node) {
  return [node, ...node.children.flatMap((child) => flattenDocTree(child))];
}

function buildAnchorParts(markdown, parts = splitDocParts(markdown), tree = null) {
  const anchorParts = new Map();
  if (parts.length >= 2) {
    const root = tree || buildDocTree("", markdown);
    for (const node of flattenDocTree(root)) {
      let inFence = false;
      for (const line of node.markdown.split("\n")) {
        if (line.startsWith("```")) inFence = !inFence;
        const heading = !inFence && line.match(/^(#{1,6})\s+(.*)$/);
        if (heading && !anchorParts.has(headingId(heading[2]))) {
          anchorParts.set(headingId(heading[2]), node.path);
        }
      }
    }
    return anchorParts;
  }
  for (const part of parts) {
    for (const heading of part.headings) {
      if (!anchorParts.has(heading.id)) anchorParts.set(heading.id, "");
    }
  }
  return anchorParts;
}

// 検索は全件の索引データから、結果を分類・小分類ごとにまとめて全件表示する。
// 先頭だけに切り捨てたりページ送りしたりせず、分類の階層で辿れるようにする。
// 分類・小分類はそれぞれ11件以下なので、1つのまとまりも11件以下になる
function renderDocsSearchScript(collected) {
  const data = collected.docs.map((doc) => ({
    t: doc.title, d: doc.description || "",
    c: doc.subcategory ? `${doc.category}／${doc.subcategory}` : doc.category,
    s: doc.slug,
  }));
  return `<script>
(function () {
  var docs = ${JSON.stringify(data).replace(/</g, "\\u003c")};
  var input = document.getElementById("doc-search");
  var status = document.getElementById("doc-status");
  var list = document.getElementById("doc-results");
  var categories = document.getElementById("doc-categories");
  if (!input) return;
  function escapeHtml(value) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  input.addEventListener("input", function () {
    var query = input.value.trim().toLowerCase();
    if (!query) {
      list.innerHTML = "";
      status.textContent = "";
      categories.hidden = false;
      return;
    }
    var hits = docs.filter(function (doc) {
      return (doc.t + " " + doc.d + " " + doc.c).toLowerCase().indexOf(query) !== -1;
    });
    categories.hidden = true;
    status.textContent = hits.length + "件が見つかりました（分類ごとに表示）";
    var groups = [];
    hits.forEach(function (doc) {
      var group = null;
      for (var index = 0; index < groups.length; index++) {
        if (groups[index].name === doc.c) group = groups[index];
      }
      if (!group) { group = { name: doc.c, docs: [] }; groups.push(group); }
      group.docs.push(doc);
    });
    list.innerHTML = groups.map(function (group) {
      return "<section><h2>" + escapeHtml(group.name) + "（" + group.docs.length + "件）</h2>"
        + '<ul class="doc-list">' + group.docs.map(function (doc) {
          return '<li class="doc-card"><a href="' + escapeHtml(doc.s) + '/">' + escapeHtml(doc.t) + "</a>"
            + (doc.d ? "<p>" + escapeHtml(doc.d) + "</p>" : "") + "</li>";
        }).join("") + "</ul></section>";
    }).join("");
  });
})();
</script>`;
}

function docCard(doc, prefix) {
  return `      <li class="doc-card">
        <a href="${prefix}${escapeHtml(doc.slug)}/">${escapeHtml(doc.title)}</a>${doc.description ? `
        <p>${escapeHtml(doc.description)}</p>` : ""}
      </li>`;
}

// 一覧トップは分類カードだけを出し、文書は分類・小分類へ階層化する。
// どのページもカードは11件以下で、ページングはしない
function renderDocsIndexHtml(collected = collectDocs()) {
  const cards = collected.categories.map((category) => `      <li class="doc-card">
        <a href="category/${escapeHtml(category.slug)}/">${escapeHtml(category.name)}</a>
        <p>${category.docs.length}件</p>
      </li>`).join("\n");
  const body = `${renderBreadcrumb([{ label: HOME_LABEL, href: "../" }, { label: DOCS_TITLE }])}
  <header class="hero">
    <h1>${DOCS_TITLE}</h1>
    <p class="lead">${STANDALONE ? `ドキュメント全${collected.docs.length}件を、スマホで読みやすく再構成しました。` : `開発共通のドキュメント・CLAUDE.md・スキル全${collected.docs.length}件を、スマホで読みやすく再構成しました。`}</p>
    <p class="lead"><a class="btn" href="tree/">${PAGE_TREE_TITLE}</a></p>
  </header>
  <main>
    <input class="search" id="doc-search" type="search" placeholder="タイトル・説明で絞り込む" aria-label="ドキュメントを絞り込む">
    <p id="doc-status" class="prompt-note" aria-live="polite"></p>
    <div id="doc-results"></div>
    <section id="doc-categories">
    <h2>分類から探す</h2>
    <ul class="doc-list">
${cards}
    </ul>
    </section>
  </main>
  <footer>
${STANDALONE ? "" : `    <p class="bottom-link"><a class="btn btn-primary" href="../ai/">かんたんAI駆動開発ガイド</a></p>
`}  </footer>
${renderDocsSearchScript(collected)}`;
  return renderAiPage({
    title: DOCS_TITLE,
    description: STANDALONE
      ? `${DOCS_TITLE}を、スマホで読みやすく再構成した一覧です。`
      : "開発共通のドキュメント・CLAUDE.md・スキル全量を、スマホで読みやすく再構成した一覧です。",
    body,
    avatarPrefix: "../",
  });
}

// 分類ページ。小分類がある分類は小分類カード、無い分類は文書カードを出す
function renderDocsCategoryHtml(category) {
  const cards = category.subgroups.length > 0
    ? category.subgroups.map((sub) => `      <li class="doc-card">
        <a href="${escapeHtml(sub.slug)}/">${escapeHtml(sub.name)}</a>
        <p>${sub.docs.length}件</p>
      </li>`).join("\n")
    : category.docs.map((doc) => docCard(doc, "../../")).join("\n");
  const body = `${renderBreadcrumb([
    { label: HOME_LABEL, href: "../../../" },
    { label: DOCS_TITLE, href: "../../" },
    { label: category.name },
  ])}
  <header class="hero">
    <h1>${escapeHtml(category.name)}</h1>
    <p class="lead">${category.docs.length}件</p>
  </header>
  <main>
    <ul class="doc-list">
${cards}
    </ul>
  </main>
  <footer>
    <p class="bottom-link"><a class="btn btn-primary" href="../../">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: `${category.name}｜${DOCS_TITLE}`,
    description: `${category.name}のドキュメント一覧です。`,
    body,
    avatarPrefix: "../../../",
  });
}

// 小分類ページ。文書カードは11件以下
function renderDocsSubcategoryHtml(category, subcategory) {
  const cards = subcategory.docs.map((doc) => docCard(doc, "../../../")).join("\n");
  const body = `${renderBreadcrumb([
    { label: HOME_LABEL, href: "../../../../" },
    { label: DOCS_TITLE, href: "../../../" },
    { label: category.name, href: "../" },
    { label: subcategory.name },
  ])}
  <header class="hero">
    <h1>${escapeHtml(subcategory.name)}</h1>
    <p class="lead">${escapeHtml(category.name)}・${subcategory.docs.length}件</p>
  </header>
  <main>
    <ul class="doc-list">
${cards}
    </ul>
  </main>
  <footer>
    <p class="bottom-link"><a class="btn btn-primary" href="../../../">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: `${subcategory.name}｜${category.name}｜${DOCS_TITLE}`,
    description: `${category.name}・${subcategory.name}のドキュメント一覧です。`,
    body,
    avatarPrefix: "../../../../",
  });
}

function docContext(doc, nodePath = "") {
  const depth = doc.slug.split("/").length + 1
    + nodePath.split("/").filter(Boolean).length;
  return {
    type: "doc",
    docDir: path.posix.dirname(doc.repoPath),
    rootPrefix: "../".repeat(depth),
    anchorParts: doc.anchorParts,
    currentPath: nodePath,
  };
}

function docNodeCards(node) {
  if (node.children.length === 0) return "";
  const cards = node.children.map((child) => {
    const segment = child.path.slice(node.path.length);
    const description = child.children.length > 0
      ? `${child.children.length}件`
      : firstParagraph(child.markdown).slice(0, 90);
    return `      <li class="doc-card">
        <a href="${escapeHtml(segment)}">${escapeHtml(child.title)}</a>${description ? `
        <p>${escapeHtml(description)}</p>` : ""}
      </li>`;
  }).join("\n");
  return `    <h2>この${node.path ? "節" : "文書"}の構成</h2>
    <ul class="doc-list">
${cards}
    </ul>
`;
}

// 分割が必要になる文書は、見出し階層の索引から辿る。数値のページ送りは
// 出さず、パンくずで上位へ戻れるようにする
function renderDocTreeHtml(doc, collected, nodeOrPath = "") {
  const node = typeof nodeOrPath === "object" && nodeOrPath !== null
    ? nodeOrPath
    : doc.pages.find((item) => item.path === nodeOrPath) || doc.tree;
  const context = docContext(doc, node.path);
  const rootPrefix = context.rootPrefix;
  const depth = node.path.split("/").filter(Boolean).length;
  const ancestorHref = (ancestor) => {
    const ancestorDepth = ancestor.path.split("/").filter(Boolean).length;
    return "../".repeat(depth - ancestorDepth) || "./";
  };
  const content = node.markdown
    ? renderGuideMarkdown(node.markdown, context, { skipTitle: node.path === "" })
    : "";
  const ordered = collected.docs;
  const index = ordered.findIndex((item) => item.repoPath === doc.repoPath);
  const docLink = (item, label) => item
    ? `<a class="btn" href="${rootPrefix}docs/${escapeHtml(item.slug)}/">${label}：${escapeHtml(item.title)}</a>` : "";
  const parent = node.trail[node.trail.length - 1];
  const nav = node.path === ""
    ? `${docLink(ordered[index - 1], "前へ")}${docLink(ordered[index + 1], "次へ")}`
    : `<a class="btn" href="../">上位の構成へ戻る：${escapeHtml(parent.title)}</a>`;
  const body = `${renderBreadcrumb([
    { label: HOME_LABEL, href: rootPrefix },
    { label: DOCS_TITLE, href: `${rootPrefix}docs/` },
    { label: doc.category, href: `${rootPrefix}docs/category/${doc.categorySlug}/` },
    ...(doc.subcategory
      ? [{ label: doc.subcategory, href: `${rootPrefix}docs/category/${doc.categorySlug}/${doc.subcategorySlug}/` }]
      : []),
    ...(node.path === ""
      ? [{ label: doc.title }]
      : [
        { label: doc.title, href: ancestorHref(doc.tree) },
        ...node.trail.slice(1).map((ancestor) => ({
          label: ancestor.title, href: ancestorHref(ancestor),
        })),
        { label: node.title },
      ]),
  ])}
  <header class="hero">
    <p><span class="chip">${escapeHtml(doc.subcategory || doc.category)}</span></p>
    <h1>${escapeHtml(node.title)}</h1>
    <p class="lead"><a href="${rootPrefix}docs/">ドキュメント一覧へ戻る</a></p>
  </header>
  <main>
${content}${docNodeCards(node)}    <nav class="doc-pager" aria-label="ドキュメント内の移動">${nav}</nav>
  </main>
  <footer>
    <p class="bottom-link"><a class="btn btn-primary" href="${rootPrefix}docs/">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: node.path === "" ? `${doc.title}｜${DOCS_TITLE}` : `${node.title}｜${doc.title}｜${DOCS_TITLE}`,
    description: firstParagraph(node.markdown) || doc.description || doc.title,
    body,
    avatarPrefix: rootPrefix,
  });
}

// 1ページに収まる文書だけを平坦に出す。分割が必要な文書は階層側で出す
function renderDocHtml(doc, collected = collectDocs(), nodePath = "") {
  if (doc.tree) return renderDocTreeHtml(doc, collected, nodePath);
  const context = docContext(doc);
  const rootPrefix = context.rootPrefix;
  const headings = [];
  const content = renderGuideMarkdown(doc.parts[0].markdown, context, { skipTitle: true, headings });
  const allHeadings = doc.parts[0].headings;
  const toc = allHeadings.length > 1
    ? `    <details class="doc-details"><summary>目次</summary><ul>${allHeadings.map((heading) =>
      `<li${heading.level === 3 ? ' style="margin-left:1.2em"' : ""}><a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}</a></li>`
    ).join("")}</ul></details>\n`
    : "";
  const ordered = collected.docs;
  const index = ordered.findIndex((item) => item.repoPath === doc.repoPath);
  const docLink = (item, label) => item
    ? `<a class="btn" href="${rootPrefix}docs/${escapeHtml(item.slug)}/">${label}：${escapeHtml(item.title)}</a>` : "";
  const prev = docLink(ordered[index - 1], "前へ");
  const next = docLink(ordered[index + 1], "次へ");
  const body = `${renderBreadcrumb([
    { label: HOME_LABEL, href: rootPrefix },
    { label: DOCS_TITLE, href: `${rootPrefix}docs/` },
    { label: doc.category, href: `${rootPrefix}docs/category/${doc.categorySlug}/` },
    ...(doc.subcategory
      ? [{ label: doc.subcategory, href: `${rootPrefix}docs/category/${doc.categorySlug}/${doc.subcategorySlug}/` }]
      : []),
    { label: doc.title },
  ])}
  <header class="hero">
    <p><span class="chip">${escapeHtml(doc.subcategory || doc.category)}</span></p>
    <h1>${escapeHtml(doc.title)}</h1>
    <p class="lead"><a href="${rootPrefix}docs/">ドキュメント一覧へ戻る</a></p>
  </header>
  <main>
${toc}${content}
    <nav class="doc-pager" aria-label="前後のドキュメント">${prev}${next}</nav>
  </main>
  <footer>
    <p class="bottom-link"><a class="btn btn-primary" href="${rootPrefix}docs/">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: `${doc.title}｜${DOCS_TITLE}`,
    description: doc.description || firstParagraph(doc.parts[0].markdown),
    body,
    avatarPrefix: rootPrefix,
  });
}

function renderExampleHtml(example) {
  const text = fs.readFileSync(path.join(repoRoot, example.repoPath), "utf-8");
  copyBlockCount = 0;
  const lang = path.extname(example.repoPath).slice(1);
  const rootPrefix = docContext(example).rootPrefix;
  const body = `${renderBreadcrumb([
    { label: HOME_LABEL, href: rootPrefix },
    { label: DOCS_TITLE, href: `${rootPrefix}docs/` },
    { label: example.category, href: `${rootPrefix}docs/category/${example.categorySlug}/` },
    ...(example.subcategory
      ? [{ label: example.subcategory, href: `${rootPrefix}docs/category/${example.categorySlug}/${example.subcategorySlug}/` }]
      : []),
    { label: example.title },
  ])}
  <header class="hero">
    <p><span class="chip">${escapeHtml(example.subcategory || example.category)}</span></p>
    <h1>${escapeHtml(example.title)}</h1>
    <p class="lead"><a href="${rootPrefix}docs/">ドキュメント一覧へ戻る</a></p>
  </header>
  <main>
${renderCodeBlock(text.replace(/\n$/, ""), lang)}
  </main>
  <footer>
    <p class="bottom-link"><a class="btn btn-primary" href="${rootPrefix}docs/">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: `${example.title}｜${DOCS_TITLE}`,
    description: `${example.title}のサンプルコードです。`,
    body,
    avatarPrefix: rootPrefix,
  });
}

// ページツリー（issue #2311）。開発共通ドキュメントのトップから辿り、
// その配下だけを表現する。ページ名は出さず、分類・小分類の階層と
// 件数だけを、生成時の実構成（collectDocsの結果）から組み立てるため、
// 二重管理にならない
function buildPageTree(collected = collectDocs()) {
  return collected.categories.map((category) => ({
    title: category.name,
    href: `../category/${category.slug}/`,
    note: `${category.docs.length}件`,
    children: category.subgroups.length > 0
      ? category.subgroups.map((sub) => ({
        title: sub.name,
        href: `../category/${category.slug}/${sub.slug}/`,
        note: `${sub.docs.length}件`,
        children: [],
      }))
      : [],
  }));
}

function renderPageTreeNode(node) {
  const label = (node.href
    ? `<a href="${escapeHtml(node.href)}">${escapeHtml(node.title)}</a>`
    : escapeHtml(node.title))
    + (node.note ? ` <span class="tree-count">${escapeHtml(node.note)}</span>` : "");
  // 畳み込みは使わず、全枝を最初から開いたツリーとして書き出す
  if (node.children.length === 0) return `<li><span class="tree-label">${label}</span></li>`;
  return `<li><span class="tree-label">${label}</span>`
    + `<ul>${node.children.map(renderPageTreeNode).join("")}</ul></li>`;
}

function renderPageTreeHtml(collected = collectDocs()) {
  const tree = buildPageTree(collected);
  const body = `${renderBreadcrumb([
    { label: HOME_LABEL, href: "../../" },
    { label: DOCS_TITLE, href: "../" },
    { label: PAGE_TREE_TITLE },
  ])}
  <header class="hero">
    <h1>${PAGE_TREE_TITLE}</h1>
  </header>
  <main>
    <ul class="page-tree">${tree.map(renderPageTreeNode).join("")}</ul>
  </main>
  <footer>
    <p class="bottom-link"><a class="btn btn-primary" href="../">開発共通ドキュメント一覧</a></p>
  </footer>`;
  return renderAiPage({
    title: `${PAGE_TREE_TITLE}｜${DOCS_TITLE}`,
    description: "開発共通ドキュメント配下の階層を、ページ名を除いて生成時の実構成からまとめた一覧です。",
    body,
    avatarPrefix: "../../",
  });
}

// URLを<script>内へJSON文字列として埋めるため、「</script>」で要素を閉じられないよう
// 「<」はUnicodeエスケープする（href・meta側はescapeHtmlで引用符まで落とす）
function renderRedirectHtml(app) {
  const url = escapeHtml(app.url);
  const name = escapeHtml(app.name);
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=${url}">
<title>${name}へ移動します</title>
${fontStylesheetLink("../../")}
<style>body { font-family: ${FONT_FAMILY}; }</style>
<script>location.replace(${JSON.stringify(app.url).replace(/</g, "\\u003c")});</script>
</head>
<body>
  <p>${name}へ移動しています。自動的に移動しない場合は<a href="${url}">こちらをクリック</a>してください。</p>
</body>
</html>
`;
}

// 引用した概要の記号で、表の列や行が崩れないようにする
function escapeTableCell(value) {
  return String(value).replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|");
}

// 引用した概要は、他リポジトリの文言で書き換えられない。コード表記（逐語の引用）にして、
// 本リポジトリの文章規約（textlint）の対象と区別する。手書きの説明は地の文のまま検査を受ける
function renderReadmeDescription(app) {
  if (!app.isQuoted) return app.description;
  return app.description.includes("`") ? `\`\` ${app.description} \`\`` : `\`${app.description}\``;
}

// README.md「参照側アプリ一覧」のマーカー間へ差し込む本体（用途ごとの表＋注記）
function renderReadmeAppsSection(groups) {
  const header = "| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |\n|---|---|---|";
  const tables = groups
    .map((group) => {
      const rows = group.apps.map((app) => {
        const lock = app.loginRequired ? "🔒 " : "";
        const nameCell = escapeTableCell(app.description ? `${app.name}（${renderReadmeDescription(app)}）` : app.name);
        const linkCell = `${lock}[${shortenUrl(app.url)}](${app.url})`;
        const repoLabel = app.repoUrl.replace(/^https:\/\/github\.com\//, "").replace(/\/$/, "");
        const repoCell = `[${repoLabel}](${app.repoUrl})`;
        return `| ${nameCell} | ${linkCell} | ${repoCell} |`;
      });
      return [`### ${group.name}\n`, header, ...rows].join("\n");
    })
    .join("\n\n");

  const notes = groups
    .flatMap((group) => group.apps)
    .filter((app) => app.note)
    .map((app) => `- **${app.name}**: ${app.note}`)
    .join("\n");

  const hubNote = "ハブページ（[bamiyanapp.github.io/dev-standards](https://bamiyanapp.github.io/dev-standards/)）からも同じ一覧・各アプリへのリダイレクト用ショートカット（`/go/<id>/`）にアクセスできる。";

  return [tables, notes && `### 注記\n\n${notes}`, hubNote].filter(Boolean).join("\n\n");
}

function replaceReadmeSection(readmeContent, groups) {
  const startIndex = readmeContent.indexOf(README_START_MARKER);
  const endIndex = readmeContent.indexOf(README_END_MARKER);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(
      `README.mdに${README_START_MARKER}〜${README_END_MARKER}のマーカーが見つかりません`
    );
  }
  const before = readmeContent.slice(0, startIndex + README_START_MARKER.length);
  const after = readmeContent.slice(endIndex);
  const section = renderReadmeAppsSection(groups);
  return `${before}\n${section}\n${after}`;
}

// 文書サイト（dist/docs/）のHTMLを書き出す。dev-standardsのmain()と、参照側向けの
// build-docs-site.jsが共有する（issue #2518）
function writeDocsSite(distDir, collected = collectDocs()) {
  const docsDir = path.join(distDir, "docs");
  fs.mkdirSync(docsDir, { recursive: true });
  fs.writeFileSync(path.join(docsDir, "index.html"), renderDocsIndexHtml(collected));
  for (const category of collected.categories) {
    const categoryDir = path.join(docsDir, "category", category.slug);
    fs.mkdirSync(categoryDir, { recursive: true });
    fs.writeFileSync(path.join(categoryDir, "index.html"), renderDocsCategoryHtml(category));
    // グループ見出しで分けた元の小分類のURLは、分類ページで受ける
    for (const parentSlug of new Set(category.subgroups.map((sub) => sub.parentSlug).filter(Boolean))) {
      if (parentSlug === category.slug) continue;
      if (category.subgroups.some((sub) => sub.slug === parentSlug)) continue;
      const aliasDir = path.join(categoryDir, parentSlug);
      fs.mkdirSync(aliasDir, { recursive: true });
      fs.writeFileSync(path.join(aliasDir, "index.html"), renderDocsCategoryHtml(category));
    }
    for (const subcategory of category.subgroups) {
      const subcategoryDir = path.join(categoryDir, subcategory.slug);
      fs.mkdirSync(subcategoryDir, { recursive: true });
      fs.writeFileSync(
        path.join(subcategoryDir, "index.html"),
        renderDocsSubcategoryHtml(category, subcategory)
      );
    }
  }
  for (const doc of collected.docs) {
    const docDir = path.join(docsDir, doc.slug);
    fs.mkdirSync(docDir, { recursive: true });
    if (doc.kind === "example") {
      fs.writeFileSync(path.join(docDir, "index.html"), renderExampleHtml(doc));
    } else if (doc.tree) {
      for (const node of doc.pages) {
        const nodeDir = path.join(docDir, node.path);
        fs.mkdirSync(nodeDir, { recursive: true });
        fs.writeFileSync(path.join(nodeDir, "index.html"), renderDocHtml(doc, collected, node.path));
      }
    } else {
      fs.writeFileSync(path.join(docDir, "index.html"), renderDocHtml(doc, collected));
    }
  }
  const treeDir = path.join(docsDir, "tree");
  fs.mkdirSync(treeDir, { recursive: true });
  fs.writeFileSync(path.join(treeDir, "index.html"), renderPageTreeHtml(collected));
  return collected;
}

function main() {
  const apps = loadApps();
  const groups = loadGroups();
  const distDir = path.join(siteRoot, "dist");

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, "version.json"), `${JSON.stringify({ version: SITE_VERSION })}\n`);
  fs.writeFileSync(path.join(distDir, "apps.json"), `${JSON.stringify(buildPublicApps(groups, loadTechs()), null, 2)}\n`);
  fs.writeFileSync(path.join(distDir, "index.html"), renderIndexHtml(groups, loadTechGroups()));
  const aiDir = path.join(distDir, "ai");
  fs.mkdirSync(aiDir, { recursive: true });
  fs.writeFileSync(path.join(aiDir, "index.html"), renderAiLandingHtml());
  const guideDir = path.join(aiDir, "guide");
  fs.mkdirSync(guideDir, { recursive: true });
  fs.writeFileSync(path.join(guideDir, "index.html"), renderAiGuideHtml());
  for (const phase of AI_PHASES) {
    const phaseDir = path.join(aiDir, phase.slug);
    fs.mkdirSync(phaseDir, { recursive: true });
    fs.writeFileSync(path.join(phaseDir, "index.html"), renderAiPhaseHtml(phase));
  }
  const collected = collectDocs();
  writeDocsSite(distDir, collected);
  fs.cpSync(path.join(siteRoot, "icons"), path.join(distDir, "icons"), { recursive: true });
  fs.copyFileSync(path.join(siteRoot, AVATAR_FILE), path.join(distDir, AVATAR_FILE));
  copyOgImage(distDir);
  copyFontAssets(distDir);
  copyQrLibrary(distDir);

  for (const app of apps) {
    const goDir = path.join(distDir, "go", app.id);
    fs.mkdirSync(goDir, { recursive: true });
    fs.writeFileSync(path.join(goDir, "index.html"), renderRedirectHtml(app));
  }

  const readmePath = path.join(repoRoot, "README.md");
  const readmeContent = fs.readFileSync(readmePath, "utf-8");
  fs.writeFileSync(readmePath, replaceReadmeSection(readmeContent, groups));

  console.log(`site/dist/ とREADME.mdを${apps.length}件のアプリ情報と${collected.docs.length}件のドキュメントで生成しました`);
}

if (require.main === module) {
  main();
}

module.exports = {
  loadApps,
  loadTechs,
  loadTechGroups,
  sortApps,
  groupApps,
  buildPublicApps,
  loadGroups,
  renderIndexHtml,
  renderShareScript,
  copyQrLibrary,
  QR_SCRIPT_FILE,
  renderOgpMeta,
  ogImageUrl,
  copyOgImage,
  OG_IMAGE_FILE,
  OG_IMAGE_WIDTH,
  OG_IMAGE_HEIGHT,
  HUB_URL,
  renderAiLandingHtml,
  renderAiGuideHtml,
  renderAiPhaseHtml,
  collectDocs,
  writeDocsSite,
  docsConfig,
  renderDocsIndexHtml,
  renderDocsCategoryHtml,
  renderDocsSubcategoryHtml,
  renderBreadcrumb,
  DOCS_MAX_CARDS,
  DOC_PART_WEIGHT,
  splitDocParts,
  buildDocTree,
  flattenDocTree,
  markdownWeight,
  renderDocHtml,
  renderGuideMarkdown,
  tableColumnWidths,
  renderExampleHtml,
  buildPageTree,
  renderPageTreeHtml,
  PAGE_TREE_TITLE,
  DOCS_TITLE,
  AI_TITLE,
  AI_PHASES,
  renderRedirectHtml,
  renderReadmeAppsSection,
  replaceReadmeSection,
  shortenUrl,
  parseHash,
  formatHash,
  MAX_TECH_TAGS,
  AVATAR_FILE,
  GITHUB_PROFILE_URL,
  FONT_STYLESHEET,
  SITE_VERSION,
  UPDATE_CHECK_INTERVAL_MS,
  renderUpdateNoticeScript,
  copyFontAssets,
  README_START_MARKER,
  README_END_MARKER,
};
