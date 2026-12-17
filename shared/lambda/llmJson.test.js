"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseLlmJson, escapeControlCharsInJsonStrings } = require("./llmJson.js");
const quiet = { error: () => {} };

test("通常のJSON・前後の説明文付き・配列をパースする", () => {
  assert.deepEqual(parseLlmJson('{"voice":"a","text":"b"}', { logger: quiet }), { voice: "a", text: "b" });
  assert.deepEqual(parseLlmJson('結果はこちらです {"a":1} 以上', { logger: quiet }), { a: 1 });
  assert.deepEqual(parseLlmJson('[{"a":1}]', { logger: quiet }), [{ a: 1 }]);
});

test("文字列リテラル内の生改行・タブを救済し、構造上の区切りは変えない", () => {
  assert.deepEqual(parseLlmJson('{"text":"1行目\n2行目\tタブ"}', { logger: quiet }), { text: "1行目\n2行目\tタブ" });
  assert.equal(escapeControlCharsInJsonStrings('{\n  "a": "x\ny"\n}'), '{\n  "a": "x\\ny"\n}');
  // エスケープ済みのクォートを文字列の終わりと誤認しない
  assert.deepEqual(parseLlmJson('{"a":"\\"引用\\"\n次"}', { logger: quiet }), { a: '"引用"\n次' });
});

test("パースできない場合はnullを返し、本文をログへ出さない", () => {
  const logs = [];
  const logger = { error: (...args) => logs.push(args.join(" ")) };
  assert.equal(parseLlmJson("JSONではない秘密の本文", { logger }), null);
  assert.equal(parseLlmJson("", { logger }), null);
  assert.equal(parseLlmJson(null, { logger }), null);
  assert.ok(!logs.join("\n").includes("秘密"));
});
