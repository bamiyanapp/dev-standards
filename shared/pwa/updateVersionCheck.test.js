import test from "node:test";
import assert from "node:assert/strict";
import { extractScriptSrcs, hasNewVersion, normalizeScriptSrc } from "./updateVersionCheck.js";

test("スクリプト名が変われば新バージョンとみなす（#1709）", () => {
  assert.deepEqual(extractScriptSrcs('<script src="/assets/index-abc.js"></script>'), ["/assets/index-abc.js"]);
  assert.equal(hasNewVersion(["/assets/index-abc.js"], '<script src="/assets/index-def.js"></script>'), true);
  assert.equal(hasNewVersion(["/assets/index-abc.js"], '<script src="/assets/index-abc.js"></script>'), false);
  assert.equal(hasNewVersion(["/assets/index-abc.js"], "<html></html>"), false);
});

test("相対パスと絶対パスの表記違いでは誤検知しない", () => {
  assert.equal(normalizeScriptSrc("assets/index-abc.js"), "/assets/index-abc.js");
  assert.equal(hasNewVersion(["assets/index-abc.js"], '<script src="/assets/index-abc.js"></script>'), false);
  assert.equal(hasNewVersion(["assets/index-abc.js"], '<script src="/assets/index-def.js"></script>'), true);
});

test("単一引用符のsrcも取り出す", () => {
  assert.deepEqual(extractScriptSrcs("<script type='module' src='/assets/index-abc.js'></script>"), [
    "/assets/index-abc.js",
  ]);
});
