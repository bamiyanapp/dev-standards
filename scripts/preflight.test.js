"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { checksFor } = require("./preflight.js");

test("変更ファイルに応じて検査を選ぶ", () => {
  assert.deepEqual(checksFor(["docs/foo.md"]).map(([name]) => name), ["textlint", "ドキュメント到達性（README目次）"]);
  assert.deepEqual(checksFor(["scripts/foo.js"]).map(([name]) => name), ["validate"]);
  assert.deepEqual(checksFor(["scripts/foo.test.js"]).map(([name]) => name), ["validate", "node --test"]);
  assert.ok(checksFor([]).length >= 5);
});
