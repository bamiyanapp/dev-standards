"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

// issue #1936: 依存更新Risk SummaryのSBOMは、変更されたlockfileがちょうど1つなら、サブディレクトリ（frontend/等）でも作る。
// workflowの構造（条件・環境変数・生成ディレクトリ）を、文面で固定する
const workflow = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "reusable-ci.yml"), "utf8");

function stepBlock(name) {
  const start = workflow.indexOf(`- name: ${name}`);
  assert.notEqual(start, -1, `${name} のステップが無い`);
  const next = workflow.indexOf("\n      - name:", start + 1);
  return workflow.slice(start, next === -1 ? undefined : next);
}

test("SBOMを生成する: lockfileが1つのとき（サブディレクトリ含む）に動く", () => {
  const block = stepBlock("SBOMを生成する");
  assert.match(block, /steps\.gate\.outputs\.sbom_dir != ''/);
  assert.doesNotMatch(block, /multi_lockfile/, "複数lockfile用のフラグで止めない");
});

test("SBOMを生成する: 生成するディレクトリは、環境変数で渡し、runへ直接埋め込まない", () => {
  const block = stepBlock("SBOMを生成する");
  assert.match(block, /SBOM_DIR: \$\{\{ steps\.gate\.outputs\.sbom_dir \}\}/);
  assert.match(block, /cd "\$SBOM_DIR"/);
  assert.doesNotMatch(block, /run:[^\n]*\$\{\{/);
});

test("gate: lockfileがちょうど1つのときだけ、そのディレクトリを出力する", () => {
  assert.match(workflow, /core\.setOutput\('sbom_dir', lockPaths\.length === 1 \?/);
  assert.match(workflow, /lockPaths\[0\]\.slice\(0, lockPaths\[0\]\.lastIndexOf\('\/'\)\) : '\.'\)/);
});

test("PRコメント: SBOMが作られたときは、スキップと書かない", () => {
  assert.match(workflow, /fs\.existsSync\('\/tmp\/sbom-section\.md'\)\s*\n\s*\? '\\nブラスト半径は/);
});
