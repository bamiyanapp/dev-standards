#!/usr/bin/env node
"use strict";

/**
 * PRの件名の種別が「リリースしない種別」なのに、参照側へ届くファイルを変えているときに知らせる（#2575）。
 * 報告のみで、終了コードは常に0。対応表の正本は、git-conventions の Skill。
 * 環境変数: PR_TITLE、BASE_SHA
 */
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

// dev-standards自身で、新しいタグが切られない種別。ciは、dev-standardsではパッチ版を切る（.releaserc.cjs）
const NO_RELEASE_TYPES = ["docs", "chore", "refactor", "style", "test", "build", "revert"];

const DELIVERED = [
  /^\.claude\/skills\//,
  /^CLAUDE\.md$/,
  /^scripts\/(?!.*\.test\.js$)/,
  /^\.github\/workflows\/reusable-/,
  /^\.github\/actions\/(?!.*\.test\.js$)/,
  /^shared\/(?!.*\.test\.)/,
  /^textlint-rules\/(?!.*\.test\.js$)/,
  /^(textlint\.config\.cjs|eslint\.config\.js|stylelint\.config\.cjs|commitlint\.config\.cjs|release-config\.cjs)$/,
];

/** 件名の種別が、リリースしない種別なら返す。「!」つき（破壊的変更）は、版が切られる設定の見直しを人がするため、対象のまま */
function noReleaseType(title) {
  const type = /^([A-Za-z]+)(\([^)]*\))?!?:/.exec(title || "")?.[1]?.toLowerCase();
  return type && NO_RELEASE_TYPES.includes(type) ? type : null;
}

/** 知らせる対象のファイル。種別が合っていれば、空 */
function findMismatch(title, files) {
  return noReleaseType(title) ? files.filter((file) => DELIVERED.some((pattern) => pattern.test(file))) : [];
}

function main() {
  const { PR_TITLE: title, BASE_SHA: base, GITHUB_STEP_SUMMARY: summary } = process.env;
  if (!title || !base) return console.log("PR_TITLEかBASE_SHAが無いため、確認しません。");
  const files = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter(Boolean);
  const found = findMismatch(title, files);
  if (found.length === 0) return console.log("種別と変更の中身に、食い違いはありません。");
  const message = `PRの件名の種別（${noReleaseType(title)}）は、新しいタグを切りません。参照側へ届ける変更は、feat か fix にしてください`;
  console.log(`::warning title=コミット種別とリリースの食い違い::${message}（対象 ${found.length}件）`);
  const list = found.map((file) => "- `" + file + "`").join("\n");
  if (summary) fs.appendFileSync(summary, `${message}\n\n${list}\n`);
}

if (require.main === module) main();

module.exports = { findMismatch, noReleaseType };
