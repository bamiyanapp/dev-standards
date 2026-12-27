#!/usr/bin/env node
"use strict";

// 共通部品の採用状況を機械的に出す（dev-standards#2253）。
// 部品ごとの検出パターンは scripts/shared-adoption.config.json にある。
// 未採用の理由は scripts/shared-adoption-exceptions.json に記録する。
// 理由が無い未採用は、一覧で「理由なし」と出す。
//
// 使い方:
//   node scripts/shared-adoption.js --root <cloneを並べたディレクトリ>
//   node scripts/shared-adoption.js --github [--write]
// --root は、リポジトリ名のディレクトリが並ぶ場所を走査する。
// --github は、site/apps.json の公開リポジトリを浅くcloneして走査する。
// --write は、結果を docs/intro/shared-adoption-status/ へ、索引と分割ファイルの形で書く。
// 3ページ以上になる文書は、元のMarkdownも索引＋分割ファイルに分ける決まりのためである。
// --json は、機械可読のJSONを標準出力へ出す。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SKIP_DIRS = new Set(["node_modules", ".git", ".claude", "dev-standards", "dist", "build", "coverage"]);
const TARGET_FILE = /\.(?:js|cjs|mjs|jsx|ts|tsx)$/;
const TEST_FILE = /\.(?:test|spec)\.[^.]+$|(?:^|\/)(?:e2e|__tests__)\//;

// 1つのリポジトリのファイル群（{ path, content }）から、部品ごとの採用・個別実装を判定する
function analyzeRepo(files, config) {
  const targets = files.filter((file) => TARGET_FILE.test(file.path) && !TEST_FILE.test(file.path));
  const result = {};
  for (const component of config.components) {
    const adopted = component.adopted.some((pattern) =>
      targets.some((file) => new RegExp(pattern).test(file.content)),
    );
    const legacy = (component.legacy || []).some((pattern) =>
      targets.some((file) => new RegExp(pattern).test(file.content)),
    );
    result[component.id] = { adopted, legacy };
  }
  return result;
}

// repos: [{ name, files }]。exceptions: [{ repo, component, reason }]
function summarize(repos, config, exceptions = []) {
  const reasonOf = new Map(exceptions.map((entry) => [`${entry.repo}\0${entry.component}`, entry.reason]));
  return config.components.map((component) => {
    const adopted = [];
    const notAdopted = [];
    for (const repo of repos) {
      const state = analyzeRepo(repo.files, config)[component.id];
      if (state.adopted) adopted.push(repo.name);
      else {
        notAdopted.push({
          repo: repo.name,
          legacy: state.legacy,
          reason: reasonOf.get(`${repo.name}\0${component.id}`) || null,
        });
      }
    }
    return { id: component.id, name: component.name, adopted, notAdopted };
  });
}

// 文書は、導入・前半・後半の3件に分ける。1件にまとめると3ページ以上になり、
// 元のMarkdownも索引＋分割ファイルに分ける決まり（site-docs-hierarchy.test.js）に触れる
function renderSections(summary, repoNames) {
  const intro = [
    "# 共通部品の採用状況",
    "",
    "この文書は、`node scripts/shared-adoption.js --write` で自動生成する。手で編集しない。",
    "検出パターンは `scripts/shared-adoption.config.json`、未採用の理由は `scripts/shared-adoption-exceptions.json` にある。",
    "対象は、走査できた公開リポジトリだけである。非公開の参照側は対象外である。",
    "週次の workflow（`shared-adoption-scan.yml`）が、変更があれば、更新のPRを出す。",
    "",
    `走査したリポジトリは、次の${repoNames.length}件である。`,
    "",
    "```",
    repoNames.join("、"),
    "```",
    "",
  ].join("\n");
  const half = Math.ceil(summary.length / 2);
  const groups = [
    ["部品ごとの採用状況（前半）", summary.slice(0, half)],
    ["部品ごとの採用状況（後半）", summary.slice(half)],
  ];
  const sections = [{ title: "走査したリポジトリ", markdown: intro }];
  for (const [title, rows] of groups) {
    const lines = [`## ${title}`, "", "| 部品 | 採用 | 未採用（理由） |", "|---|---|---|"];
    for (const row of rows) {
      const notAdopted = row.notAdopted
        .map((entry) => `${entry.repo}（${entry.reason || "理由なし"}${entry.legacy ? "・個別実装あり" : ""}）`)
        .join("、");
      lines.push(`| ${row.name} | ${row.adopted.length}件: ${row.adopted.join("、") || "なし"} | ${notAdopted || "なし"} |`);
    }
    lines.push("");
    sections.push({ title, markdown: lines.join("\n") });
  }
  return sections;
}

