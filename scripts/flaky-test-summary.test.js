"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { collectFlaky, render, renderIssueDraft } = require("./flaky-test-summary.js");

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

test("表の区切り文字を含むテスト名でも表が崩れない", () => {
  const out = render([{ file: "a|b.test.js", title: "x | y", retryCount: 1 }]);
  assert.match(out, /a\\\|b\.test\.js/);
  assert.match(out, /x \\\| y/);
});

test("原因調査issueの下書きを出す（#1743）", () => {
  const draft = renderIssueDraft([{ file: "a.test.js", title: "flaky", retryCount: 2 }]);
  assert.match(draft, /^題名: 不安定なテストの原因調査（1件/);
  assert.match(draft, /完了条件/);
  assert.strictEqual(renderIssueDraft([]), "");
});
