"use strict";

// skills-lock.json（外部から取り込んだスキルの出典とハッシュ）の検査（dev-standards#1718）。
// ハッシュは、スキルのディレクトリ内の全ファイルを、相対パス（/区切り）の昇順に並べ、
// ファイルごとに「相対パス → 内容」の順でSHA-256へ流し込んだ値。単一ファイル（SKILL.mdだけ）のスキルでは、
// 「SKILL.md + 内容」のSHA-256になる（既存の planning-and-task-breakdown の値と一致する）。
// 外部のスキルは、無改変でコピーする（上流との差を、このハッシュで検知するため）。上流を更新したら、
// ファイルを入れ替え、`node scripts/skills-lock.js hash <名前>` の値を、skills-lock.jsonへ書く。
//
// 使い方:
//   node scripts/skills-lock.js check          lockの全エントリのハッシュを、ファイルと照合する（既定）
//   node scripts/skills-lock.js hash <名前>    指定したスキルのハッシュを出力する

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

function listFiles(dir, base = "") {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((entry) => {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(dir, rel) : [rel];
  });
}

function computeSkillHash(skillDir) {
  const hash = crypto.createHash("sha256");
  for (const rel of listFiles(skillDir).sort()) {
    hash.update(rel);
    hash.update(fs.readFileSync(path.join(skillDir, rel)));
  }
  return hash.digest("hex");
}

// lockの各エントリを、.claude/skills/<名前>/ の実体と照合し、問題の文言の配列を返す
function checkSkillsLock(root = repoRoot) {
  const lockPath = path.join(root, "skills-lock.json");
  if (!fs.existsSync(lockPath)) return [];
  const lock = JSON.parse(fs.readFileSync(lockPath, "utf-8"));
  const problems = [];
  for (const [name, entry] of Object.entries(lock.skills ?? {})) {
    const dir = path.join(root, ".claude", "skills", name);
    if (!fs.existsSync(dir)) {
      problems.push(`skills-lock.jsonの${name}が、.claude/skills配下に存在しません`);
      continue;
    }
    if (!entry.source || !entry.computedHash) {
      problems.push(`skills-lock.jsonの${name}に、source・computedHashが必要です`);
      continue;
    }
    const actual = computeSkillHash(dir);
    if (actual !== entry.computedHash) {
      problems.push(`skills-lock.jsonの${name}のハッシュが、ファイルと一致しません（記録: ${entry.computedHash.slice(0, 12)}…、実際: ${actual.slice(0, 12)}…）。外部のスキルは、無改変で取り込むこと。上流を更新したときは、skills-lock.jsonを更新する`);
    }
  }
  return problems;
}

module.exports = { computeSkillHash, checkSkillsLock };

if (require.main === module) {
  const [command = "check", name] = process.argv.slice(2);
  if (command === "hash") {
    if (!name) {
      console.error("使い方: node scripts/skills-lock.js hash <スキル名>");
      process.exit(2);
    }
    console.log(computeSkillHash(path.join(repoRoot, ".claude", "skills", name)));
  } else {
    const problems = checkSkillsLock();
    if (problems.length > 0) {
      for (const problem of problems) console.error(`  - ${problem}`);
      process.exit(1);
    }
    console.log("skills-lock.jsonの検証に成功しました");
  }
}
