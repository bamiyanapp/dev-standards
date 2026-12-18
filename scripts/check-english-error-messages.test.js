"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { check, findEnglishErrorLines, isEnglishMessage, isTarget } = require("./check-english-error-messages.js");

test("findEnglishErrorLines: error/messageの英語文言の行を返す（1始まり）", () => {
  const text = [
    'return { error: "Internal Server Error" };',
    'return { message: "入力を確認してください" };',
    "return { message: 'Something went wrong' };",
  ].join("\n");
  assert.deepEqual(findEnglishErrorLines(text), [
    { line: 1, message: "Internal Server Error" },
    { line: 3, message: "Something went wrong" },
  ]);
});

test("isEnglishMessage: コード・URL・日本語混じりは対象外", () => {
  for (const ok of ["NOT_FOUND", "invalid_token", "https://example.com/help", "エラーが発生しました (500)", ""]) {
    assert.equal(isEnglishMessage(ok), false, ok);
  }
  assert.equal(isEnglishMessage("Camp not found"), true);
});

test("findEnglishErrorLines: 許可の目印が同じ行・直前の行にあれば除く", () => {
  const text = [
    "// dev-standards-allow-english-error: 外部APIの文言をそのまま返す",
    'return { error: "Upstream Error" };',
    'return { error: "Another Error" }; // dev-standards-allow-english-error',
    "",
    'return { error: "Third Error" };',
  ].join("\n");
  assert.deepEqual(findEnglishErrorLines(text).map((f) => f.line), [5]);
});

test("isTarget: JS/TSが対象。テスト・Markdownは対象外", () => {
  for (const f of ["a.js", "b.tsx", "c.mjs"]) assert.equal(isTarget(f), true, f);
  for (const f of ["a.test.js", "b.spec.ts", "c.md", "d.json"]) assert.equal(isTarget(f), false, f);
});

test("check: ディレクトリを走査し、テスト・node_modulesは見ない", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "english-error-"));
  const write = (rel, body) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), body);
  };
  write("src/handler.js", 'return { error: "Internal Server Error" };\n');
  write("src/handler.test.js", 'return { error: "Internal Server Error" };\n');
  write("node_modules/x/a.js", 'return { error: "Internal Server Error" };\n');
  const { violations, scanned } = check([root]);
  assert.deepEqual(violations.map((v) => [path.relative(root, v.file), v.line]), [["src/handler.js", 1]]);
  assert.equal(scanned, 1);
});
