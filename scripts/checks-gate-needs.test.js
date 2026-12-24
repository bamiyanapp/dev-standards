"use strict";

// dev-standards#1919: 集約チェック（checks-gate）が、テストjobの失敗も反映することを固定する。
// テストjobが入っていないと、テストが失敗しても、集約チェックは緑のまま、自動マージのjobだけが
// 理由の表示なくskipされ、レビュー待ちに見える。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const yml = fs.readFileSync(path.join(__dirname, "../.github/workflows/reusable-ci.yml"), "utf8");

function needsOf(jobName) {
  const start = yml.indexOf(`\n  ${jobName}:\n`);
  assert.ok(start >= 0, `${jobName} jobが見つかりません`);
  const match = /\n {4}needs: \[(.*?)\]\n/.exec(yml.slice(start, start + 6000));
  assert.ok(match, `${jobName}のneedsが見つかりません`);
  return match[1].split(",").map((name) => name.trim());
}

test("checks-gateのneedsに、テストjobとcommitlintが入っている", () => {
  const gate = needsOf("checks-gate");
  for (const job of ["commitlint", "frontend-test", "backend-test", "package-test", "frontend-e2e-test"]) {
    assert.ok(gate.includes(job), `${job}がchecks-gateのneedsにありません`);
  }
});

test("mergeのneedsにある静的チェックは、checks-gateにも入っている（入れ忘れを防ぐ）", () => {
  const gate = new Set(needsOf("checks-gate"));
  // 判定がgateとは別の式になっているもの・gateの結果を使うもの・結果の値を使うもの
  const exempt = new Set(["checks-gate", "dependency-risk-summary", "integration-test"]);
  const missing = needsOf("merge").filter((job) => !exempt.has(job) && !gate.has(job));
  assert.deepEqual(missing, [], `mergeのneedsにあって、checks-gateに無いjob: ${missing.join(", ")}`);
});

test("package-testは、packagesが空のとき、判定の対象から外す（matrix 0件でfailureになるため、#143）", () => {
  const start = yml.indexOf("\n  checks-gate:");
  const body = yml.slice(start, yml.indexOf("\n  merge:", start));
  assert.match(body, /del\(\.\["package-test"\]\)/);
  assert.match(body, /PACKAGES: \$\{\{ inputs\.packages \}\}/);
});
