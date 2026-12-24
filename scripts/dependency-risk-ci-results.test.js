"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { summarizeCiResults, analyzeCiFailures, renderCiResultsSection, readCiResultsFromEnv } = require("./dependency-risk-ci-results.js");

test("summarizeCiResults: test系・static analysis系を分類し、全件成功ならtrueを返す", () => {
  const result = summarizeCiResults({
    packageTest: "success",
    frontendE2eTest: "success",
    architectureCheck: "success",
    duplicationCheck: "success",
  });

  assert.equal(result.allTestsPassed, true);
  assert.equal(result.allStaticAnalysisPassed, true);
  assert.deepEqual(
    result.tests.map((t) => t.label),
    ["package-test", "frontend-e2e-test"],
  );
  assert.deepEqual(
    result.staticAnalysis.map((t) => t.label),
    ["architecture-check", "duplication-check"],
  );
});

test("summarizeCiResults: failure/cancelled/timed_outはallXxxPassedをfalseにする", () => {
  assert.equal(summarizeCiResults({ packageTest: "failure" }).allTestsPassed, false);
  assert.equal(summarizeCiResults({ frontendE2eTest: "cancelled" }).allTestsPassed, false);
  assert.equal(summarizeCiResults({ packageTest: "timed_out" }).allTestsPassed, false);
  assert.equal(summarizeCiResults({ architectureCheck: "failure" }).allStaticAnalysisPassed, false);
});

test("summarizeCiResults: skippedは失敗として扱わない（enable_*フラグ無効時等）", () => {
  const result = summarizeCiResults({ packageTest: "skipped", architectureCheck: "skipped" });
  assert.equal(result.allTestsPassed, true);
  assert.equal(result.allStaticAnalysisPassed, true);
});

test("summarizeCiResults: 未指定のjobキーはskipped扱いになる", () => {
  const result = summarizeCiResults({});
  assert.ok(result.tests.every((t) => t.conclusion === "skipped"));
  assert.ok(result.staticAnalysis.every((t) => t.conclusion === "skipped"));
});

test("renderCiResultsSection: 全件成功時は警告文を含まない", () => {
  const summary = summarizeCiResults({
    packageTest: "success",
    architectureCheck: "success",
    duplicationCheck: "success",
  });
  const body = renderCiResultsSection(summary);
  assert.match(body, /package-test.*✅ success/);
  assert.doesNotMatch(body, /失敗したjobがあります/);
});

test("renderCiResultsSection: 失敗したjobがある場合は警告文を含む", () => {
  const summary = summarizeCiResults({ packageTest: "failure" });
  const body = renderCiResultsSection(summary);
  assert.match(body, /package-test.*❌ failure/);
  assert.match(body, /失敗したjobがあります/);
});

test("renderCiResultsSection: 既知flakyパターンに該当するjobが失敗した場合は注記を含む", () => {
  const summary = summarizeCiResults({ frontendE2eTest: "failure" });
  const body = renderCiResultsSection(summary);
  assert.match(body, /frontend-e2e-test.*既知のflakyパターンに該当する可能性があります/);
  assert.match(body, /bamiyanapp\/karuta#972/);
});

test("renderCiResultsSection: 既知flakyパターンが無いjobの失敗では注記を含まない", () => {
  const summary = summarizeCiResults({ packageTest: "failure" });
  const body = renderCiResultsSection(summary);
  assert.doesNotMatch(body, /既知のflakyパターン/);
});

test("renderCiResultsSection: 既知flakyパターンに該当するjobがsuccessの場合は注記を含まない", () => {
  const summary = summarizeCiResults({ frontendE2eTest: "success" });
  const body = renderCiResultsSection(summary);
  assert.doesNotMatch(body, /既知のflakyパターン/);
});

test("analyzeCiFailures: 全件成功時はどちらもfalse", () => {
  const result = analyzeCiFailures(summarizeCiResults({ packageTest: "success", architectureCheck: "success" }));
  assert.equal(result.hasUnexplainedFailure, false);
  assert.equal(result.hasExplainedFailure, false);
});

test("analyzeCiFailures: 既知flakyパターンに該当しない失敗はhasUnexplainedFailure=true", () => {
  const result = analyzeCiFailures(summarizeCiResults({ packageTest: "failure" }));
  assert.equal(result.hasUnexplainedFailure, true);
  assert.equal(result.hasExplainedFailure, false);
});

test("analyzeCiFailures: 既知flakyパターンに該当する失敗のみならhasExplainedFailure=trueかつhasUnexplainedFailure=false", () => {
  const result = analyzeCiFailures(summarizeCiResults({ frontendE2eTest: "failure" }));
  assert.equal(result.hasUnexplainedFailure, false);
  assert.equal(result.hasExplainedFailure, true);
});

test("analyzeCiFailures: 説明できる失敗と説明できない失敗が混在する場合は両方true", () => {
  const result = analyzeCiFailures(summarizeCiResults({ frontendE2eTest: "failure", packageTest: "failure" }));
  assert.equal(result.hasUnexplainedFailure, true);
  assert.equal(result.hasExplainedFailure, true);
});

test("readCiResultsFromEnv: CI_RESULT_*環境変数からjob結果のmapを読み取る", () => {
  const results = readCiResultsFromEnv({ CI_RESULT_PACKAGE_TEST: "success", CI_RESULT_FRONTEND_E2E_TEST: "failure", UNRELATED: "x" });
  assert.deepEqual(results, { packageTest: "success", frontendE2eTest: "failure" });
});

test("readCiResultsFromEnv: 該当する環境変数が無ければ空オブジェクトを返す", () => {
  assert.deepEqual(readCiResultsFromEnv({}), {});
});

test("CLI: CI_RESULT_*環境変数からjob結果を読み取り、Markdown断片を標準出力する", () => {
  const output = execFileSync(process.execPath, [path.join(__dirname, "dependency-risk-ci-results.js")], {
    encoding: "utf-8",
    env: {
      ...process.env,
      CI_RESULT_PACKAGE_TEST: "success",
      CI_RESULT_ARCHITECTURE_CHECK: "failure",
    },
  });
  assert.match(output, /package-test.*✅ success/);
  assert.match(output, /architecture-check.*❌ failure/);
  assert.match(output, /失敗したjobがあります/);
});

test("CLI: 環境変数が1件も設定されていない場合は全件skippedとして出力する", () => {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("CI_RESULT_")) delete env[key];
  }
  const output = execFileSync(process.execPath, [path.join(__dirname, "dependency-risk-ci-results.js")], {
    encoding: "utf-8",
    env,
  });
  assert.match(output, /package-test.*⏭️ skipped/);
  assert.doesNotMatch(output, /失敗したjobがあります/);
});
