"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { findDuplicateCandidates, findStale, titleOf } = require("./docs-report.js");

const NOW = Date.parse("2026-12-27T00:00:00Z");
const DOCS = [
  { path: "docs/a.md", title: "認証の確認手順", updatedAt: NOW - 200 * 86400000 },
  { path: "docs/b.md", title: "認証の確認手順（旧）", updatedAt: NOW - 10 * 86400000 },
  { path: "docs/c.md", title: "PWAのアイコン生成", updatedAt: NOW - 300 * 86400000 },
];

test("findStale: 180日以上更新が無い文書を古い順に出す", () => {
  assert.deepEqual(findStale(DOCS, NOW).map((doc) => doc.path), ["docs/c.md", "docs/a.md"]);
  assert.deepEqual(findStale(DOCS, NOW, 365), []);
});

test("findDuplicateCandidates: 近いタイトルの組を出す", () => {
  assert.deepEqual(findDuplicateCandidates(DOCS), [["docs/a.md", "docs/b.md"]]);
});

test("titleOf: 先頭の見出しを取り出す", () => {
  assert.equal(titleOf("# 見出し\n\n本文"), "見出し");
  assert.equal(titleOf("本文だけ"), "");
});
