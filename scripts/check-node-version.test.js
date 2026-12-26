"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { findNodeVersionIssues } = require("./check-node-version.js");

const file = (content) => [{ name: "ci.yml", content }];

test("一致するリテラルと既定値は通る", () => {
  const content = [
    "      node_version:",
    '        default: "26"',
    "    steps:",
    "      - uses: actions/setup-node@v6",
    "        with:",
    '          node-version: "26"',
    "          node-version: ${{ inputs.node_version }}",
  ].join("\n");
  assert.deepEqual(findNodeVersionIssues(file(content), "26"), []);
});

test("不一致のリテラルと既定値を落とす", () => {
  const content = [
    "      node_version:",
    '        default: "24"',
    "        with:",
    '          node-version: "24"',
  ].join("\n");
  const issues = findNodeVersionIssues(file(content), "26");
  assert.equal(issues.length, 2);
  assert.match(issues[0], /既定値が24/);
  assert.match(issues[1], /node-versionが24/);
});

test("理由つきの例外と空の既定値は通る", () => {
  const content = [
    "      node_version:",
    '        default: ""',
    "        with:",
    '          node-version: "24" # node-version-exception: 旧版の互換確認のため',
  ].join("\n");
  assert.deepEqual(findNodeVersionIssues(file(content), "26"), []);
});

test("理由の無い例外コメントは通らない", () => {
  const content = '          node-version: "24" # node-version-exception:';
  assert.equal(findNodeVersionIssues(file(content), "26").length, 1);
});
