#!/usr/bin/env node
"use strict";

// site/apps.json（単一ソース）から、ハブページ（dist/index.html）・アプリごとの
// リダイレクトページ（dist/go/<id>/index.html）・README.mdの「参照側アプリ一覧」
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
// 取得前の新しいアプリ（fetched.jsonに載っていない）も、同じ扱いにする
function groupApps({ categories, apps }, fetchedApps = {}) {
  const known = new Set(categories.map((category) => category.id));
  const unknown = apps.filter((app) => !known.has(app.category));
  if (unknown.length > 0) {
    throw new Error(`apps.jsonのcategoryが不正です: ${unknown.map((app) => app.id).join(", ")}`);
  }
  const merged = apps.map((app) => {
    const fetched = fetchedApps[app.id];
    return {
      ...app,
      description: fetched?.description || app.description,
      isQuoted: Boolean(fetched?.description),
      icon: fetched?.icon || null,
    };
  });
  return categories
    .map((category) => ({ ...category, apps: merged.filter((app) => app.category === category.id) }))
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

function renderCard(app) {
  const lock = app.loginRequired ? '<span class="lock" title="ログインが必要です">🔒</span> ' : "";
  return `
      <li class="app-card">
        <a class="app-link" href="${escapeHtml(app.url)}">
          ${renderIcon(app)}
          <span class="app-text">
            <span class="app-name">${lock}${escapeHtml(app.name)}</span>
            <span class="app-description">${escapeHtml(app.description)}</span>
          </span>
        </a>
        <div class="app-meta">
          <span class="app-url">${escapeHtml(shortenUrl(app.url))}</span>
          <span class="app-shortcut">ショートカット: <code>${escapeHtml(`go/${app.id}/`)}</code></span>
          <a class="app-repo" href="${escapeHtml(app.repoUrl)}">GitHub</a>
        </div>
      </li>`;
}

function renderIndexHtml(groups) {
  const sections = groups
    .map(
      (group) => `  <section aria-labelledby="category-${escapeHtml(group.id)}">
    <h2 id="category-${escapeHtml(group.id)}">${escapeHtml(group.name)}</h2>
    <ul>${group.apps.map(renderCard).join("\n")}
    </ul>
  </section>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>dev-standards アプリ一覧</title>
<style>
  :root { color-scheme: light dark; }
  body {
    font-family: system-ui, -apple-system, "Hiragino Sans", sans-serif;
    max-width: 640px;
    margin: 0 auto;
    padding: 1.5rem 1rem 3rem;
    line-height: 1.6;
  }
  h1 { font-size: 1.4rem; }
  h2 { font-size: 1.15rem; margin: 2rem 0 0; }
  ul { list-style: none; padding: 0; margin: 0.75rem 0 0; }
  .app-card {
    border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
    border-radius: 12px;
    padding: 1rem;
    margin-bottom: 1rem;
  }
  .app-link { display: flex; align-items: flex-start; gap: 0.85rem; text-decoration: none; color: inherit; }
  .app-icon { flex: none; width: 56px; height: 56px; border-radius: 12px; object-fit: contain; }
  .app-icon-initial {
    display: flex;
    align-items: center;
    justify-content: center;
    background: #3b5b8c;
    color: #fff;
    font-size: 1.6rem;
    font-weight: bold;
  }
  .app-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .app-name { display: block; font-weight: bold; font-size: 1.1rem; }
  .app-description { display: block; font-size: 0.9rem; opacity: 0.75; margin-top: 0.15rem; }
  .app-meta {
    margin-top: 0.6rem;
    padding-top: 0.6rem;
    border-top: 1px dashed color-mix(in srgb, currentColor 20%, transparent);
    font-size: 0.8rem;
    opacity: 0.75;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    overflow-wrap: anywhere;
  }
  .app-repo { color: inherit; }
  code { font-size: 0.85em; }
  .lock { font-size: 0.9em; }
  footer { margin-top: 2rem; font-size: 0.8rem; opacity: 0.6; }
</style>
</head>
<body>
  <h1>参照側アプリ一覧</h1>
  <p>dev-standardsを参照している各アプリへのリンク集です。🔒はログインが必要なアプリです。</p>
${sections}
  <footer>
    <p>このページは<code>site/apps.json</code>から自動生成されています（<a href="https://github.com/bamiyanapp/dev-standards">bamiyanapp/dev-standards</a>）。</p>
  </footer>
</body>
</html>
`;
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
  fs.writeFileSync(path.join(distDir, "index.html"), renderIndexHtml(groups));
  fs.cpSync(path.join(siteRoot, "icons"), path.join(distDir, "icons"), { recursive: true });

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
  groupApps,
  loadGroups,
  renderIndexHtml,
  renderRedirectHtml,
  renderReadmeAppsSection,
  replaceReadmeSection,
  shortenUrl,
  README_START_MARKER,
  README_END_MARKER,
};
