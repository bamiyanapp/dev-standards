"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { resolveAllowedOrigin } = require("./cors.js");

const ORIGINS = ["https://app.example.com", "http://localhost:5173"];

test("許可されたオリジンは、そのまま返す（origin・Originの両方のヘッダーに対応）", () => {
  assert.equal(resolveAllowedOrigin(ORIGINS, { headers: { origin: "http://localhost:5173" } }), "http://localhost:5173");
  assert.equal(resolveAllowedOrigin(ORIGINS, { headers: { Origin: "http://localhost:5173" } }), "http://localhost:5173");
});

test("許可されないオリジン・ヘッダーなし・イベントなしは、先頭のオリジンを返す", () => {
  assert.equal(resolveAllowedOrigin(ORIGINS, { headers: { origin: "https://evil.example" } }), ORIGINS[0]);
  assert.equal(resolveAllowedOrigin(ORIGINS, { headers: {} }), ORIGINS[0]);
  assert.equal(resolveAllowedOrigin(ORIGINS, {}), ORIGINS[0]);
  assert.equal(resolveAllowedOrigin(ORIGINS, undefined), ORIGINS[0]);
});

test("部分一致や末尾の違いは、許可しない", () => {
  assert.equal(resolveAllowedOrigin(ORIGINS, { headers: { origin: "https://app.example.com.evil.example" } }), ORIGINS[0]);
  assert.equal(resolveAllowedOrigin(ORIGINS, { headers: { origin: "https://app.example.com/" } }), ORIGINS[0]);
});

test("allowedOriginsが空・配列でないときは、例外を投げる（設定ミスを黙って通さない）", () => {
  assert.throws(() => resolveAllowedOrigin([], {}), /allowedOrigins/);
  assert.throws(() => resolveAllowedOrigin(undefined, {}), /allowedOrigins/);
});
