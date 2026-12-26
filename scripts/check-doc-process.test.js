"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { findStalePatchRefs } = require("./check-doc-process.js");

test("findStalePatchRefs: 実在しない差分への参照を落とす", () => {
  const docs = [
    { path: "docs/a.md", content: "差分は`.github/pending-workflow-patches/2137.patch`にある" },
    { path: "docs/b.md", content: "差分は`.github/pending-workflow-patches/2278.patch`にある" },
    { path: "docs/c.md", content: "差分の置き場は`.github/pending-workflow-patches/<番号>.patch`である" },
  ];
  const issues = findStalePatchRefs(docs, new Set(["2278"]));
  assert.equal(issues.length, 1);
  assert.match(issues[0], /2137/);
});
