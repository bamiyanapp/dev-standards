"use strict";

// VitestのJSONレポートから、リトライで通った不安定なテストを一覧にする（issue #1743）。
// 使い方: npx vitest run --reporter=json --outputFile=vitest.json
//         node scripts/flaky-test-summary.js vitest.json
//         node scripts/flaky-test-summary.js vitest.json --issue-body
//           （原因調査issueの題名と本文の案を出す。起票自体はしない）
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

// 表のセルへ入れるため、区切りの|と改行を無害化する
function escapeCell(text) {
  return String(text).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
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
    ...flaky.map((f) => `| ${escapeCell(f.file)} | ${escapeCell(f.title)} | ${f.retryCount} |`),
  ];
  return lines.join("\n") + "\n";
}

// issue #1743「不安定なテストが出たら、原因の調査のissueを起票する」の下書き。
// 起票は呼び出し側（人・workflow）の判断に委ね、ここでは文面だけを用意する
function renderIssueDraft(flaky) {
  if (flaky.length === 0) return "";
  const lines = [
    `題名: 不安定なテストの原因調査（${flaky.length}件、リトライで通過）`,
    "",
    "## 経緯",
    "",
    "CIで、失敗したテストのリトライにより通過したテストが出た。",
    "リトライは応急処置であり、原因の解消の代わりにしない（#1743）。",
    "",
    "## 対象",
    "",
    "| ファイル | テスト | リトライ回数 |",
    "|---|---|---|",
    ...flaky.map((f) => `| ${escapeCell(f.file)} | ${escapeCell(f.title)} | ${f.retryCount} |`),
    "",
    "## 完了条件",
    "",
    "- [ ] 原因（モック不足・競合・外部依存等）を特定した",
    "- [ ] 原因を直し、リトライなしで安定して通ることを確認した",
    "- [ ] テストのスキップ・無効化で緑にしていない",
  ];
  return lines.join("\n") + "\n";
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("使い方: node scripts/flaky-test-summary.js <vitest.json>");
    process.exit(1);
  }
  const flaky = collectFlaky(JSON.parse(fs.readFileSync(file, "utf8")));
  const markdown = process.argv.includes("--issue-body") ? renderIssueDraft(flaky) : render(flaky);
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

if (require.main === module) main();

module.exports = { collectFlaky, render, renderIssueDraft, escapeCell };
