#!/usr/bin/env node
"use strict";

// PWA設定（manifest・sw-config）の漏れを検査する（dev-standards#2265）。
// 参照側のCIから呼べる形にする。
//
// 使い方:
//   node scripts/check-pwa-config.js <manifest.jsonのパス> [sw-configのパス]
// manifestは、.jsonと.webmanifestのどちらでもよい。
// sw-configは、キャッシュ範囲（cache・precache・runtimeCaching等）を含むJSONかJSである。

const fs = require("node:fs");

const REQUIRED_FIELDS = ["name", "short_name", "start_url", "display", "theme_color", "background_color"];
const REQUIRED_ICON_SIZES = [192, 512];

function iconSizes(manifest) {
  const sizes = new Set();
  for (const icon of manifest.icons || []) {
    for (const size of String(icon.sizes || "").split(/\s+/)) {
      const match = /^(\d+)x\d+$/.exec(size);
      if (match) sizes.add(Number(match[1]));
    }
  }
  return sizes;
}

function checkManifest(manifest) {
  const issues = [];
  for (const field of REQUIRED_FIELDS) {
    if (!manifest[field]) issues.push(`manifestに${field}がありません`);
  }
  const sizes = iconSizes(manifest);
  for (const size of REQUIRED_ICON_SIZES) {
    if (!sizes.has(size)) issues.push(`manifestに${size}x${size}のアイコンがありません`);
  }
  const maskable = (manifest.icons || []).some((icon) => String(icon.purpose || "").includes("maskable"));
  if (!maskable) issues.push("manifestにmaskableのアイコンがありません");
  return issues;
}

function checkSwConfig(text) {
  const issues = [];
  if (!/cache|precache|runtimeCaching/i.test(text)) {
    issues.push("sw-configにキャッシュ範囲の指定がありません");
  }
  if (/cacheFirst|CacheFirst/i.test(text) && !/api|network/i.test(text)) {
    issues.push("sw-configが全てキャッシュ優先です。APIはネットワーク優先にしてください");
  }
  return issues;
}

function main(argv) {
  const [manifestPath, swConfigPath] = argv;
  if (!manifestPath) {
    console.error("使い方: node scripts/check-pwa-config.js <manifest.json> [sw-config]");
    process.exit(2);
  }
  const issues = checkManifest(JSON.parse(fs.readFileSync(manifestPath, "utf8")));
  if (swConfigPath) issues.push(...checkSwConfig(fs.readFileSync(swConfigPath, "utf8")));
  if (issues.length > 0) {
    for (const issue of issues) console.error(issue);
    process.exit(1);
  }
  console.log("PWA設定の漏れはありません");
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { checkManifest, checkSwConfig };