function renderMarkdown(summary, repoNames) {
  return renderSections(summary, repoNames).map((section) => section.markdown).join("\n");
}

// 索引（README.md）と分割ファイル（shared-adoption-status-NN.md）の組を返す。
// 分割ファイル2件目以降の先頭には、単独で開いても分かるよう文書名の見出しを置く
function renderMarkdownFiles(summary, repoNames) {
  const sections = renderSections(summary, repoNames);
  const files = sections.map((section, index) => {
    const name = `shared-adoption-status-${String(index + 1).padStart(2, "0")}.md`;
    const heading = index === 0 ? "" : `# 共通部品の採用状況（${index + 1} / ${sections.length}）\n\n`;
    return { name, content: heading + section.markdown };
  });
  const index = [
    "# 共通部品の採用状況",
    "",
    "この文書は、`node scripts/shared-adoption.js --write` で自動生成する。手で編集しない。",
    `本文は長さのため、見出し単位で${sections.length}件のファイルへ分割して置く。順に読むと元の文書になる。`,
    "",
    ...sections.map((section, i) => `- [${i + 1} / ${sections.length}：${section.title}](${files[i].name})`),
    "",
  ].join("\n");
  return [{ name: "README.md", content: index }, ...files];
}

function readRepoFiles(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      let isDirectory = entry.isDirectory();
      if (!isDirectory && entry.isSymbolicLink()) {
        try {
          isDirectory = fs.statSync(path.join(current, entry.name)).isDirectory();
        } catch {
          continue;
        }
      }
      if (isDirectory) {
        if (!SKIP_DIRS.has(entry.name)) walk(path.join(current, entry.name));
      } else if (TARGET_FILE.test(entry.name)) {
        const full = path.join(current, entry.name);
        files.push({ path: path.relative(dir, full), content: fs.readFileSync(full, "utf8") });
      }
    }
  };
  walk(dir);
  return files;
}

function reposFromRoot(root) {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink()) && !SKIP_DIRS.has(entry.name))
    .map((entry) => ({ name: entry.name, files: readRepoFiles(path.join(root, entry.name)) }));
}

function reposFromGitHub() {
  const apps = JSON.parse(fs.readFileSync(path.join(ROOT, "site/apps.json"), "utf8")).apps;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shared-adoption-"));
  const repos = [];
  for (const app of apps) {
    if (!app.repoUrl || app.id === "dev-standards") continue;
    const dir = path.join(tmp, app.id);
    try {
      execFileSync("git", ["clone", "--depth", "1", "--quiet", app.repoUrl, dir], { stdio: "pipe" });
      repos.push({ name: app.id, files: readRepoFiles(dir) });
    } catch {
      console.error(`${app.id}: cloneできなかったため対象外にします`);
    }
  }
  return repos;
}

function main(argv) {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, "shared-adoption.config.json"), "utf8"));
  const exceptionsPath = path.join(ROOT, "scripts/shared-adoption-exceptions.json");
  const exceptions = fs.existsSync(exceptionsPath) ? JSON.parse(fs.readFileSync(exceptionsPath, "utf8")) : [];
  const rootIndex = argv.indexOf("--root");
  const repos = rootIndex >= 0 ? reposFromRoot(argv[rootIndex + 1]) : reposFromGitHub();
  const summary = summarize(repos, config, exceptions);
  if (argv.includes("--json")) {
    console.log(JSON.stringify({ repos: repos.map((repo) => repo.name), summary }, null, 2));
    return;
  }
  const repoNames = repos.map((repo) => repo.name);
  if (argv.includes("--write")) {
    const dir = path.join(ROOT, "docs/intro/shared-adoption-status");
    fs.mkdirSync(dir, { recursive: true });
    const files = renderMarkdownFiles(summary, repoNames);
    for (const file of files) fs.writeFileSync(path.join(dir, file.name), file.content);
    // 分割数が減ったときに、古い分割ファイルが残らないようにする
    const keep = new Set(files.map((file) => file.name));
    for (const name of fs.readdirSync(dir)) {
      if (/^shared-adoption-status-\d+\.md$/.test(name) && !keep.has(name)) {
        fs.rmSync(path.join(dir, name));
      }
    }
    console.log("docs/intro/shared-adoption-status/ を更新しました");
  } else {
    console.log(renderMarkdown(summary, repoNames));
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { analyzeRepo, summarize, renderMarkdown, renderMarkdownFiles };
