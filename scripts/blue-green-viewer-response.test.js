"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// docs/ci-cd/cicd-security/blue-green-stage-pattern/README.md のviewer-responseテンプレート。
// CloudFront Functionsへそのまま貼る素のハンドラ（exportなし）のため、
// ファイルを読んでvmで評価し、新規抽選時のみcanary Cookieを付ける契約を固定する。
function loadHandler() {
  const code = fs.readFileSync(
    path.join(__dirname, "..", "docs", "examples", "blue-green", "blue-green-viewer-response.js"),
    "utf8"
  );
  const sandbox = {};
  vm.runInNewContext(code, sandbox);
  return sandbox.handler;
}

function event(headers) {
  return { request: { headers }, response: { cookies: {} } };
}

test("新規抽選ヘッダーがあればcanary Cookieを1週間・Secure等で付ける", () => {
  const handler = loadHandler();
  const res = handler(event({ "x-bg-new-assignment": { value: "canary" } }));
  assert.equal(res.cookies.canary.value, "canary");
  assert.match(res.cookies.canary.attributes, /Max-Age=604800/);
  assert.match(res.cookies.canary.attributes, /Path=\//);
  assert.match(res.cookies.canary.attributes, /Secure/);
  assert.match(res.cookies.canary.attributes, /HttpOnly/);
  assert.match(res.cookies.canary.attributes, /SameSite=Lax/);
});

test("stableへの新規抽選でもその値をCookieにする", () => {
  const handler = loadHandler();
  const res = handler(event({ "x-bg-new-assignment": { value: "stable" } }));
  assert.equal(res.cookies.canary.value, "stable");
});

test("新規抽選ヘッダーが無ければCookieを付けない（既存割当を維持）", () => {
  const handler = loadHandler();
  const res = handler(event({}));
  assert.deepEqual(res.cookies, {});
});
