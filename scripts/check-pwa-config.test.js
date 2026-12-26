"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { checkManifest, checkSwConfig } = require("./check-pwa-config.js");

const good = {
  name: "アプリ",
  short_name: "アプリ",
  start_url: "/",
  display: "standalone",
  theme_color: "#ffffff",
  background_color: "#ffffff",
  icons: [
    { src: "icon-192.png", sizes: "192x192" },
    { src: "icon-512.png", sizes: "512x512", purpose: "maskable" },
  ],
};

test("checkManifest: 揃っていれば問題なし", () => {
  assert.deepEqual(checkManifest(good), []);
});

test("checkManifest: テーマ色・アイコン・maskableの欠けを落とす", () => {
  const issues = checkManifest({ ...good, theme_color: undefined, icons: [{ src: "a.png", sizes: "192x192" }] });
  assert.ok(issues.some((issue) => issue.includes("theme_color")));
  assert.ok(issues.some((issue) => issue.includes("512x512")));
  assert.ok(issues.some((issue) => issue.includes("maskable")));
});

test("checkSwConfig: キャッシュ範囲の誤りを落とす", () => {
  assert.deepEqual(checkSwConfig('{"precache": ["/"], "api": "networkFirst"}'), []);
  assert.ok(checkSwConfig("{}").length > 0);
  assert.ok(checkSwConfig('{"strategy": "cacheFirst"}').length > 0);
});
