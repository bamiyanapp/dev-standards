"use strict";

// site/scripts/fetch-apps.js（issue #2045）の引用の優先順位・非公開リポジトリの扱い・
// アイコンの選び方を、ネットワークを使わずに固定する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  extractFirstParagraph,
  findIconCandidates,
  detectImageExtension,
  fetchAll,
  save,
} = require("../site/scripts/fetch-apps.js");

const PNG = Buffer.from("89504e470d0a1a0a00", "hex");
const REPO_API = "https://api.github.com/repos/o/r";
const PAGE = "https://app.example/x/";
const app = { id: "a", url: PAGE, repoUrl: "https://github.com/o/r" };

// routesに無いURLは404を返す。呼ばれたURLとヘッダーをcallsへ残す
function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, { headers }) => {
    calls.push({ url, headers });
    const body = routes[url];
    if (typeof body === "number") return new Response("", { status: body });
    if (body === undefined) return new Response("not found", { status: 404 });
    return new Response(Buffer.isBuffer(body) || typeof body === "string" ? body : JSON.stringify(body));
  };
  return { fetchImpl, calls };
}

async function fetchOne(routes, options = {}) {
  const { fetchImpl, calls } = fakeFetch({ [PAGE]: "<html></html>", ...routes });
  const result = await fetchAll([app], options.previous || {}, { fetchImpl, token: options.token });
  return { ...result, record: result.records.a, calls };
}

test("概要は GitHubの説明 → README → 手書き の順に選び、引用元を残す", async () => {
  const about = await fetchOne({ [REPO_API]: { private: false, description: "説明" }, [`${REPO_API}/readme`]: "本文" });
  assert.deepEqual([about.record.description, about.record.descriptionSource], ["説明", "github"]);

  const readme = await fetchOne({ [REPO_API]: { private: false, description: null }, [`${REPO_API}/readme`]: "# 題\n\n本文" });
  assert.deepEqual([readme.record.description, readme.record.descriptionSource], ["本文", "readme"]);

  const manual = await fetchOne({ [REPO_API]: { private: false, description: "" } });
  assert.deepEqual([manual.record.description, manual.record.descriptionSource], [null, "manual"]);
});

test("apps.jsonに手書きの説明がある場合は引用せず、GitHub APIも読みに行かない", async () => {
  const { fetchImpl, calls } = fakeFetch({
    [PAGE]: "<html></html>",
    [REPO_API]: { private: false, description: "Aboutの説明" },
  });
  const manualApp = { ...app, description: "手書きの説明" };
  const result = await fetchAll([manualApp], {}, { fetchImpl });
  assert.deepEqual(
    [result.records.a.description, result.records.a.descriptionSource],
    [null, "manual"],
  );
  assert.ok(!calls.some(({ url }) => url.startsWith("https://api.github.com/")));
});

test("noIconのアプリは、リンク先のアイコンを取得しない（概要の取得は、通常どおり）", async () => {
  const icon = `${PAGE}favicon.png`;
  const { fetchImpl, calls } = fakeFetch({ [PAGE]: '<link rel="icon" href="favicon.png">', [icon]: PNG });
  const withIcon = await fetchAll([app], {}, { fetchImpl });
  assert.equal(withIcon.records.a.icon, "a.png");
  const skipped = await fetchAll([{ ...app, noIcon: true }], {}, { fetchImpl });
  assert.equal(skipped.records.a.icon, null);
  assert.equal(skipped.files.size, 0);
  // 取得しなかった呼び出しは、ページにも、アイコンにも、1回も行っていない
  const before = calls.length;
  await fetchAll([{ ...app, noIcon: true, description: "手書き" }], {}, { fetchImpl });
  assert.equal(calls.length, before);
});

test("雛形のままのREADMEは引用しない", async () => {
  const { record } = await fetchOne({
    [REPO_API]: { private: false, description: null },
    [`${REPO_API}/readme`]: "# 題\n\nこのプロジェクトは、[Create React App](https://example.com) でブートストラップされました。",
  });
  assert.equal(record.descriptionSource, "manual");
});

test("非公開・見つからないリポジトリの説明は取り込まず、READMEも読みに行かない", async () => {
  const secret = { [`${REPO_API}/readme`]: "秘密の本文" };
  const hidden = await fetchOne({ ...secret, [REPO_API]: { private: true, description: "秘密" } }, { token: "t" });
  const missing = await fetchOne(secret);
  for (const { record, calls } of [hidden, missing]) {
    assert.deepEqual([record.description, record.descriptionSource], [null, "manual"]);
    assert.ok(!calls.some(({ url }) => url.endsWith("/readme")));
  }
});

