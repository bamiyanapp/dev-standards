"use strict";

// dev-standards#2607: skillの文書から、skillのフォルダの外へ出る相対リンクを禁止する。
// 参照側では、.claude/skills/<名前>がsymlinkで取り込まれる。相対リンクは、参照側の
// ルートから見て解決されるため、dev-standardsのdocs/への相対リンクは、リンク切れになる
// （#880・#883で絶対URLにした約束の、再発の防止）。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const skillsDir = path.join(__dirname, "../.claude/skills");
// ../../ 以上で、skillのフォルダの外（docs/やリポジトリのルート）へ出るリンク
const ESCAPING_LINK = /\]\(((?:\.\.\/){2,}[^)\s]*)\)/g;

function markdownFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(full);
    return entry.name.endsWith(".md") ? [full] : [];
  });
}

test("skillの文書に、skillのフォルダの外へ出る相対リンクが無い", () => {
  const violations = [];
  for (const file of markdownFiles(skillsDir)) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(ESCAPING_LINK)) {
      violations.push(`${path.relative(path.join(__dirname, ".."), file)}: ${match[1]}`);
    }
  }
  assert.deepEqual(
    violations,
    [],
    "参照側でリンク切れになります。https://github.com/bamiyanapp/dev-standards/blob/main/... の絶対URLにしてください:\n" +
      violations.join("\n"),
  );
});

test("検出の正規表現が、外へ出る相対リンクだけに当たる", () => {
  const hit = (text) => [...text.matchAll(ESCAPING_LINK)].length;
  assert.equal(hit("[a](../../../docs/x.md)"), 1);
  assert.equal(hit("[a](../../docs/x.md)"), 1);
  assert.equal(hit("[a](../commit/SKILL.md)"), 0);
  assert.equal(hit("[a](https://example.com/a/../../b)"), 0);
  assert.equal(hit("[a](./x.md)"), 0);
});
