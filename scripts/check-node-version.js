"use strict";

// Node.jsの版の正（.node-version）と、workflowの指定がずれていないかを確かめる（dev-standards#2256）。
// 対象は、node-versionのリテラルと、node_version系の入力の既定値である。
// 式（${{ ... }}）と空の既定値は、呼び出し側の指定に任せるため対象外にする。
// 例外は、行末のコメント「# node-version-exception: 理由」で許す。

const fs = require("node:fs");
const path = require("node:path");

const LITERAL = /node-version:\s*["']?(\d+)/;
const INPUT_NAME = /^(\s*)(?:node_version|semantic_release_node_version):\s*$/;
const DEFAULT_VALUE = /^\s*default:\s*["']?(\d*)/;

function commentOf(line) {
  const index = line.indexOf("#");
  return index >= 0 ? line.slice(index) : null;
}

function isException(comment) {
  return Boolean(comment && /node-version-exception:\s*\S/.test(comment));
}

// files: [{ name, content }]。expected: ".node-version"の中身（例: "26"）
function findNodeVersionIssues(files, expected) {
  const issues = [];
  for (const file of files) {
    const lines = file.content.split("\n");
    let inputIndent = null;
    lines.forEach((line, index) => {
      const literal = LITERAL.exec(line);
      if (literal && literal[1] !== expected && !isException(commentOf(line))) {
        issues.push(`${file.name}:${index + 1}: node-versionが${literal[1]}で、.node-version（${expected}）と違います`);
      }
      const input = INPUT_NAME.exec(line);
      if (input) inputIndent = input[1].length;
      else if (inputIndent !== null) {
        const indent = line.length - line.trimStart().length;
        if (line.trim() && indent <= inputIndent) inputIndent = null;
        else {
          const fallback = DEFAULT_VALUE.exec(line);
          if (fallback && fallback[1] && fallback[1] !== expected && !isException(commentOf(line))) {
            issues.push(
              `${file.name}:${index + 1}: node_versionの既定値が${fallback[1]}で、.node-version（${expected}）と違います`,
            );
            inputIndent = null;
          }
        }
      }
    });
  }
  return issues;
}

function checkNodeVersion(repoRoot) {
  const versionFile = path.join(repoRoot, ".node-version");
  if (!fs.existsSync(versionFile)) return [];
  const expected = fs.readFileSync(versionFile, "utf8").trim();
  const workflowsDir = path.join(repoRoot, ".github", "workflows");
  if (!fs.existsSync(workflowsDir)) return [];
  // 適用待ちのpending patchが触るworkflowは、適用後にそろうため対象外にする。
  // パッチの鮮度は、pending-workflow-patchesの検査で見る
  const pendingDir = path.join(repoRoot, ".github", "pending-workflow-patches");
  const pendingText = fs.existsSync(pendingDir)
    ? fs
        .readdirSync(pendingDir)
        .filter((name) => name.endsWith(".patch"))
        .map((name) => fs.readFileSync(path.join(pendingDir, name), "utf8"))
        .join("\n")
    : "";
  const files = fs
    .readdirSync(workflowsDir)
    .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
    .filter((name) => !pendingText.includes(`.github/workflows/${name}`))
    .sort()
    .map((name) => ({ name: `.github/workflows/${name}`, content: fs.readFileSync(path.join(workflowsDir, name), "utf8") }));
  return findNodeVersionIssues(files, expected);
}

module.exports = { findNodeVersionIssues, checkNodeVersion };
