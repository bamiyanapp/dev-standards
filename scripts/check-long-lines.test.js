"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { findLongLines } = require("./check-long-lines.js");

test("findLongLines: 長い行だけを出し、表とURLは除く", () => {
  const docs = [
    {
      path: "docs/a.md",
      content: ["短い行", "あ".repeat(301), `| ${"あ".repeat(301)} |`, `https://example.com/${"a".repeat(301)}`].join("\n"),
    },
  ];
  const found = findLongLines(docs);
  assert.equal(found.length, 1);
  assert.equal(found[0].line, 2);
});
