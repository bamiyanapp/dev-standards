"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// docs/ci-cd/cicd-security/blue-green-stage-pattern/README.md のviewer-requestテンプレート。
// CloudFront Functionsへそのまま貼る素のハンドラ（cloudfrontモジュールの
// import付き）のため、import行を除いてvmで評価し、cf.kvsを差し替えて
// 明示パス・強制stable・既存Cookie・重み付け抽選の契約を固定する。
function loadHandler(kvsValues = {}, random = 0.5) {
  const code = fs
    .readFileSync(
      path.join(__dirname, "..", "docs", "examples", "blue-green", "blue-green-viewer-request.js"),
      "utf8"
    )
    .replace(/^import cf from 'cloudfront';$/m, "");
  const math = Object.create(Math);
  math.random = () => random;
  const sandbox = {
    Math: math,
    cf: {
      kvs: () => ({
        get: async (key) => {
          if (!(key in kvsValues)) throw new Error("not set");
          return kvsValues[key];
        },
      }),
    },
  };
  vm.runInNewContext(code, sandbox);
  return sandbox.handler;
}

function event(uri, cookies = {}) {
  return { request: { uri, headers: {}, cookies } };
}

test("明示的な/stable/は抽選せず通し、末尾スラッシュへindex.htmlを補いstable固定ヘッダーを付ける", async () => {
  const handler = loadHandler();
  const req = await handler(event("/stable/"));
  assert.equal(req.uri, "/stable/index.html");
  assert.equal(req.headers["x-bg-new-assignment"].value, "stable");
});

test("canaryが存在しない状態の明示的な/canary/は/stable/へ読み替える", async () => {
  const handler = loadHandler({ canary_exists: "false" });
  const req = await handler(event("/canary/app.js"));
  assert.equal(req.uri, "/stable/app.js");
  assert.equal(req.headers["x-bg-new-assignment"].value, "stable");
});

test("canaryが存在すれば明示的な/canary/をそのまま通し、固定ヘッダーは付けない", async () => {
  const handler = loadHandler({ canary_exists: "true" });
  const req = await handler(event("/canary/app.js"));
  assert.equal(req.uri, "/canary/app.js");
  assert.equal(req.headers["x-bg-new-assignment"], undefined);
});

test("force_stableがtrueならCookieや抽選より優先してstableへ振り、新規割当ヘッダーは付けない", async () => {
  const handler = loadHandler({ force_stable: "true", canary_weight: "100" }, 0);
  const req = await handler(event("/", { canary: { value: "canary" } }));
  assert.equal(req.uri, "/stable/index.html");
  assert.equal(req.headers["x-bg-new-assignment"], undefined);
});

test("既存のcanary Cookieがあれば抽選せずcanaryへ振り、新規割当ヘッダーは付けない", async () => {
  const handler = loadHandler({ canary_weight: "0" }, 0.99);
  const req = await handler(event("/app.js", { canary: { value: "canary" } }));
  assert.equal(req.uri, "/canary/app.js");
  assert.equal(req.headers["x-bg-new-assignment"], undefined);
});

test("Cookieが無ければKVSの重みで抽選し、新規割当ヘッダーを付ける（不正な重みは既定10%）", async () => {
  const canaryReq = await loadHandler({ canary_weight: "100" }, 0.99)(event("/app.js"));
  assert.equal(canaryReq.uri, "/canary/app.js");
  assert.equal(canaryReq.headers["x-bg-new-assignment"].value, "canary");
  // 重みが不正なら既定10%: 乱数5%はcanary、50%はstable
  const defaultCanary = await loadHandler({ canary_weight: "abc" }, 0.05)(event("/app.js"));
  assert.equal(defaultCanary.uri, "/canary/app.js");
  const defaultStable = await loadHandler({ canary_weight: "101" }, 0.5)(event("/app.js"));
  assert.equal(defaultStable.uri, "/stable/app.js");
  assert.equal(defaultStable.headers["x-bg-new-assignment"].value, "stable");
});
