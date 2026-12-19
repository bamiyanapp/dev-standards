"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// .github/actions/github-pages-migration-page のkill switch用Service Worker
// テンプレート。ブラウザへそのまま配る素のスクリプト（exportなし）のため、
// ファイルを読んでvmで評価し、installで即時切替、activateで全キャッシュ削除・
// 自身の解除・開いているタブの再読込を行う契約を固定する。
function loadSw({ cacheNames = [], clients = [] } = {}) {
  const code = fs.readFileSync(
    path.join(__dirname, "..", ".github", "actions", "github-pages-migration-page", "templates", "sw.js"),
    "utf8"
  );
  const listeners = {};
  const calls = { skipWaiting: 0, deleted: [], unregister: 0, navigated: [] };
  const self = {
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: () => { calls.skipWaiting += 1; },
    registration: { unregister: async () => { calls.unregister += 1; } },
    clients: {
      matchAll: async (opts) => {
        assert.deepEqual(opts, { type: "window" });
        return clients.map((url) => ({ url, navigate: (u) => calls.navigated.push(u) }));
      },
    },
  };
  const caches = {
    keys: async () => cacheNames,
    delete: async (name) => { calls.deleted.push(name); return true; },
  };
  vm.runInNewContext(code, { self, caches });
  return { listeners, calls };
}

test("installでskipWaitingし、新SWへ即座に切り替える", () => {
  const { listeners, calls } = loadSw();
  listeners.install();
  assert.equal(calls.skipWaiting, 1);
});

test("activateで全キャッシュを消し、自身を解除して全タブを再読込する", async () => {
  const { listeners, calls } = loadSw({
    cacheNames: ["precache-v1", "runtime"],
    clients: ["https://example.com/", "https://example.com/app"],
  });
  let waited;
  listeners.activate({ waitUntil: (p) => { waited = p; } });
  await waited;
  assert.deepEqual(calls.deleted, ["precache-v1", "runtime"]);
  assert.equal(calls.unregister, 1);
  assert.deepEqual(calls.navigated, ["https://example.com/", "https://example.com/app"]);
});

test("キャッシュもタブも無くても、解除だけ行って終わる", async () => {
  const { listeners, calls } = loadSw();
  let waited;
  listeners.activate({ waitUntil: (p) => { waited = p; } });
  await waited;
  assert.deepEqual(calls.deleted, []);
  assert.equal(calls.unregister, 1);
  assert.deepEqual(calls.navigated, []);
});
