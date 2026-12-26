#!/usr/bin/env node
"use strict";

// dev-standards#2106: dev-standards自身のJS（scripts/・textlint-rules/・shared/）を、ESLintで検査する。
// 参照側と同じ基準（shared/config/eslint.config.shared.js）で検査し、共有コードの違反を、リリース前に見つける。
//
// `eslint`コマンドを直接呼ばないのは、成功すると何も表示せず、検査されたかを実行ログで確かめられないためである。
// 検査したファイルの数を表示し、gitで管理しているのに検査されなかったファイルがあれば、失敗にする。
//
// 使い方: node scripts/lint-js.js

const { execFileSync } = require("node:child_process");
const path = require("node:path");

const TARGET_DIRS = ["scripts", "textlint-rules", "shared"];
const JS_FILE = /\.(?:js|cjs|mjs|jsx)$/;

// tracked・linted: リポジトリのルートからの相対パスの配列。戻り値: 検査されなかったファイル
function findUnlinted(tracked, linted) {
  const done = new Set(linted);
  return tracked.filter((file) => JS_FILE.test(file) && !done.has(file));
}

async function main() {
  const { ESLint } = require("eslint");
  const root = path.resolve(__dirname, "..");
  const eslint = new ESLint({ cwd: root });
  const results = await eslint.lintFiles(TARGET_DIRS);
  const formatter = await eslint.loadFormatter("stylish");
  const report = await formatter.format(results);
  if (report) console.error(report);

  const tracked = execFileSync("git", ["ls-files", "-z", "--", ...TARGET_DIRS], { cwd: root, encoding: "utf8" }).split("\0");
  const linted = results.map((r) => path.relative(root, r.filePath).split(path.sep).join("/"));
  const unlinted = findUnlinted(tracked, linted);
  for (const file of unlinted) console.error(`${file}: ESLintの検査の対象になっていません（eslint.config.mjsを確認してください）`);

  // 警告も失敗にする（`--max-warnings 0`と同じ。docs/ci-cd/test-quality/code-quality-conventions/README.md）
  const problems = results.reduce((sum, r) => sum + r.errorCount + r.warningCount, 0);
  console.log(`ESLint: ${results.length}件のファイル（${TARGET_DIRS.join("・")}）を検査し、問題は${problems}件、検査の漏れは${unlinted.length}件でした`);
  if (problems > 0 || unlinted.length > 0) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { findUnlinted, TARGET_DIRS };
