"use strict";

// PRを出す前に、CIで落ちやすい検査をローカルでまとめて実行する。
// 使い方: node scripts/preflight.js [変更ファイル...]
// ファイルを指定すると、その範囲に関係する検査だけを実行する。省略時は全体を実行する。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

function checksFor(files) {
  const all = files.length === 0;
  const has = (pattern) => all || files.some((file) => pattern.test(file));
  const checks = [];
  if (has(/\.md$/)) checks.push(["textlint", "npx", ["textlint", "--rulesdir", "textlint-rules", "--config", "textlint.config.cjs", "docs/*.md", "README.md", "CLAUDE.md", ".claude/skills/**/*.md"]]);
  if (has(/^docs\//)) checks.push(["ドキュメント到達性（README目次）", process.execPath, ["-e", `
    const fs=require("fs");
    const readme=fs.readFileSync("README.md","utf8");
    const missing=fs.readdirSync("docs").filter((f)=>f.endsWith(".md")&&!readme.includes("docs/"+f));
    if(missing.length){console.error("README目次に無いdocs: "+missing.join(", "));process.exit(1);}
  `]]);
  if (has(/\.ya?ml$/)) checks.push(["workflow lint", process.execPath, ["scripts/check-workflows.js"]]);
  if (has(/\.css$/)) checks.push(["stylelint", "npx", ["stylelint", "--config", "stylelint.config.cjs", "shared/ui/*.css"]]);
  if (has(/\.(js|jsx|json)$/)) {
    checks.push(["validate", process.execPath, ["scripts/validate.js"]]);
    const tests = all
      ? ["--test", "scripts/*.test.js"]
      : ["--test", ...files.filter((f) => f.endsWith(".test.js"))];
    if (all || tests.length > 1) checks.push(["node --test", process.execPath, tests]);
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
}

if (require.main === module) main();

module.exports = { checksFor };
