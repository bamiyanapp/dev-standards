"use strict";

// VitestのJSONレポートから、リトライで通った不安定なテストを一覧にする（issue #1743）。
// 使い方: npx vitest run --reporter=json --outputFile=vitest.json
//         node scripts/flaky-test-summary.js vitest.json
// GITHUB_STEP_SUMMARYがあれば、そこへも追記する。

const fs = require("node:fs");

function collectFlaky(report) {
  const flaky = [];
  for (const file of report.testResults ?? []) {
    for (const result of file.assertionResults ?? []) {
      if (result.status === "passed" && (result.retryCount ?? 0) > 0) {
        flaky.push({ file: file.name, title: result.fullName || result.title, retryCount: result.retryCount });
      }
    }
  }
  return flaky;
}

function render(flaky) {
  if (flaky.length === 0) return "リトライで通った不安定なテストはありません。\n";
  const lines = [
    "## リトライで通った不安定なテスト",
    "",
    "原因調査のissueを起票してください。リトライは応急処置であり、原因の解消の代わりにしません。",
    "",
    "| ファイル | テスト | リトライ回数 |",
    "|---|---|---|",
    ...flaky.map((f) => `| ${f.file} | ${f.title} | ${f.retryCount} |`),
  ];
  return lines.join("\n") + "\n";
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("使い方: node scripts/flaky-test-summary.js <vitest.json>");
    process.exit(1);
  }
  const markdown = render(collectFlaky(JSON.parse(fs.readFileSync(file, "utf8"))));
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

if (require.main === module) main();

module.exports = { collectFlaky, render };
