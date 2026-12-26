#!/usr/bin/env node
"use strict";

// 参照側の依存の版ずれを出す（dev-standards#2273）。
// 取得の仕組みは、共通部品の採用状況（#2253）と同じである。
// 遅れの基準は、最大のメジャー版から1つ以上遅れていることである。
// 遅れが、脆弱性と移行の負担を増やすためである。
//
// 使い方:
//   node scripts/dependency-alignment.js --root <親フォルダ>
//   node scripts/dependency-alignment.js --github

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", "dev-standards"]);

// "^19.2.0"や"~7.1.0"から、メジャー版を取り出す
function majorOf(spec) {
  const digits = String(spec).split(".")[0].replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

function collectSeen(repo) {
  const seen = new Map();
  for (const pkg of repo.packages) {
    for (const deps of [pkg.dependencies, pkg.devDependencies]) {
      for (const [name, spec] of Object.entries(deps || {})) {
        const major = majorOf(spec);
        if (major !== null) seen.set(name, Math.max(seen.get(name) || 0, major));
      }
    }
  }
  return seen;
}

function rowOf(name, versions) {
  const max = Math.max(...versions.values());
  const lagging = [...versions].filter(([, major]) => major <= max - 1).map(([repo]) => repo);
  const distribution = {};
  for (const major of versions.values()) distribution[major] = (distribution[major] || 0) + 1;
  return { name, max, distribution, lagging: lagging.sort() };
}

// repos: [{ name, packages: [{ dependencies, devDependencies }] }]
function analyze(repos) {
  const byDependency = new Map();
  for (const repo of repos) {
    for (const [name, major] of collectSeen(repo)) {
      if (!byDependency.has(name)) byDependency.set(name, new Map());
      byDependency.get(name).set(repo.name, major);
    }
  }
  const rows = [];
  for (const [name, versions] of byDependency) {
    if (versions.size >= 2) rows.push(rowOf(name, versions));
  }
  return rows.sort((a, b) => b.lagging.length - a.lagging.length || a.name.localeCompare(b.name));
}

function readPackages(repoDir) {
  const packages = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      try {
        if (entry.isDirectory() || (entry.isSymbolicLink() && fs.statSync(full).isDirectory())) {
          walk(full, depth + 1);
        } else if (entry.name === "package.json") {
          packages.push(JSON.parse(fs.readFileSync(full, "utf8")));
        }
      } catch {
        // 読めないものは飛ばす
      }
    }
  };
  walk(repoDir, 0);
  return packages;
}

function reposFromRoot(root) {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => !SKIP_DIRS.has(entry.name))
    .map((entry) => ({ name: entry.name, dir: path.join(root, entry.name) }))
    .filter((repo) => {
      try {
        return fs.statSync(repo.dir).isDirectory();
      } catch {
        return false;
      }
    })
    .map((repo) => ({ name: repo.name, packages: readPackages(repo.dir) }));
}

function reposFromGitHub() {
  const apps = JSON.parse(fs.readFileSync(path.join(ROOT, "site/apps.json"), "utf8"));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dependency-alignment-"));
  const repos = [];
  for (const group of apps.groups || []) {
    for (const app of group.apps || []) {
      if (!app.repo || app.repo === "bamiyanapp/dev-standards") continue;
      const dir = path.join(tmp, app.id);
      try {
        execFileSync("git", ["clone", "--depth", "1", "--quiet", `https://github.com/${app.repo}.git`, dir], {
          stdio: ["ignore", "ignore", "pipe"],
        });
        repos.push({ name: app.id, packages: readPackages(dir) });
      } catch (error) {
        console.error(`${app.id}の取得に失敗しました: ${String(error.stderr || error.message).trim()}`);
      }
    }
  }
  return repos;
}

function main(argv) {
  const rootIndex = argv.indexOf("--root");
  const repos = rootIndex >= 0 ? reposFromRoot(argv[rootIndex + 1]) : reposFromGitHub();
  const rows = analyze(repos);
  console.log(`参照側は${repos.length}件、2件以上で使う依存は${rows.length}件です`);
  for (const row of rows) {
    const distribution = Object.entries(row.distribution)
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([major, count]) => `v${major}: ${count}件`)
      .join("、");
    const lagging = row.lagging.length ? "。遅れ: " + row.lagging.join("、") : "";
    console.log(`- ${row.name}: ${distribution}${lagging}`);
  }
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { majorOf, analyze };
