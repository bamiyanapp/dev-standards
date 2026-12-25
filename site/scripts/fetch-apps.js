#!/usr/bin/env node
"use strict";

// 各アプリの概要とアイコンを site/fetched.json と site/icons/ へ保存する（issue #2045）。
// 手動で動かし、結果はコミットする。概要は apps.json の手書きを優先し、無い場合だけ
// GitHubの説明・READMEから引用する。
//
// 画面の生成（generate.js）をネットワーク非依存に保つため、取得はこのスクリプトだけが行う。
// 非公開リポジトリの説明文言は公開ページへ載せないため、公開と確認できたリポジトリからだけ引用する。

const fs = require("fs");
const path = require("path");
const { loadApps } = require("./generate.js");

const siteRoot = path.resolve(__dirname, "..");
const TIMEOUT_MS = 30000;
// ハブページは一覧で全件を読み込むため、1件が重すぎるアイコンは次の候補へ回す
const MAX_ICON_BYTES = 200 * 1024;
// 宣言が無い・宣言先が404のページでも見つけられるよう、慣例の置き場所も試す
const WELL_KNOWN_ICONS = ["apple-touch-icon.png", "favicon.ico", "favicon.png"];
// 雛形のままのREADMEは、アプリの説明ではないため引用しない
const TEMPLATE_README = /bootstrapp.*Create React App|Create React App.*ブートストラップ/i;

function stripInlineMarkdown(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\*\*|__|`/g, "")
    .trim();
}

// 見出し・バッジ・表・箇条書き・引用・コードを飛ばし、最初の地の文を返す。無ければnull
function extractFirstParagraph(markdown) {
  const blocks = markdown
    .replace(/\r\n/g, "\n")
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, "")
    .replace(/^#{1,6}\s.*$/gm, "\n")
    .replace(/^.+\n(=+|-+)[ \t]*$/gm, "\n")
    .split(/\n\s*\n/);
  for (const block of blocks) {
    if (/^\s*([-*+]\s|\d+[.)]\s|[|>]|-{3,}|\*{3,})/.test(block.replace(/^\n+/, ""))) continue;
    const text = block
      .split("\n")
      .map((line) => stripInlineMarkdown(line.replace(/\\$/, "")))
      .filter(Boolean)
      // 英単語どうしの改行だけ空白でつなぐ（日本語の途中に空白を入れない）
      .reduce((joined, line) => {
        const needsSpace = /[\x21-\x7e]$/.test(joined) && /^[\x21-\x7e]/.test(line);
        return joined + (needsSpace ? " " : "") + line;
      }, "");
    if (text) return text;
  }
  return null;
}

function parseAttributes(tag) {
  const attributes = {};
  for (const match of tag.matchAll(/([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    attributes[match[1].toLowerCase()] = (match[2] ?? match[3] ?? match[4]).replace(/&amp;/g, "&");
  }
  return attributes;
}

// 試す順に並べたアイコンのURL。apple-touch-icon → favicon → 慣例の置き場所
function findIconCandidates(html, pageUrl) {
  const groups = { apple: [], favicon: [] };
  for (const [tag] of html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<link\b[^>]*>/gi)) {
    const { rel = "", href, sizes = "" } = parseAttributes(tag);
    if (!href) continue;
    const rels = rel.toLowerCase().split(/\s+/);
    const group = rels.some((value) => value.startsWith("apple-touch-icon"))
      ? groups.apple
      : rels.includes("icon") && groups.favicon;
    if (group) group.push({ href, size: Number.parseInt(sizes, 10) || 0 });
  }
  const bySizeDesc = (a, b) => b.size - a.size;
  const hrefs = [
    ...groups.apple.sort(bySizeDesc).map(({ href }) => href),
    ...groups.favicon.sort(bySizeDesc).map(({ href }) => href),
    ...WELL_KNOWN_ICONS,
  ];
  const urls = hrefs
    .filter((href) => URL.canParse(href, pageUrl))
    .map((href) => new URL(href, pageUrl))
    .filter((url) => url.protocol === "https:");
  return [...new Set(urls.map((url) => url.href))];
}

// 拡張子やContent-Typeではなく中身で判定する。SPAは存在しないパスにも200でHTMLを返すため。
// SVGは同一オリジンで直接開くとscriptが動きうるため、取り込まない
function detectImageExtension(buffer) {
  const ascii = (start, end) => buffer.toString("latin1", start, end);
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (ascii(0, 3) === "\xff\xd8\xff") return "jpg";
  if (ascii(0, 4) === "\x00\x00\x01\x00") return "ico";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(0, 4) === "GIF8") return "gif";
  return null;
}

// 「無い」と言える応答だけnullを返し、それ以外の失敗（認証・レート制限・障害）は例外にする。
// 一時的な失敗を「無い」と取り違えると、引用済みの結果を消してしまうため
async function request(url, { fetchImpl, headers, missing = [404, 410] }) {
  const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (response.ok) return response;
  if (missing.includes(response.status)) return null;
  throw new Error(`${url} の取得に失敗しました（${response.status}）`);
}

async function fetchDescription(app, { fetchImpl, token }) {
  const manual = { description: null, descriptionSource: "manual" };
  // apps.jsonに手書きの説明があるアプリは、それを正本として引用しない。
  // 生成側（generate.js）が apps.json の description をそのまま表示する
  if (app.description?.trim()) return manual;
  const repoPath = new URL(app.repoUrl).pathname.replace(/^\/|\/$/g, "");
  const apiUrl = `https://api.github.com/repos/${repoPath}`;
  const authorization = token ? { Authorization: `Bearer ${token}` } : {};

  const repoResponse = await request(apiUrl, {
    fetchImpl,
    headers: { Accept: "application/vnd.github+json", ...authorization },
  });
  const repo = repoResponse && (await repoResponse.json());
  if (!repo || repo.private !== false) return manual;

  const about = repo.description?.trim();
  if (about) return { description: about, descriptionSource: "github" };

  const readmeResponse = await request(`${apiUrl}/readme`, {
    fetchImpl,
    headers: { Accept: "application/vnd.github.raw+json", ...authorization },
  });
  const paragraph = readmeResponse && extractFirstParagraph(await readmeResponse.text());
  if (paragraph && !TEMPLATE_README.test(paragraph)) {
    return { description: paragraph, descriptionSource: "readme" };
  }
  return manual;
}

