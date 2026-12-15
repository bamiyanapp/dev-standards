"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const { globToRegExp, select } = require("./select-e2e-packages");

const pkgs = [
  { dir: "app/top", paths: ["shared/**"] },
  { dir: "app/voice-practice", paths: ["infra/bot-stack/functions/ai*.js"] },
  { dir: "app/legacy" },
];
const dirs = (r) => r.map((p) => p.dir);

test("globは**で階層をまたぎ、*は階層をまたがない", () => {
  assert.ok(globToRegExp("a/**").test("a/b/c.js"));
  assert.ok(!globToRegExp("a/*.js").test("a/b/c.js"));
  assert.ok(globToRegExp("a/*.js").test("a/c.js"));
});

test("自分のdir配下の変更で自分を選び、pathsなしは常に選ぶ", () => {
  assert.deepStrictEqual(dirs(select(pkgs, ["app/top/src/a.tsx"])), ["app/top", "app/legacy"]);
});

test("pathsに一致した変更で選ぶ", () => {
  assert.deepStrictEqual(dirs(select(pkgs, ["infra/bot-stack/functions/aiApiLimit.js"])), ["app/voice-practice", "app/legacy"]);
});

test("無関係な変更ではpathsありの要素を外す", () => {
  assert.deepStrictEqual(dirs(select(pkgs, ["README.md"])), ["app/legacy"]);
});

test("変更ファイル不明・共通ファイルの変更は全要素を選ぶ", () => {
  assert.strictEqual(select(pkgs, []).length, 3);
  assert.strictEqual(select(pkgs, [".github/workflows/ci.yml"]).length, 3);
  assert.strictEqual(select(pkgs, ["package-lock.json"]).length, 3);
});
