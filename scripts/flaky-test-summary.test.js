"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { collectFlaky, render } = require("./flaky-test-summary.js");

test("リトライで通ったテストだけを拾う", () => {
  const report = { testResults: [{ name: "a.test.js", assertionResults: [
    { fullName: "flaky", status: "passed", retryCount: 2 },
    { fullName: "stable", status: "passed", retryCount: 0 },
    { fullName: "failed", status: "failed", retryCount: 2 },
  ] }] };
  assert.deepEqual(collectFlaky(report), [{ file: "a.test.js", title: "flaky", retryCount: 2 }]);
  assert.match(render(collectFlaky(report)), /原因調査のissue/);
  assert.match(render([]), /ありません/);
});
