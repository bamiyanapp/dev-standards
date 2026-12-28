#!/usr/bin/env node
// 参照側のリポジトリの文書だけを、静的なサイト（<out>/docs/）にする（issue #2518）。
//
// 使い方: node site/scripts/build-docs-site.js --config <設定JSON> --out <出力先> [--skip-fonts true]
// 設定の項目は、docs/intro/docs-site-generator.mdを参照する。
// 設定のJSONを、generate.js（dev-standardsのハブ・文書サイト生成）が読むため、
// 先に環境変数へ渡してから読み込む。

const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    if (!key.startsWith("--") || argv[index + 1] === undefined) {
      throw new Error(`引数の形が正しくありません: ${key}`);
    }
    args[key.slice(2)] = argv[index + 1];
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.config || !args.out) {
    throw new Error("使い方: build-docs-site.js --config <設定JSON> --out <出力先>");
  }
  process.env.DOCS_SITE_CONFIG = path.resolve(args.config);
  const generate = require("./generate.js");
  const distDir = path.resolve(args.out);
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  const collected = generate.writeDocsSite(distDir);
  // フォントは、site/で npm ci した依存から複製する。テストなど依存を入れない環境では、
  // --skip-fonts true で省く（公開用のサイトでは、省かない）
  if (args["skip-fonts"] !== "true") generate.copyFontAssets(distDir);
  const avatar = generate.docsConfig.avatar;
  if (avatar) {
    const from = path.resolve(path.dirname(process.env.DOCS_SITE_CONFIG), avatar);
    fs.copyFileSync(from, path.join(distDir, generate.AVATAR_FILE));
  }
  console.log(`${distDir}に、${collected.docs.length}件の文書サイトを生成しました`);
}

if (require.main === module) {
  main();
}

module.exports = { parseArgs };
