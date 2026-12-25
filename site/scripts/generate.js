#!/usr/bin/env node
"use strict";

// site/apps.json（単一ソース）から、ハブページ（dist/index.html）・アプリごとの
// リダイレクトページ（dist/go/<id>/index.html）・AI駆動開発のランディングページ
// （dist/ai/index.html、issue #2293）・README.mdの「参照側アプリ一覧」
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

const siteRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(siteRoot, "..");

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

// ハブページの名前・紹介・1ページの件数。名前は、ここだけを直せば差し替えられる（issue #2120）
const SITE_TITLE = "bamiyanapp Works";
const SITE_SUBTITLE = "作ったアプリの一覧";
const SITE_LEAD = "暮らし・学び・遊びのための、小さなアプリを作っています。";
// アバター画像（GitHubアカウントの公開アイコンを、リポジトリに保存したもの）。ヘッダー・ファビコン・ホーム画面アイコンに使う
const AVATAR_FILE = "avatar.png";
const PAGE_SIZE = 9;
const MAX_TECH_TAGS = 6;

// 以下の4関数は、ブラウザへそのまま埋め込む（Function#toString）。外の変数に頼らず、単体で動くように書く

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

// URLのハッシュから、選んだ用途・区分・技術・ページを読む。形式は「#c=play&g=infra&t=dynamodb&p=2」（gとtは任意）。
// 以前の「#play-2」も読む。分からない値は、「すべて」の1ページ目に戻す。
function parseHash(hash, categoryIds, techIds, groupOfTech) {
  var fallback = { category: "all", group: "", tech: "", page: 1 };
  var text = (hash || "").replace(/^#/, "");
  var category;
  var group = "";
  var tech = "";
  var page;
  var legacy = /^([a-z0-9]+)(?:-([0-9]+))?$/.exec(text);
  if (text.indexOf("=") !== -1) {
    var params = new URLSearchParams(text);
    category = params.get("c") || "all";
    group = params.get("g") || "";
    tech = params.get("t") || "";
    page = parseInt(params.get("p"), 10);
  } else if (legacy) {
    category = legacy[1];
    page = legacy[2] ? parseInt(legacy[2], 10) : 1;
  } else {
    return fallback;
  }
  if (category !== "all" && categoryIds.indexOf(category) === -1) return fallback;
  var picked = resolveFilter(group, tech, techIds, groupOfTech);
  return { category: category, group: picked.group, tech: picked.tech, page: page >= 1 ? page : 1 };
}

function formatHash(category, tech, page, group) {
  return "#c=" + category + (group ? "&g=" + group : "") + (tech ? "&t=" + tech : "") + (page > 1 ? "&p=" + page : "");
}

// 件数・ページ・1ページの件数から、表示する範囲を求める。範囲外のページは、端に寄せる
function paginate(total, page, size) {
  var pageCount = Math.max(1, Math.ceil(total / size));
  var current = Math.min(Math.max(1, page), pageCount);
  var start = (current - 1) * size;
  return { page: current, pageCount: pageCount, start: start, end: Math.min(total, start + size) };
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
          ${renderIcon(app)}
          <div class="app-text">
            <span class="app-category">${escapeHtml(app.categoryName)}</span>
            <h2 class="app-name">${lock}${escapeHtml(app.name)}</h2>
            <p class="app-description">${escapeHtml(app.description)}</p>
          </div>
        </div>${renderTechTags(app)}
        <div class="app-actions">
          <a class="btn btn-primary" href="${escapeHtml(app.url)}">開く</a>
          <a class="btn" href="${escapeHtml(app.repoUrl)}">ソース</a>
        </div>
        <div class="app-meta">
          <span class="app-url">${escapeHtml(shortenUrl(app.url))}</span>
          <span class="app-shortcut">ショートカット: <code>${escapeHtml(`go/${app.id}/`)}</code></span>
        </div>
      </li>`;
}

// ブラウザで、用途・技術の絞り込みとページ送りを足す。JavaScriptが使えないときは、全件がそのまま見える
function renderClientScript() {
  const helpers = [resolveFilter, parseHash, formatHash, paginate].map((fn) => fn.toString()).join("\n");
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
  var size = parseInt(list.getAttribute("data-page-size"), 10) || ${PAGE_SIZE};
  var cards = Array.prototype.slice.call(list.children);
  cards.forEach(function (card) {
    card.techIds = (card.getAttribute("data-tech") || "").split(" ").filter(Boolean);
    card.groupIds = card.techIds.map(function (id) { return groupOfTech[id]; }).filter(Boolean);
  });
  var tabs = document.getElementById("tabs");
  var filter = document.getElementById("tech-filter");
  var summary = document.getElementById("tech-summary");
  var chips = document.getElementById("tech-chips");
  var pager = document.getElementById("pager");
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
  function inactive(label) {
    var span = document.createElement("span");
    span.className = "disabled";
    span.setAttribute("aria-disabled", "true");
    span.textContent = label;
    return span;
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
    groupBox.appendChild(link("指定なし", formatHash(state.category, "", 1, ""), !state.group, "true"));
    groups.forEach(function (group) {
      var count = inScope.filter(function (card) { return hasGroup(card, group.id); }).length;
      if (count === 0 && group.id !== state.group) return;
      groupBox.appendChild(link(group.name + "（" + count + "）", formatHash(state.category, "", 1, group.id), group.id === state.group, "true"));
    });
    // 技術の行
    chips.appendChild(link("技術：指定なし", formatHash(state.category, "", 1, state.group), !state.tech, "true"));
    var current = "";
    var box = null;
    techs.forEach(function (tech) {
      if (state.group && tech.group !== state.group) return;
      var count = inScope.filter(function (card) { return hasTech(card, tech.id); }).length;
      if (count === 0 && tech.id !== state.tech) return;
      if (tech.group !== current || !box) {
        current = tech.group;
        box = chipBox(groupName(current));
      }
      box.appendChild(link(tech.name + "（" + count + "）", formatHash(state.category, tech.id, 1, state.group), tech.id === state.tech, "true"));
    });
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
    var view = paginate(visible.length, state.page, size);
    cards.forEach(function (card) { card.hidden = true; });
    visible.slice(view.start, view.end).forEach(function (card) { card.hidden = false; });
    clear(tabs);
    var total = cards.filter(function (card) { return matches(card, state); }).length;
    tabs.appendChild(link("すべて（" + total + "）", formatHash("all", state.tech, 1, state.group), state.category === "all", "true"));
    categories.forEach(function (category) {
      var count = cards.filter(function (card) { return inCategory(card, category.id) && matches(card, state); }).length;
      tabs.appendChild(link(category.name + "（" + count + "）", formatHash(category.id, state.tech, 1, state.group), state.category === category.id, "true"));
    });
    renderChips(state, inScope);
    Array.prototype.forEach.call(list.querySelectorAll("[data-tech-tag]"), function (tag) {
      tag.setAttribute("aria-pressed", tag.getAttribute("data-tech-tag") === state.tech ? "true" : "false");
    });
    clear(pager);
    pager.hidden = view.pageCount <= 1;
    if (view.pageCount > 1) {
      pager.appendChild(view.page > 1 ? link("前へ", formatHash(state.category, state.tech, view.page - 1, state.group)) : inactive("前へ"));
      for (var number = 1; number <= view.pageCount; number++) {
        pager.appendChild(link(String(number), formatHash(state.category, state.tech, number, state.group), number === view.page, "page"));
      }
      pager.appendChild(view.page < view.pageCount ? link("次へ", formatHash(state.category, state.tech, view.page + 1, state.group)) : inactive("次へ"));
    }
    var prefix = state.tech ? techName(state.tech) + "を使うアプリ：" : state.group ? groupName(state.group) + "の技術を使うアプリ：" : "";
    status.textContent = prefix + visible.length + "件中 " + (visible.length === 0 ? 0 : view.start + 1) + "〜" + view.end + "件を表示";
    if (scroll && typeof controls.scrollIntoView === "function") controls.scrollIntoView();
  }
  function pickTag(tag) {
    var state = current();
    var id = tag.getAttribute("data-tech-tag");
    // 区分を選んでいるときは、その区分の技術のタグを選ぶ間だけ、区分を保つ
    var keep = state.group && (id === state.tech || groupOfTech[id] === state.group) ? state.group : "";
    location.hash = formatHash(state.category, id === state.tech ? "" : id, 1, keep);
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

function renderIndexHtml(groups, techGroups = []) {
  // 全体も、用途ごとも、コミット数の多い順（用途のタブの中は、この並びから絞る）
  const cards = sortApps(groups.flatMap((group) => group.apps.map((app) => ({ ...app, categoryName: group.name }))));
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
<link rel="icon" type="image/png" href="${AVATAR_FILE}">
<link rel="apple-touch-icon" href="${AVATAR_FILE}">
<style>
  :root { color-scheme: light dark; --accent: #2f5aa8; --accent-text: #fff; --line: color-mix(in srgb, currentColor 20%, transparent); }
  @media (prefers-color-scheme: dark) { :root { --accent: #8fb0ee; --accent-text: #0d1b33; } }
  [hidden] { display: none !important; }
  body {
    font-family: system-ui, -apple-system, "Hiragino Sans", sans-serif;
    max-width: 640px;
    margin: 0 auto;
    padding: 1.5rem 1rem 3rem;
    line-height: 1.6;
  }
  .hero { padding: 1.5rem 0 1rem; }
  .hero-head { display: flex; align-items: center; gap: 1rem; }
  .avatar { flex: none; width: 72px; height: 72px; border-radius: 50%; object-fit: cover; border: 2px solid var(--line); }
  h1 { font-size: 1.9rem; line-height: 1.2; margin: 0; }
  .subtitle { margin: 0.35rem 0 0; font-size: 1.05rem; opacity: 0.8; }
  .lead { margin: 0.9rem 0 0; }
  .note { font-size: 0.85rem; opacity: 0.7; margin: 0.5rem 0 0; }
  ul { list-style: none; padding: 0; margin: 0; }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1.25rem 0 0.5rem; }
  .tabs a, .pager a, .pager .disabled, .tech-chips a {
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
  .tabs a[aria-current], .pager a[aria-current], .tech-chips a[aria-current] { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: bold; }
  .tech-filter { margin: 0.25rem 0 0.5rem; }
  .tech-filter summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
  .tech-chips { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-bottom: 0.5rem; }
  .chip-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; width: 100%; }
  .chip-group-name { width: 100%; font-size: 0.75rem; opacity: 0.65; }
  .pager { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; margin: 1.25rem 0 0; }
  .pager .disabled { opacity: 0.4; }
  .status { font-size: 0.85rem; opacity: 0.7; margin: 0.25rem 0 0.75rem; }
  .apps { display: grid; gap: 1rem; }
  .app-card { border: 1px solid var(--line); border-radius: 14px; padding: 1rem; }
  .app-head { display: flex; align-items: flex-start; gap: 0.85rem; }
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
  .app-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.85rem; }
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
    margin-top: 0.75rem;
    padding-top: 0.6rem;
    border-top: 1px dashed var(--line);
    font-size: 0.8rem;
    opacity: 0.7;
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    overflow-wrap: anywhere;
  }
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
      <img class="avatar" src="${AVATAR_FILE}" alt="${escapeHtml(SITE_TITLE)}のアイコン" width="72" height="72">
      <div>
        <h1>${escapeHtml(SITE_TITLE)}</h1>
        <p class="subtitle">${escapeHtml(SITE_SUBTITLE)}</p>
      </div>
    </div>
    <p class="lead">${escapeHtml(SITE_LEAD)}</p>
    <p class="note">🔒はログインが必要なアプリです。</p>
    <p class="lead"><a class="btn btn-primary" href="ai/">かんたんAI駆動開発ガイド</a></p>
  </header>
  <nav id="controls" aria-label="用途と技術で絞り込む" data-categories="${escapeHtml(JSON.stringify(categories))}" data-techs="${escapeHtml(JSON.stringify(techFacets))}" data-groups="${escapeHtml(JSON.stringify(groupFacets))}" hidden>
    <div id="tabs" class="tabs"></div>
    <details id="tech-filter" class="tech-filter">
      <summary id="tech-summary">区分・技術で絞り込む</summary>
      <div id="tech-chips" class="tech-chips"></div>
    </details>
  </nav>
  <p id="status" class="status" aria-live="polite"></p>
  <ul id="apps" class="apps" data-page-size="${PAGE_SIZE}">${cards.map(renderCard).join("\n")}
  </ul>
  <nav id="pager" class="pager" aria-label="ページ送り" hidden></nav>
  <footer>
    <p>このページは<code>site/apps.json</code>から自動生成されています（<a href="https://github.com/bamiyanapp/dev-standards">bamiyanapp/dev-standards</a>）。</p>
  </footer>
<script>
${renderClientScript()}
</script>
</body>
</html>
`;
}

// かんたんAI駆動開発ガイド（issue #2293）。内容の正は
// docs/ai-driven-app-curriculum.mdと各フェーズの文書で、生成時に読み取って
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
  { slug: "phase6", title: "フェーズ6：イシューの自動消化", summary: "イシューを自動で着手できる形に整え、着手フラグを付けて消化します。", doc: "ai-driven-app-phase6-auto-pickup.md", anchor: "フェーズ6のプロンプト" },
];

