"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { computeSkillHash, checkSkillsLock } = require("./skills-lock.js");

function tmpRepo(skills, lock) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skills-lock-"));
  for (const [rel, body] of Object.entries(skills)) {
    fs.mkdirSync(path.dirname(path.join(root, ".claude", "skills", rel)), { recursive: true });
    fs.writeFileSync(path.join(root, ".claude", "skills", rel), body);
  }
  if (lock) fs.writeFileSync(path.join(root, "skills-lock.json"), JSON.stringify(lock));
  return root;
}

const sha = (...parts) => {
  const hash = crypto.createHash("sha256");
  for (const part of parts) hash.update(part);
  return hash.digest("hex");
};

test("computeSkillHash: 単一ファイルは、「SKILL.md + 内容」のSHA-256", () => {
  const root = tmpRepo({ "a/SKILL.md": "hello" });
  assert.equal(computeSkillHash(path.join(root, ".claude/skills/a")), sha("SKILL.md", "hello"));
});

test("computeSkillHash: 複数ファイルは、相対パスの昇順で、「パス → 内容」を連ねる（サブディレクトリを含む）", () => {
  const root = tmpRepo({ "a/SKILL.md": "m", "a/z.md": "Z", "a/sub/x.txt": "X" });
  assert.equal(computeSkillHash(path.join(root, ".claude/skills/a")), sha("SKILL.md", "m", "sub/x.txt", "X", "z.md", "Z"));
});

test("checkSkillsLock: 一致していれば、問題なし。lockが無くても、問題なし", () => {
  const root = tmpRepo({ "a/SKILL.md": "hello" }, { skills: { a: { source: "o/r", computedHash: sha("SKILL.md", "hello") } } });
  assert.deepEqual(checkSkillsLock(root), []);
  assert.deepEqual(checkSkillsLock(fs.mkdtempSync(path.join(os.tmpdir(), "skills-lock-empty-"))), []);
});

test("checkSkillsLock: ファイルが改変されたら、ハッシュ不一致を報告する", () => {
  const root = tmpRepo({ "a/SKILL.md": "changed" }, { skills: { a: { source: "o/r", computedHash: sha("SKILL.md", "hello") } } });
  const problems = checkSkillsLock(root);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /ハッシュが、ファイルと一致しません/);
});

test("checkSkillsLock: lockにあるのに実体が無い・source欠け・ハッシュ欠けを報告する", () => {
  const root = tmpRepo({ "b/SKILL.md": "x" }, { skills: { a: { source: "o/r", computedHash: "00" }, b: { computedHash: "11" }, c: {} } });
  const problems = checkSkillsLock(root);
  assert.equal(problems.length, 3);
  assert.match(problems.join("\n"), /aが、.claude\/skills配下に存在しません/);
  assert.match(problems.join("\n"), /bに、source・computedHashが必要です/);
});
