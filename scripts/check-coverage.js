#!/usr/bin/env node
"use strict";

// 共有部品のカバレッジの閾値を守る（dev-standards#2268）。
// 閾値は、実測から2点下に置く（scripts/coverage.config.json）。
// 契約テストの厚さの表は、docs/ci-cd/test-quality/coverage-contract.mdにある。
// 破壊的変更の検出（check-contract-breaking）とは、役割が違う。
// あちらは公開面の変化、こちらは振る舞いの検証の厚さである。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

// カバレッジの集計行から、行・分岐・関数の割合を取り出す
function parseCoverage(output) {
  const match = /all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(output);
  if (!match) return null;
  return { lines: Number(match[1]), branches: Number(match[2]), functions: Number(match[3]) };
}

function checkThresholds(actual, thresholds) {
  const issues = [];
  for (const key of ["lines", "branches", "functions"]) {
    if (actual[key] < thresholds[key]) {
      issues.push(`${key}が閾値を下回っています（実測${actual[key]}、閾値${thresholds[key]}）`);
    }
  }
  return issues;
}

function main() {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/coverage.config.json"), "utf8"));
  const files = config.targets.flatMap((target) =>
    fs.globSync ? fs.globSync(target, { cwd: ROOT }) : [target],
  );
  const output = execFileSync(process.execPath, ["--test", "--experimental-test-coverage", ...files], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const actual = parseCoverage(output);
  if (!actual) {
    console.error("カバレッジの集計が読めませんでした");
    process.exit(1);
  }
  console.log(`行${actual.lines}・分岐${actual.branches}・関数${actual.functions}`);
  const issues = checkThresholds(actual, config.thresholds);
  if (issues.length > 0) {
    for (const issue of issues) console.error(issue);
    process.exit(1);
  }
  console.log("閾値を満たしています");
}

if (require.main === module) main();

module.exports = { parseCoverage, checkThresholds };