test("トークンはGitHub APIにだけ送る", async () => {
  const { calls } = await fetchOne({ [REPO_API]: { private: false, description: "説明" } }, { token: "t" });
  for (const { url, headers } of calls) {
    assert.equal(Boolean(headers?.Authorization), url.startsWith("https://api.github.com/"), url);
  }
});

test("一時的な失敗では前回の結果を保ち、エラーとして報告する", async () => {
  const previous = { a: { description: "前回", descriptionSource: "github", icon: null, iconSource: null } };
  for (const status of [401, 403, 429, 500]) {
    const { record, errors } = await fetchOne({ [REPO_API]: status }, { previous });
    assert.equal(record, previous.a);
    assert.equal(errors.length, 1);
  }
});

test("アイコンは画像と判定できた最初の候補を使い、無ければnullにする", async () => {
  const repo = { [REPO_API]: { private: false, description: "説明" } };
  const html = '<link rel="icon" href="f.png"><link rel="apple-touch-icon" href="t.png">';
  const apple = await fetchOne({ ...repo, [PAGE]: html, [`${PAGE}t.png`]: PNG, [`${PAGE}f.png`]: PNG });
  assert.deepEqual([apple.record.icon, apple.record.iconSource], ["a.png", `${PAGE}t.png`]);
  // 存在しないパスにも200でHTMLを返すSPAと、大きすぎる画像は、次の候補へ回す
  // S3 + CloudFrontが無いファイルに返す403も、同じ扱いにする
  for (const rejected of [403, "<html></html>", Buffer.concat([PNG, Buffer.alloc(300 * 1024)])]) {
    const next = await fetchOne({ ...repo, [PAGE]: html, [`${PAGE}t.png`]: rejected, [`${PAGE}f.png`]: PNG });
    assert.equal(next.record.iconSource, `${PAGE}f.png`);
  }
  const none = await fetchOne(repo);
  assert.deepEqual([none.record.icon, none.record.iconSource, none.files.size], [null, null, 0]);
});

test("アイコンの候補は apple-touch-icon・大きいfavicon・慣例の置き場所 の順で、https以外は除く", () => {
  const html = `
    <!-- <link rel="icon" href="old.png"> -->
    <link rel=icon href=s.png sizes=16x16><link sizes='192x192' href='l.png?a=1&amp;b=2' rel='shortcut icon'>
    <link rel="icon" href="data:image/png;base64,AA=="><link rel="mask-icon" href="m.svg">
    <link rel="apple-touch-icon" href="/t.png">`;
  assert.deepEqual(findIconCandidates(html, PAGE), [
    "https://app.example/t.png",
    `${PAGE}l.png?a=1&b=2`,
    `${PAGE}s.png`,
    `${PAGE}apple-touch-icon.png`,
    `${PAGE}favicon.ico`,
    `${PAGE}favicon.png`,
  ]);
});

test("detectImageExtensionは中身で判定し、SVGとHTMLは受け付けない", () => {
  assert.equal(detectImageExtension(PNG), "png");
  assert.equal(detectImageExtension(Buffer.from("ffd8ffe0", "hex")), "jpg");
  assert.equal(detectImageExtension(Buffer.from("00000100", "hex")), "ico");
  assert.equal(detectImageExtension(Buffer.from("RIFF0000WEBP")), "webp");
  assert.equal(detectImageExtension(Buffer.from("<svg></svg>")), null);
});

test("extractFirstParagraphは見出し・バッジ・表・箇条書き・コードを飛ばし、装飾を外す", () => {
  const markdown = [
    "---\ntitle: x\n---",
    "<!-- メモ -->",
    "# 題",
    "[![CI](https://example.com/b.svg)](https://example.com)",
    "- 項目",
    "| a | b |\n|---|---|",
    "```sh\nnpm start\n```",
    "**強調**と[リンク](https://example.com)の\n続き。",
    "次の段落",
  ].join("\n\n");
  assert.equal(extractFirstParagraph(markdown), "強調とリンクの続き。");
  assert.equal(extractFirstParagraph("Title\n=====\nHello\nworld"), "Hello world");
  assert.equal(extractFirstParagraph("# 題だけ\n"), null);
});

test("saveは使わなくなったアイコンを消し、結果をJSONに書く", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-apps-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "icons"));
  fs.writeFileSync(path.join(root, "icons", "old.png"), PNG);
  const records = { a: { description: null, descriptionSource: "manual", icon: "a.png", iconSource: "u" } };
  save(root, { records, files: new Map([["a.png", PNG]]) });
  assert.deepEqual(fs.readdirSync(path.join(root, "icons")), ["a.png"]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, "fetched.json"), "utf-8")), { apps: records });
});
