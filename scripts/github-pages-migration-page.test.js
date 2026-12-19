"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// 旧URL移行kill switchページ（templates/index.html）。next13-aのsw.js側と対で、
// ページ側は「旧SW登録と全キャッシュを消してから新URLへ移る」ことと、
// 消去に失敗しても移行自体は止めないことを固定する。__NEW_URL__と
// __PRODUCT_NAME__は呼び出し元・action側で置換される前提のプレースホルダ。
const html = fs.readFileSync(
  path.join(__dirname, "..", ".github", "actions", "github-pages-migration-page", "templates", "index.html"),
  "utf8"
);

async function runPage({ registrations = [], cacheNames = [], fail = false } = {}) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const calls = [];
  const sandbox = {
    navigator: {
      serviceWorker: {
        getRegistrations: async () => {
          if (fail) throw new Error("denied");
          return registrations.map((name) => ({ unregister: async () => calls.push(`unregister:${name}`) }));
        },
      },
    },
    // ブラウザではwindow.cachesとグローバルcachesは同一。テンプレートは
    // 判定にwindow、利用にグローバルを使うため両方へ同じものを置く
    caches: {
      keys: async () => cacheNames,
      delete: async (name) => calls.push(`delete:${name}`),
    },
    window: { location: {} },
  };
  sandbox.window.caches = sandbox.caches;
  vm.runInNewContext(script, sandbox);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  return { calls, href: sandbox.window.location.href };
}

test("旧SW登録と全キャッシュを消してから新URLへ移る", async () => {
  const { calls, href } = await runPage({ registrations: ["a", "b"], cacheNames: ["v1", "v2"] });
  assert.deepEqual(calls.sort(), ["delete:v1", "delete:v2", "unregister:a", "unregister:b"]);
  assert.equal(href, "__NEW_URL__");
});

test("消去に失敗しても新URLへの移行は続ける", async () => {
  const { href } = await runPage({ fail: true });
  assert.equal(href, "__NEW_URL__");
});

test("手動リンク・製品名・noindexのプレースホルダを保つ", () => {
  assert.match(html, /<a id="manual-link" href="__NEW_URL__">/);
  assert.equal(html.split("__PRODUCT_NAME__").length - 1, 2);
  assert.match(html, /<meta name="robots" content="noindex" \/>/);
  assert.match(html, /<html lang="ja">/);
});
