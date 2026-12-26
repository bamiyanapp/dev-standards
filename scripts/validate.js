#!/usr/bin/env node
"use strict";

const { checkSkillsLock } = require("./skills-lock.js");
const {
  evaluate: evaluateAiGuideCoverage,
  collectDocIndex,
} = require("./check-ai-guide-coverage.js");
const { findCoverageIssues, loadCoverage } = require("./check-preflight-coverage.js");

const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const errors = [];

function parseFrontmatter(content, filePath) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    errors.push(`${filePath}: frontmatter（--- ... ---）が見つかりません`);
    return {};
  }
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const fieldMatch = line.match(/^([\w-]+):(.*)$/);
    if (fieldMatch) {
      fields[fieldMatch[1]] = fieldMatch[2].trim();
    }
  }
  return fields;
}

function validateClaudeMd() {
  const filePath = path.join(repoRoot, "CLAUDE.md");
  if (!fs.existsSync(filePath)) {
    errors.push("CLAUDE.md が見つかりません");
    return;
  }
  const content = fs.readFileSync(filePath, "utf-8");
  if (content.trim().length === 0) {
    errors.push("CLAUDE.md が空です");
    return;
  }
  if (!content.trimStart().startsWith("#")) {
    errors.push("CLAUDE.md はMarkdownの見出し（# ...）から始まっている必要があります");
  }
}

function validateCommitlintConfig() {
  const filePath = path.join(repoRoot, "commitlint.config.cjs");
  if (!fs.existsSync(filePath)) {
    errors.push("commitlint.config.cjs が見つかりません");
    return;
  }
  let config;
  try {
    config = require(filePath);
  } catch (error) {
    errors.push(`commitlint.config.cjs の読み込みに失敗しました: ${error.message}`);
    return;
  }
  if (!config || typeof config !== "object" || (!config.extends && !config.rules)) {
    errors.push("commitlint.config.cjs は extends または rules を含むオブジェクトをexportする必要があります");
  }
}

function validateSkills() {
  const skillsDir = path.join(repoRoot, ".claude", "skills");
  if (!fs.existsSync(skillsDir)) {
    errors.push(".claude/skills が見つかりません");
    return [];
  }
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const skillDirs = entries.filter((entry) => entry.isDirectory());
  if (skillDirs.length === 0) {
    errors.push(".claude/skills 配下にスキルディレクトリが1つもありません");
    return [];
  }
  for (const entry of skillDirs) {
    const skillMdPath = path.join(skillsDir, entry.name, "SKILL.md");
    if (!fs.existsSync(skillMdPath)) {
      errors.push(`.claude/skills/${entry.name}/SKILL.md が見つかりません`);
      continue;
    }
    const content = fs.readFileSync(skillMdPath, "utf-8");
    const fields = parseFrontmatter(content, skillMdPath);
    if (!fields.name) {
      errors.push(`${skillMdPath}: frontmatterに name がありません`);
    } else if (fields.name !== entry.name) {
      errors.push(
        `${skillMdPath}: frontmatterのname「${fields.name}」がディレクトリ名「${entry.name}」と一致しません`
      );
    }
    if (!fields.description) {
      errors.push(`${skillMdPath}: frontmatterに description がありません`);
    }
  }
  return skillDirs.map((entry) => entry.name);
}

// CLAUDE.mdの「# Skills (専門手順)」節に列挙されたスキル名一覧を抽出する。
// 節は次の見出し（"# "で始まる行）またはファイル末尾までとする。
function extractSkillsSectionNames(content) {
  const lines = content.split(/\r?\n/);
  const startIndex = lines.findIndex((line) => /^# Skills\b/.test(line));
  if (startIndex === -1) {
    errors.push('CLAUDE.md に "# Skills" セクションが見つかりません');
    return null;
  }
  const names = [];
  for (let i = startIndex + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^# /.test(line)) {
      break;
    }
    const itemMatch = line.match(/^-\s+\*\*([^*]+)\*\*/);
    if (itemMatch) {
      names.push(itemMatch[1]);
    }
  }
  return names;
}

function validateSkillsSectionDrift(skillDirNames) {
  const filePath = path.join(repoRoot, "CLAUDE.md");
  if (!fs.existsSync(filePath)) {
    return;
  }
  const content = fs.readFileSync(filePath, "utf-8");
  const listedNames = extractSkillsSectionNames(content);
  if (listedNames === null) {
    return;
  }
  const listedSet = new Set(listedNames);
  const dirSet = new Set(skillDirNames);
  for (const name of skillDirNames) {
    if (!listedSet.has(name)) {
      errors.push(
        `CLAUDE.mdの"# Skills"セクションに.claude/skills/${name}が記載されていません`
      );
    }
  }
  for (const name of listedNames) {
    if (!dirSet.has(name)) {
      errors.push(
        `CLAUDE.mdの"# Skills"セクションに記載されている${name}が.claude/skills配下に存在しません`
      );
    }
  }
}

// AI駆動開発ガイドのプロンプトと文書導線が切れていないかを確認する。
function validateAiGuideCoverage() {
  const read = (relative) => fs.readFileSync(path.join(repoRoot, relative), "utf-8");
  errors.push(
    ...evaluateAiGuideCoverage({
      curriculum: read("docs/ai/ai-driven-app-curriculum.md"),
      claudeMd: read("CLAUDE.md"),
      ...collectDocIndex(repoRoot),
      exists: (relative) => fs.existsSync(path.join(repoRoot, relative)),
    })
  );
}

// reusable-ci.ymlのジョブとpreflightの対応表がずれていないかを確認する（#2269）
function validatePreflightCoverage() {
  if (!fs.existsSync(path.join(repoRoot, ".github/workflows/reusable-ci.yml"))) return;
  const { checksFor } = require("./preflight.js");
  const items = checksFor([]).map(([name]) => name);
  const { coverage, jobs } = loadCoverage(repoRoot);
  errors.push(...findCoverageIssues(jobs, coverage, items));
}

function main() {
  validateClaudeMd();
  validateCommitlintConfig();
  const skillDirNames = validateSkills();
  validateSkillsSectionDrift(skillDirNames);
  errors.push(...checkSkillsLock());
  validateAiGuideCoverage();
  validatePreflightCoverage();

  if (errors.length > 0) {
    console.error("検証エラー:");
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.log("CLAUDE.md / commitlint.config.cjs / .claude/skills/*/SKILL.md の検証に成功しました");
}

if (require.main === module) main();

module.exports = { parseFrontmatter, extractSkillsSectionNames };
