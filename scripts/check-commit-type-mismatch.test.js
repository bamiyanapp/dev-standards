"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { findMismatch } = require("./check-commit-type-mismatch.js");
const { buildReleaseConfig } = require("../release-config.cjs");

test("docsでSkillやCLAUDE.mdを変えたら、知らせる", () => {
  assert.deepStrictEqual(findMismatch("docs: x", [".claude/skills/commit/SKILL.md", "CLAUDE.md", "docs/a.md"]), [
    ".claude/skills/commit/SKILL.md",
    "CLAUDE.md",
  ]);
});

test("chore・refactorで、参照側へ届くスクリプトやworkflowを変えたら、知らせる", () => {
  assert.strictEqual(findMismatch("chore(ci): x", ["scripts/a.js"]).length, 1);
  assert.strictEqual(findMismatch("refactor: x", [".github/workflows/reusable-ci.yml"]).length, 1);
});

test("正しい種別・届かない変更・テストだけの変更は、知らせない", () => {
  assert.deepStrictEqual(findMismatch("fix(skills): x", [".claude/skills/commit/SKILL.md"]), []);
  assert.deepStrictEqual(findMismatch("ci: x", ["scripts/a.js"]), []);
  assert.deepStrictEqual(findMismatch("docs: x", ["docs/a.md", "README.md"]), []);
  assert.deepStrictEqual(findMismatch("test: x", ["scripts/a.test.js"]), []);
});

// git-conventions の早見表を固定する。設定を変えたら、表もあわせて直す
test("種別ごとのリリースが、Skillの早見表のとおりである", async () => {
  const { analyzeCommits } = await import("@semantic-release/commit-analyzer");
  const config = buildReleaseConfig({ repositoryUrl: "https://example.com/r", gitAssets: ["a"] }).plugins[0][1];
  const release = (type) =>
    analyzeCommits(config, { cwd: process.cwd(), commits: [{ hash: "a", message: `${type}: x` }], logger: { log() {} } });
  const expected = { feat: "minor", fix: "patch", perf: "patch", docs: null, chore: null, refactor: null, style: null, test: null, build: null, ci: null };
  for (const [type, want] of Object.entries(expected)) assert.strictEqual(await release(type), want, type);
});
