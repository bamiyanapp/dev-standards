"use strict";

// PRを出す前に、CIで落ちやすい検査をローカルでまとめて実行する。
// 使い方: node scripts/preflight.js [変更ファイル...]
// ファイルを指定すると、その範囲に関係する検査だけを実行する。省略時は全体を実行する。
// 変更した実装ファイルに対応するテスト（foo.js -> foo.test.js、foo.jsx -> foo.test.jsx）も実行する。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

function normalize(file) {
  return file.replace(/\\/g, "/").replace(/^\.\//, "");
}

// 変更ファイルから、実行すべきテストファイルを求める。
// テストファイル自身の変更はそのまま、実装ファイルの変更は同名のテストへ対応付ける。
// 存在しないテスト（削除されたテスト等）は除く。existsはテスト用に差し替え可能。
function testFilesFor(files, exists = fs.existsSync) {
  const nodeTests = [];
  const vitestTests = [];
  const push = (list, file) => {
    if (!list.includes(file)) list.push(file);
  };
  for (const rawFile of files) {
    const file = normalize(rawFile);
    if (file.endsWith(".test.jsx")) {
      push(vitestTests, file);
    } else if (file.endsWith(".test.js")) {
      push(nodeTests, file);
    } else if (file.endsWith(".jsx")) {
      const candidate = file.replace(/\.jsx$/, ".test.jsx");
      if (exists(candidate)) push(vitestTests, candidate);
    } else if (/\.(js|cjs|mjs)$/.test(file)) {
      const candidate = file.replace(/\.(js|cjs|mjs)$/, ".test.js");
      if (exists(candidate)) push(nodeTests, candidate);
    }
  }
  return { nodeTests, vitestTests };
}

// workflowと依存の変更で走らせる検査。道具の版は、CIがnpxで固定した版が、lockfileとずれていないかを調べる（#2254）
function workflowChecks(has) {
  const checks = [];
  if (has(/\.ya?ml$/)) checks.push(["workflow lint", process.execPath, ["scripts/check-workflows.js"]]);
  if (has(/\.ya?ml$/) || has(/^package(-lock)?\.json$/)) checks.push(["道具の版", process.execPath, ["scripts/check-tool-versions.js"]]);
  return checks;
}

// CIの「静的 mermaid図」が落とす、図の画像リンクの食い違いを、手元で確かめる（#2269）。
// 文書を分割・改名すると、画像の名前が変わる。ci.ymlのmermaid_doc_pathsに登録された文書が対象になる
function mermaidChecks(has) {
  if (!has(/\.md$/) && !has(/^\.github\/workflows\/ci\.yml$/)) return [];
  return [["mermaid図の画像リンク", process.execPath, ["scripts/check-mermaid-image-links.js", "--registered"]]];
}

function checksFor(rawFiles, exists = fs.existsSync) {
  const files = rawFiles.map(normalize);
  const all = files.length === 0;
  const has = (pattern) => all || files.some((file) => pattern.test(file));
  const checks = [];
  // 文章チェックは、Markdownだけでなくtextlint設定・独自ルールの変更でも走らせる
  if (has(/\.md$/) || has(/^textlint\.config\.cjs$/) || has(/^textlint-rules\//)) {
    checks.push(["textlint", "npx", ["textlint", "--rulesdir", "textlint-rules", "--config", "textlint.config.cjs", "docs/**/*.md", "README.md", "CLAUDE.md", ".claude/skills/**/*.md"]]);
  }
  // 索引への到達性は、docs追加時だけでなく索引自体の編集時にも確かめる。
  // docs/配下の各文書（索引と分割ファイルを除く）は、分類・小分類・
  // AI駆動開発ガイドのいずれかの索引からリンクされていること
  if (has(/^docs\//) || has(/^README\.md$/)) checks.push(["ドキュメント到達性（索引）", process.execPath, ["-e", `
    const fs=require("fs"),path=require("path");
    const walk=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap((e)=>
      e.isDirectory()?(e.name==="generated"?[]:walk(path.join(dir,e.name))):[path.join(dir,e.name)]);
    const files=walk("docs").map((f)=>f.split(path.sep).join("/"));
    const indexes=files.filter((f)=>f.endsWith("/README.md")||f==="docs/README.md");
    const linked=new Set();
    for(const index of indexes){
      const dir=path.posix.dirname(index);
      for(const m of fs.readFileSync(index,"utf8").matchAll(/\\]\\(([^)\\s]+)\\)/g)){
        linked.add(path.posix.normalize(path.posix.join(dir,m[1].split("#")[0])));
      }
    }
    const missing=files.filter((f)=>f.endsWith(".md")&&!indexes.includes(f)
      &&!/\\/([^/]+)\\/\\1-\\d+\\.md$/.test(f)&&!linked.has(f));
    if(missing.length){console.error("索引に無いdocs: "+missing.join(", "));process.exit(1);}
  `]]);
  checks.push(...mermaidChecks(has));
  checks.push(...workflowChecks(has));
  if (has(/\.css$/) || has(/^stylelint\.config\.cjs$/)) checks.push(["stylelint", "npx", ["stylelint", "--config", "stylelint.config.cjs", "shared/ui/*.css"]]);
  if (has(/\.(js|cjs|mjs|jsx|json)$/)) {
    checks.push(["validate", process.execPath, ["scripts/validate.js"]]);
    // ESLintは、CIの静的ジョブで落ちやすい。preflightでも同じ範囲を検査する（#2269）
    if (has(/\.(js|cjs|mjs|jsx)$/)) checks.push(["lint:js", process.execPath, ["scripts/lint-js.js"]]);
    if (all) {
      // package.jsonのtestスクリプトと同じ範囲を対象にする
      checks.push(["node --test", process.execPath, ["--test", "*.test.js", "scripts/*.test.js", ".github/actions/*/*.test.js", "shared/*/*.test.js"]]);
      checks.push(["vitest", "npx", ["vitest", "run"]]);
    } else {
      const { nodeTests, vitestTests } = testFilesFor(files, exists);
      if (nodeTests.length > 0) checks.push(["node --test", process.execPath, ["--test", ...nodeTests]]);
      if (vitestTests.length > 0) checks.push(["vitest", "npx", ["vitest", "run", ...vitestTests]]);
    }
  }
  return checks;
}

function main() {
  const files = process.argv.slice(2);
  const checks = checksFor(files);
  if (checks.length === 0) {
    console.log("対象の検査はありません。");
    return;
  }
  let failed = 0;
  for (const [name, command, args] of checks) {
    console.log(`\n== ${name}`);
    try {
      execFileSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
    } catch {
      failed++;
      console.error(`✖ ${name} が失敗しました`);
    }
  }
  if (failed > 0) {
    console.error(`\n${failed}件の検査が失敗しました。直してからPRを出してください。`);
    process.exit(1);
  }
  console.log("\nすべての検査が成功しました。");
  // CIのジョブのうち、preflightが覆っていない範囲を表示する（#2269）
  try {
    const { loadCoverage, uncoveredJobs } = require("./check-preflight-coverage.js");
    const uncovered = uncoveredJobs(loadCoverage().coverage);
    console.log(`\npreflightが覆っていないCIジョブ（${uncovered.length}件。CIで確認する）:`);
    for (const { job, reason } of uncovered) console.log(`- ${job}: ${reason}`);
  } catch {
    // 対応表が読めない環境では、表示だけを省く。照合自体はvalidateが行う
  }
}

if (require.main === module) main();

module.exports = { checksFor, testFilesFor };
