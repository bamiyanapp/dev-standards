"use strict";

// 参照側への取り込み一覧（docs/intro/adoption-checklist.md）の、記載漏れを検知する（#2560）。
// 新しい共有物（symlink・コピー・再利用workflow）を足して、一覧へ載せ忘れると、失敗する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const DOC = path.join(ROOT, "docs/intro/adoption-checklist.md");

function doc() {
  return fs.readFileSync(DOC, "utf-8");
}

function manifest() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "sync-manifest.json"), "utf-8"));
}

test("sync-manifest.jsonの、すべての取り込み対象が、一覧に載っている", () => {
  const { symlinks, symlinkAllInDir, copies } = manifest();
  const sources = [...symlinks, ...symlinkAllInDir, ...copies].map((entry) => entry.source);
  const text = doc();
  const missing = sources.filter((source) => !text.includes(`\`${source}\``));
  assert.deepEqual(missing, [], `一覧に載っていない取り込み対象: ${missing.join(", ")}`);
});

test("すべての再利用workflowが、一覧に載っている", () => {
  const names = fs
    .readdirSync(path.join(ROOT, ".github/workflows"))
    .filter((name) => /^reusable-.*\.yml$/.test(name));
  const text = doc();
  const missing = names.filter((name) => !text.includes(`\`${name}\``));
  assert.deepEqual(missing, [], `一覧に載っていない再利用workflow: ${missing.join(", ")}`);
});

test("参照側に置く秘密と、確かめ方が、一覧に載っている", () => {
  const text = doc();
  for (const word of [
    "BOT_TOKEN",
    "CLAUDE_CODE_OAUTH_TOKEN",
    "ANTHROPIC_API_KEY",
    "bootstrap.js --check",
    "enable_standards_check",
  ]) {
    assert.ok(text.includes(word), `一覧に「${word}」がありません`);
  }
});

test("一覧から、再利用workflowを1つ消すと、検知して失敗する（検知の自己確認）", () => {
  const names = fs
    .readdirSync(path.join(ROOT, ".github/workflows"))
    .filter((name) => /^reusable-.*\.yml$/.test(name));
  const removed = names[0];
  const broken = doc().split(`\`${removed}\``).join("");
  const missing = names.filter((name) => !broken.includes(`\`${name}\``));
  assert.deepEqual(missing, [removed]);
});

test("一覧から、取り込み対象を1つ消すと、検知して失敗する（検知の自己確認）", () => {
  const { symlinks } = manifest();
  const removed = symlinks[0].source;
  const broken = doc().split(`\`${removed}\``).join("");
  assert.ok(!broken.includes(`\`${removed}\``));
  assert.ok(doc().includes(`\`${removed}\``), "元の一覧には載っている");
});

test("READMEの導入方法から、一覧へ辿れる", () => {
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf-8");
  assert.ok(readme.includes("docs/intro/adoption-checklist.md"));
});
