"use strict";

// workflowの差分（PRのpatch）を読む、共通の部品。
// autoMergePolicy.js（Renovateの版の数字だけの置き換え・#2278）と、
// workflowChangePolicy.js（安全な型だけの変更・#2279）が使う。

const WORKFLOW_FILE = /^\.github\/workflows\/[^/]+\.ya?ml$/;

// 版は、`vX.Y.Z`だけ。`@main`・SHA・`v1.2.3-evil`・行末のコメントは、当てはまらない
const PIN_LINE = /^([ \t]*(?:-[ \t]+)?uses:[ \t]+bamiyanapp\/dev-standards\/[A-Za-z0-9_./-]+@)v(\d+)\.(\d+)\.(\d+)[ \t]*$/;
const SELF_REF_LINE = /^([ \t]*self_ref:[ \t]*["']?)v(\d+)\.(\d+)\.(\d+)(["']?[ \t]*)$/;

function parseVersionLine(line) {
  const pin = PIN_LINE.exec(line);
  if (pin) return { prefix: pin[1], suffix: "", version: pin.slice(2, 5).map(Number) };
  const selfRef = SELF_REF_LINE.exec(line);
  if (selfRef) return { prefix: selfRef[1], suffix: selfRef[5], version: selfRef.slice(2, 5).map(Number) };
  return null;
}

function compareVersions(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

// 同じメジャーの中で、新しい版へ上げる、1行の置き換えか
function isVersionBumpPair(removedLine, addedLine) {
  const before = parseVersionLine(removedLine);
  const after = parseVersionLine(addedLine);
  if (!before || !after || before.prefix !== after.prefix || before.suffix !== after.suffix) return null;
  if (before.version[0] !== after.version[0] || compareVersions(after.version, before.version) <= 0) return null;
  return after.version;
}

// patchを、「変更のかたまり」（周りの行にはさまれた、連続する - と + の行）に分ける。
// 読めない行（"\ No newline at end of file" など）があれば、null を返す
function parseChangeBlocks(patch) {
  if (typeof patch !== "string" || patch === "") return null;
  const blocks = [];
  let current = null;
  const flush = () => {
    if (current && (current.removed.length > 0 || current.added.length > 0)) blocks.push(current);
    current = null;
  };
  for (const line of patch.split("\n")) {
    if (line.startsWith("@@") || line.startsWith(" ") || line === "") {
      flush();
      continue;
    }
    if (!line.startsWith("-") && !line.startsWith("+")) return null;
    if (!current) current = { removed: [], added: [] };
    current[line.startsWith("-") ? "removed" : "added"].push(line.slice(1));
  }
  flush();
  return blocks;
}

module.exports = { WORKFLOW_FILE, parseVersionLine, compareVersions, isVersionBumpPair, parseChangeBlocks };
