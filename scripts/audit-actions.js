#!/usr/bin/env node
"use strict";

// Actionsの参照と権限を監査する（dev-standards#2258）。
// 外部のactionは、タグではなくコミットSHAで固定するのが望ましい。
// タグは、後から差し替えられるためである。
// 権限は、ワークフローごとに明記する。
// まず一覧を出し、固定は手動確認で進める（workflow変更のため）。
//
// 使い方: node scripts/audit-actions.js

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

function isUnpinnedExternal(ref) {
  if (ref.startsWith("./") || ref.startsWith("$/")) return false;
  if (ref.startsWith("bamiyanapp/dev-standards/")) return false;
  const at = ref.lastIndexOf("@");
  if (at < 0) return false;
  return !/^[0-9a-f]{40}$/.test(ref.slice(at + 1));
}

// files: [{ path, content }]
function auditActions(files) {
  const unpinned = [];
  const noPermissions = [];
  for (const file of files) {
    if (!/^permissions:/m.test(file.content)) noPermissions.push(file.path);
    for (const match of file.content.matchAll(/uses:\s*([^\s#]+)/g)) {
      if (isUnpinnedExternal(match[1])) unpinned.push({ path: file.path, ref: match[1] });
    }
  }
  return { unpinned, noPermissions };
}

function main() {
  const dir = path.join(ROOT, ".github/workflows");
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".yml"))
    .map((name) => ({
      path: `.github/workflows/${name}`,
      content: fs.readFileSync(path.join(dir, name), "utf8"),
    }));
  const { unpinned, noPermissions } = auditActions(files);
  const byRef = new Map();
  for (const item of unpinned) byRef.set(item.ref, (byRef.get(item.ref) || 0) + 1);
  console.log(`SHAで固定されていない外部actionは、${byRef.size}種類・${unpinned.length}箇所です`);
  for (const [ref, count] of [...byRef].sort((a, b) => b[1] - a[1])) {
    console.log(`- ${ref}: ${count}箇所`);
  }
  console.log(`permissionsの無いワークフローは、${noPermissions.length}件です`);
  for (const file of noPermissions) console.log(`- ${file}`);
}

if (require.main === module) main();

module.exports = { auditActions };