function loadGuideDoc(doc) {
  return fs.readFileSync(path.join(repoRoot, "docs", doc), "utf-8");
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

function headingId(text) {
  return text.replace(/[`*]/g, "").trim().replace(/\s+/g, "-");
}

// 文書へのリンクを、このサイト内のページへ置き換える。対応するページが無い
// 文書やGitHubへのリンクは、リンクにせず文字だけ残す（GitHubへ飛ばない）
function guideHref(href, context) {
  if (href.startsWith("#")) return href;
  if (/^https?:\/\//.test(href)) {
    return /^https?:\/\/([^/]*\.)?github\.com\//.test(href) ? null : href;
  }
  const [file, anchor] = href.split("#");
  const base = path.basename(file);
  const prefix = context === "lp" ? "" : "../";
  let target = null;
  if (base === "ai-driven-app-curriculum.md") target = `${prefix}guide/`;
  const phase = AI_PHASES.find((item) => item.doc === base);
  if (phase) target = `${prefix}${phase.slug}/`;
  if (!target) return null;
  return anchor ? `${target}#${encodeURIComponent(anchor)}` : target;
}

// 関連ドキュメントの項目は、Webページとしてリンクできるものだけ残し、
// マークダウンファイル名の表示は適切なタイトルへ直す。リンクできない
// 項目は削除する（nullを返す）
function relatedDocumentItem(item, context) {
  let linked = false;
  let titled = false;
  const transformed = item.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
    if (!guideHref(href, context)) return "";
    linked = true;
    const base = path.basename(href.split("#")[0]);
    const phase = AI_PHASES.find((entry) => entry.doc === base);
    const title = phase ? phase.title
      : base === "ai-driven-app-curriculum.md" ? AI_TITLE
        : label.replace(/`/g, "");
    if (phase || base === "ai-driven-app-curriculum.md") titled = true;
    return `[${title}](${href})`;
  });
  if (!linked) return null;
  const cleaned = transformed.replace(/^[・\s]+/, "").replace(/・\s*:/, ":").trim();
  // タイトル自体が内容を表す場合は、重なる説明を付けない
  return titled ? cleaned.replace(/:\s*.*$/, "") : cleaned;
}

function renderInline(text, context) {
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g;
  let html = "";
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    html += escapeHtml(text.slice(last, match.index));
    if (match[1] !== undefined) {
      const href = guideHref(match[2], context);
      const label = renderInline(match[1], context);
      html += href ? `<a href="${escapeHtml(href)}">${label}</a>` : label;
    } else if (match[3] !== undefined) {
      html += `<code>${escapeHtml(match[3])}</code>`;
    } else {
      html += `<strong>${escapeHtml(match[4])}</strong>`;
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
function renderCopyBlock(text) {
  copyBlockCount += 1;
  const id = `copy-${copyBlockCount}`;
  const lines = text.split("\n");
  const preview = lines.slice(0, 3).join("\n") + (lines.length > 3 ? "\n…" : "");
  return `<div class="prompt"><details class="prompt-details"><summary>プロンプト全文を見る</summary></details>`
    + `<div class="prompt-box"><pre class="prompt-full" id="${id}">${escapeHtml(text)}</pre>`
    + `<pre class="prompt-preview" aria-hidden="true">${escapeHtml(preview)}</pre>`
    + `<button type="button" class="btn copy-btn" data-copy="${id}">コピー</button></div></div>`;
}

// ガイド文書（Markdown）を、スマホで読めるWebページの本文へ再構成する。
// ガイド本文（context === "guide"）では、トップページと重複するプロンプトの
// コードブロックを載せず、コピー先への案内だけ残す
function renderGuideMarkdown(markdown, context) {
  copyBlockCount = 0;
  const lines = markdown.split("\n");
  const html = [];
  let paragraph = [];
  let list = null;
  let inPromptSection = false;
  let skipPromptCollection = false;
  let inRelatedSection = false;
  let pendingRelatedHeading = null;
  const flushParagraph = () => {
    if (paragraph.length) html.push(`<p>${renderInline(paragraph.join(""), context)}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) html.push(`<${list.tag}>${list.items.map((item) => `<li>${renderInline(item, context)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // ガイド本文ではプロンプト集（説明と各フェーズの見出し）を載せない。
    // 説明はトップの💡モーダル、プロンプト自体はトップの各フェーズにある
    if (skipPromptCollection) {
      const next = line.match(/^(#{1,2})\s+/);
      if (!next) continue;
      skipPromptCollection = false;
    }
    if (line.startsWith("```")) {
      flushParagraph(); flushList();
      const block = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) { block.push(lines[i]); i += 1; }
      if (context === "guide" && inPromptSection) {
        html.push(`<p class="prompt-note">プロンプトは<a href="../">ガイドのトップ</a>の各フェーズからコピーできます。</p>`);
      } else {
        html.push(renderCopyBlock(block.join("\n")));
      }
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushParagraph(); flushList();
      inPromptSection = /のプロンプト\s*$/.test(heading[2]);
      inRelatedSection = heading[2] === "関連ドキュメント";
      pendingRelatedHeading = null;
      if (context === "guide" && heading[2] === "プロンプト集") {
        skipPromptCollection = true;
        continue;
      }
      const level = Math.min(heading[1].length + 1, 4);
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
      html.push(`<div class="table-wrap"><table><thead><tr>${head.map((cell) => `<th>${renderInline(cell, context)}</th>`).join("")}</tr></thead>`
        + `<tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell, context)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    const item = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (item) {
      flushParagraph();
      let text = item[1].replace(/^\[[ x]\]\s*/, "");
      if (inRelatedSection) {
        text = relatedDocumentItem(text, context);
        if (!text) continue;
        if (pendingRelatedHeading) { html.push(pendingRelatedHeading); pendingRelatedHeading = null; }
      }
      const tag = /^\s*\d+\./.test(line) ? "ol" : "ul";
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push(text);
      continue;
    }
    if (/^\s{2,}\S/.test(line) && list) {
      list.items[list.items.length - 1] += line.trim();
      continue;
    }
    if (!line.trim() || /^---+$/.test(line.trim())) { flushParagraph(); flushList(); continue; }
    flushList();
    paragraph.push(line.replace(/^>\s?/, ""));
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
  body { font-family: "M PLUS Rounded 1c", system-ui, -apple-system, "Hiragino Sans", sans-serif; background: var(--app-bg); color: var(--app-fg); max-width: 640px; margin: 0 auto; padding: 1rem 1rem 3rem; line-height: 1.75; overflow-wrap: anywhere; }
  .hero { background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 55%, #7fb2d9)); color: var(--accent-text); border-radius: 20px; padding: 1.6rem 1.25rem; box-shadow: var(--shadow); }
  .hero a { color: inherit; }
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
  .prompt-details summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; color: var(--accent); font-weight: bold; }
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
`;

const COPY_SCRIPT = `<script>
document.querySelectorAll("[data-dialog-target]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById(button.dataset.dialogTarget).showModal();
  });
});
document.querySelectorAll("dialog.prompt-help").forEach((dialog) => {
  dialog.querySelector("[data-dialog-close]").addEventListener("click", () => dialog.close());
});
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

function renderAiPage({ title, description, body, avatarPrefix }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}｜${escapeHtml(SITE_TITLE)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="icon" type="image/png" href="${avatarPrefix}${AVATAR_FILE}">
<link rel="apple-touch-icon" href="${avatarPrefix}${AVATAR_FILE}">
<style>${AI_STYLE}</style>
</head>
<body>
${body}
${COPY_SCRIPT}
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
      ? `\n      ${renderCopyBlock(extractPrompt(curriculum, phase.anchor))}`
        + `\n      <p><button type="button" class="hint-btn" data-dialog-target="prompt-help-${phase.slug}">💡 このプロンプトの説明</button></p>`
        + `\n      <dialog class="prompt-help" id="prompt-help-${phase.slug}" aria-labelledby="prompt-help-${phase.slug}-title">`
        + `\n    <h2 id="prompt-help-${phase.slug}-title">💡 ${escapeHtml(phase.title)}のプロンプト</h2>`
        + `\n${notes}`
        + `\n    <p><button type="button" class="btn" data-dialog-close>閉じる</button></p>`
        + `\n      </dialog>`
      : "";
    return `    <section class="phase">
      <h2>${escapeHtml(phase.title)}</h2>
      <p>${escapeHtml(phase.summary)}</p>${prompt}
      <p class="phase-links"><a href="${phase.slug}/">このフェーズの詳細を読む</a></p>
    </section>`;
  }).join("\n");
  const body = `  <header class="hero">
    <h1>${AI_TITLE}</h1>
    <p class="lead">${AI_LEAD}</p>
    <p class="lead"><a class="btn btn-primary" href="guide/">ガイド本文を読む</a></p>
    <p class="lead"><button type="button" class="hint-btn" data-dialog-target="prompt-help">💡 プロンプトの使い方</button></p>
  </header>
  <dialog class="prompt-help" id="prompt-help" aria-labelledby="prompt-help-title">
    <h2 id="prompt-help-title">💡 プロンプトの使い方</h2>
    <p>各フェーズのプロンプトをコピーして、Claude Code on the webへ貼って使います。〈 〉の部分は、アプリに合わせて書き換えてください。</p>
    <p><button type="button" class="btn" data-dialog-close>閉じる</button></p>
  </dialog>
  <main>
${phases}
  </main>
  <footer>
    <p><a href="../">作ったアプリの一覧へ戻る</a></p>
  </footer>`;
  return renderAiPage({
    title: AI_TITLE,
    description: "スマホだけで、AIと対話しながらアプリを開発する進め方を、フェーズ0から6までスマホで読みやすくまとめました。",
    body,
    avatarPrefix: "../",
  });
}

function renderAiGuideHtml() {
  const body = `  <header class="hero">
    <h1>${AI_TITLE}</h1>
    <p class="lead"><a href="../">ガイドのトップへ戻る</a></p>
  </header>
  <main>
${renderGuideMarkdown(loadGuideDoc("ai-driven-app-curriculum.md"), "guide")}
  </main>
  <footer>
    <p><a href="../../">作ったアプリの一覧へ戻る</a></p>
  </footer>`;
  return renderAiPage({ title: AI_TITLE, description: AI_LEAD, body, avatarPrefix: "../../" });
}

function renderAiPhaseHtml(phase) {
  const body = `  <header class="hero">
    <h1>${escapeHtml(phase.title)}</h1>
    <p class="lead"><a href="../">${AI_TITLE}へ戻る</a></p>
  </header>
  <main>
${renderGuideMarkdown(loadGuideDoc(phase.doc), "phase")}
  </main>
  <footer>
    <p><a href="../guide/">ガイド本文を読む</a>・<a href="../../">作ったアプリの一覧へ戻る</a></p>
  </footer>`;
  return renderAiPage({ title: `${phase.title}｜${AI_TITLE}`, description: phase.summary, body, avatarPrefix: "../../" });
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

function main() {
  const apps = loadApps();
  const groups = loadGroups();
  const distDir = path.join(siteRoot, "dist");

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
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
  fs.cpSync(path.join(siteRoot, "icons"), path.join(distDir, "icons"), { recursive: true });
  fs.copyFileSync(path.join(siteRoot, AVATAR_FILE), path.join(distDir, AVATAR_FILE));

  for (const app of apps) {
    const goDir = path.join(distDir, "go", app.id);
    fs.mkdirSync(goDir, { recursive: true });
    fs.writeFileSync(path.join(goDir, "index.html"), renderRedirectHtml(app));
  }

  const readmePath = path.join(repoRoot, "README.md");
  const readmeContent = fs.readFileSync(readmePath, "utf-8");
  fs.writeFileSync(readmePath, replaceReadmeSection(readmeContent, groups));

  console.log(`site/dist/ とREADME.mdを${apps.length}件のアプリ情報で生成しました`);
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
  loadGroups,
  renderIndexHtml,
  renderAiLandingHtml,
  renderAiGuideHtml,
  renderAiPhaseHtml,
  AI_TITLE,
  AI_PHASES,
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
};