async function fetchIcon(app, { fetchImpl }) {
  const page = await request(app.url, { fetchImpl });
  if (!page) return null;
  for (const url of findIconCandidates(await page.text(), page.url || app.url)) {
    // S3 + CloudFrontは、無いファイルに403を返す構成がある
    const response = await request(url, { fetchImpl, missing: [403, 404, 410] });
    if (!response) continue;
    const buffer = Buffer.from(await response.arrayBuffer());
    const extension = detectImageExtension(buffer);
    if (extension && buffer.length <= MAX_ICON_BYTES) return { url, extension, buffer };
  }
  return null;
}

// 戻り値のfilesは、アイコンのファイル名→中身。取得に失敗したアプリは前回の結果を保つ
async function fetchAll(apps, previous, options) {
  const records = {};
  const files = new Map();
  const errors = [];
  for (const app of apps) {
    try {
      const description = await fetchDescription(app, options);
      // noIcon: リンク先がGitHubなどの汎用のページで、そのサイトのアイコンを拾ってしまうアプリは、取得しない
      const icon = app.noIcon ? null : await fetchIcon(app, options);
      const fileName = icon && `${app.id}.${icon.extension}`;
      if (icon) files.set(fileName, icon.buffer);
      records[app.id] = { ...description, icon: fileName, iconSource: icon && icon.url };
    } catch (error) {
      errors.push(`${app.id}: ${error.message}`);
      if (previous[app.id]) records[app.id] = previous[app.id];
    }
  }
  return { records, files, errors };
}

function save(root, { records, files }) {
  const iconsDir = path.join(root, "icons");
  fs.mkdirSync(iconsDir, { recursive: true });
  for (const [fileName, buffer] of files) fs.writeFileSync(path.join(iconsDir, fileName), buffer);
  const used = new Set(Object.values(records).map((record) => record.icon));
  for (const fileName of fs.readdirSync(iconsDir)) {
    if (!used.has(fileName)) fs.rmSync(path.join(iconsDir, fileName));
  }
  fs.writeFileSync(path.join(root, "fetched.json"), `${JSON.stringify({ apps: records }, null, 2)}\n`);
}

async function main() {
  const fetchedPath = path.join(siteRoot, "fetched.json");
  const previous = fs.existsSync(fetchedPath) ? JSON.parse(fs.readFileSync(fetchedPath, "utf-8")).apps : {};
  const result = await fetchAll(loadApps(), previous, {
    fetchImpl: fetch,
    token: process.env.GH_TOKEN || process.env.GITHUB_TOKEN,
  });
  save(siteRoot, result);
  for (const [id, record] of Object.entries(result.records)) {
    console.log(`${id}: 概要=${record.descriptionSource} アイコン=${record.iconSource || "頭文字"}`);
  }
  if (result.errors.length > 0) {
    console.error(`取得に失敗したアプリは、前回の結果を保ちました:\n${result.errors.join("\n")}`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  extractFirstParagraph,
  findIconCandidates,
  detectImageExtension,
  fetchAll,
  save,
};
