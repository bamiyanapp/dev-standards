"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { checksFor, testFilesFor } = require("./preflight.js");

const names = (checks) => checks.map(([name]) => name);
const alwaysExists = () => true;
const neverExists = () => false;

test("変更ファイルに応じて検査を選ぶ", () => {
  assert.deepEqual(names(checksFor(["docs/foo.md"])), ["textlint", "ドキュメント到達性（索引）", "mermaid図の画像リンク"]);
  assert.deepEqual(names(checksFor(["scripts/foo.js"], neverExists)), ["validate", "lint:js"]);
  assert.deepEqual(names(checksFor(["scripts/foo.test.js"])), ["validate", "lint:js", "node --test"]);
  assert.ok(checksFor([]).length >= 5);
});

test("README.mdの編集でもドキュメント到達性を確かめる", () => {
  assert.ok(names(checksFor(["README.md"])).includes("ドキュメント到達性（索引）"));
});

test("textlint設定・独自ルールの変更で文章チェックを走らせる", () => {
  assert.ok(names(checksFor(["textlint.config.cjs"], neverExists)).includes("textlint"));
  assert.ok(names(checksFor(["textlint-rules/max-lines.js"], neverExists)).includes("textlint"));
});

test("stylelint設定の変更でstylelintを走らせる", () => {
  assert.ok(names(checksFor(["stylelint.config.cjs"], neverExists)).includes("stylelint"));
});

test("実装ファイルの変更で対応するテストを実行する", () => {
  const checks = checksFor(["scripts/foo.js", "release-config.cjs", "shared/ui/Bar.jsx"], alwaysExists);
  const nodeTest = checks.find(([name]) => name === "node --test");
  assert.deepEqual(nodeTest[2], ["--test", "scripts/foo.test.js", "release-config.test.js"]);
  const vitest = checks.find(([name]) => name === "vitest");
  assert.deepEqual(vitest[2], ["vitest", "run", "shared/ui/Bar.test.jsx"]);
});

test("対応テストが無い実装ファイルではテストを実行しない", () => {
  assert.deepEqual(names(checksFor(["scripts/foo.js"], neverExists)), ["validate", "lint:js"]);
});

test("./付きパスを正規化する", () => {
  assert.ok(names(checksFor(["./README.md"])).includes("ドキュメント到達性（索引）"));
  assert.deepEqual(testFilesFor(["./scripts/foo.js"], alwaysExists).nodeTests, ["scripts/foo.test.js"]);
});

test("同じテストを重複して実行しない", () => {
  const { nodeTests } = testFilesFor(["scripts/foo.js", "scripts/foo.test.js"], alwaysExists);
  assert.deepEqual(nodeTests, ["scripts/foo.test.js"]);
});

test("全体実行ではpackage.jsonのtestと同じ範囲を対象にする", () => {
  const checks = checksFor([]);
  const nodeTest = checks.find(([name]) => name === "node --test");
  assert.deepEqual(nodeTest[2], ["--test", "*.test.js", "scripts/*.test.js", ".github/actions/*/*.test.js", "shared/*/*.test.js"]);
  assert.ok(names(checks).includes("vitest"));
});

test("workflowか依存の変更では、CIの固定の版とlockfileの比較（道具の版）を走らせる（#2254）", () => {
  for (const file of [".github/workflows/reusable-ci.yml", "package.json", "package-lock.json"]) {
    assert.ok(names(checksFor([file], neverExists)).includes("道具の版"), file);
  }
  assert.ok(!names(checksFor(["docs/foo.md"], neverExists)).includes("道具の版"));
});

test("preflightの文章チェックは、リポジトリのlockfileの版のtextlintを使う（版を書かない。CIの固定は、lockfileと一致させる）", () => {
  const [, command, args] = checksFor(["docs/foo.md"], neverExists).find(([name]) => name === "textlint");
  assert.equal(command, "npx");
  assert.equal(args[0], "textlint");
  assert.ok(!args.some((arg) => /@\d/.test(arg)), "preflightのtextlintに、版を書いてはならない");
});

test("Markdownかci.ymlの変更では、mermaid図の画像リンクの食い違いを確かめる（#2269）", () => {
  const itemsFor = (files) => names(checksFor(files, neverExists));
  assert.ok(itemsFor(["docs/ai-ops/README.md"]).includes("mermaid図の画像リンク"));
  assert.ok(itemsFor([".github/workflows/ci.yml"]).includes("mermaid図の画像リンク"));
  assert.ok(itemsFor([]).includes("mermaid図の画像リンク"));
  assert.ok(!itemsFor(["scripts/foo.js"]).includes("mermaid図の画像リンク"));
});
