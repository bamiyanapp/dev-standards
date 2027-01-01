"use strict";

// 再利用workflow（reusable-*.yml）が、入力リファレンスか、扱う範囲の案内の表に載っていることを確かめる（#2572）。
// 新しい再利用workflowを足して、文書へ載せ忘れると、失敗する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const WORKFLOWS_DIR = path.join(ROOT, ".github", "workflows");
const REFERENCE_DIR = path.join(
  ROOT,
  "docs/ai-ops/automerge/reusable-workflows-reference"
);

function reusableWorkflows() {
  return fs
    .readdirSync(WORKFLOWS_DIR)
    .filter((name) => /^reusable-.*\.yml$/.test(name))
    .sort();
}

function referenceFiles() {
  return fs
    .readdirSync(REFERENCE_DIR)
    .filter((name) => name.endsWith(".md"))
    .map((name) => path.join(REFERENCE_DIR, name));
}

function referenceText() {
  return referenceFiles()
    .map((file) => fs.readFileSync(file, "utf-8"))
    .join("\n");
}

// 案内の表の行: | `reusable-xxx.yml` | [見出し](相対パス) |
function scopeRows(text) {
  const rows = [];
  const pattern = /^\| `(reusable-[a-z-]+\.yml)` \| \[[^\]]*\]\(([^)]+)\) \|$/gm;
  for (const match of text.matchAll(pattern)) {
    rows.push({ workflow: match[1], link: match[2] });
  }
  return rows;
}

test("すべての再利用workflowが、入力リファレンスに載っている", () => {
  const text = referenceText();
  const missing = reusableWorkflows().filter((name) => !text.includes(name));
  assert.deepEqual(missing, [], `リファレンスに載っていない再利用workflow: ${missing.join(", ")}`);
});

test("案内の表の行は、実在する文書へ案内し、その文書がworkflow名を書いている", () => {
  const rows = scopeRows(
    fs.readFileSync(
      path.join(REFERENCE_DIR, "reusable-workflows-reference-01.md"),
      "utf-8"
    )
  );
  assert.ok(rows.length > 0, "案内の表が見つかりません");
  const problems = [];
  for (const { workflow, link } of rows) {
    const target = path.resolve(REFERENCE_DIR, link.split("#")[0]);
    if (!fs.existsSync(target)) {
      problems.push(`${workflow}: リンク先が実在しません（${link}）`);
      continue;
    }
    if (!fs.readFileSync(target, "utf-8").includes(workflow)) {
      problems.push(`${workflow}: リンク先の文書が、workflow名を書いていません（${link}）`);
    }
  }
  assert.deepEqual(problems, []);
});

test("案内の表の行は、実在する再利用workflowだけを指す", () => {
  const rows = scopeRows(
    fs.readFileSync(
      path.join(REFERENCE_DIR, "reusable-workflows-reference-01.md"),
      "utf-8"
    )
  );
  const existing = new Set(reusableWorkflows());
  const unknown = rows.map((row) => row.workflow).filter((name) => !existing.has(name));
  assert.deepEqual(unknown, []);
});
