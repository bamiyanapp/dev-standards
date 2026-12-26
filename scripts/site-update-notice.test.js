"use strict";

// site/scripts/generate.jsの更新通知（issue #2410）を固定する。
// ホーム画面のショートカットから開いた古いページでも、版が変われば
// バナーが出ることを、生成されるscriptの形で確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");

const { groupApps, renderIndexHtml, renderRedirectHtml, SITE_VERSION,
  UPDATE_CHECK_INTERVAL_MS, renderUpdateNoticeScript, renderDocsIndexHtml,
} = require("../site/scripts/generate.js");

const app = {
  id: "example",
  category: "life",
  name: "例",
  description: "説明",
  url: "https://example.com/app/",
  repoUrl: "https://github.com/example/example",
};
const groups = groupApps({ categories: [{ id: "life", name: "暮らし" }], apps: [app] });

test("更新通知は版をno-storeで比べ、復帰時と一定間隔で確認してバナーを出す", () => {
  const script = renderUpdateNoticeScript("../../");
  const body = script.match(/<script>\n([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(body));
  assert.ok(body.includes(`var current = ${JSON.stringify(SITE_VERSION)};`));
  assert.ok(body.includes('var versionUrl = "../../version.json";'));
  assert.ok(body.includes('fetch(versionUrl, { cache: "no-store" })'));
  assert.ok(body.includes('document.addEventListener("visibilitychange", check)'));
  assert.ok(body.includes('window.addEventListener("pageshow", check)'));
  assert.equal(UPDATE_CHECK_INTERVAL_MS, 5 * 60 * 1000);
  assert.ok(body.includes(`setInterval(check, ${UPDATE_CHECK_INTERVAL_MS})`));
  assert.ok(body.includes("新しいバージョンがあります") && body.includes("更新する"));
  assert.ok(body.includes("window.location.reload()"));
});

test("アプリ一覧とドキュメント一覧の両方に入り、版の取得先は階層に合わせる", () => {
  assert.ok(renderIndexHtml(groups).includes('var versionUrl = "version.json";'));
  const docs = renderDocsIndexHtml({ docs: [], categories: [] });
  assert.ok(docs.includes('var versionUrl = "../version.json";'));
  // リダイレクトページには入れない
  assert.ok(!renderRedirectHtml(app).includes("version.json"));
});
