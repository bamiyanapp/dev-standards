#!/usr/bin/env node
"use strict";

// 分割系列（docs/<...>/<名前>/<名前>-NN.md）に、統合できる部があるかを報告する（#2573）。
// 分割ファイル1本が、サイトの1ページになる。1ページの重みの目安は DOC_PART_WEIGHT である。
// 次の2つを出す。
//   - 連結したときの、サイト上のページ数（ファイル数より減るか）
//   - 隣り合う2部を統合して、重みが上限（目安+許容5）以下に収まる場所
// 判定は報告だけで、ファイルは変えない。
//
// 使い方: node scripts/report-doc-series-merge.js

const fs = require("node:fs");
const path = require("node:path");
const { markdownWeight, splitDocParts, DOC_PART_WEIGHT } = require("../site/scripts/generate.js");

const WEIGHT_TOLERANCE = 5; // scripts/site-docs-web.test.js の許容と同じ
const MERGE_LIMIT = DOC_PART_WEIGHT + WEIGHT_TOLERANCE;

// bodies: 各部の本文（タイトル行を除く）。順序は、部の番号順
function analyzeSeries(bodies) {
  const candidates = [];
  for (let i = 0; i < bodies.length - 1; i++) {
    const weight = markdownWeight(`${bodies[i]}\n\n${bodies[i + 1]}`);
    if (weight <= MERGE_LIMIT) candidates.push({ at: i + 1, weight: Math.round(weight) });
  }
  const mergedPages = splitDocParts(bodies.join("\n\n")).length;
  return { files: bodies.length, mergedPages, candidates };
}

function readSeries(docsRoot) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
    }
    const slug = path.basename(dir);
    const re = new RegExp(`^${slug}-\\d+\\.md$`);
    const files = fs.readdirSync(dir).filter((name) => re.test(name)).sort();
    if (files.length < 2) return;
    const bodies = files.map((name, i) => {
      const text = fs.readFileSync(path.join(dir, name), "utf8");
      return (i === 0 ? text : text.replace(/^# [^\n]*（\d+ \/ \d+）\n\n/, "")).trim();
    });
    found.push({ slug, dir, bodies });
  };
  walk(docsRoot);
  return found;
}

function main() {
  const series = readSeries(path.join(__dirname, "..", "docs"));
  let reducible = 0;
  let mergeable = 0;
  for (const s of series) {
    const r = analyzeSeries(s.bodies);
    if (r.mergedPages < r.files) {
      reducible++;
      console.log(`連結でページ数が減る: ${s.slug}（${r.files} → ${r.mergedPages}）`);
    }
    for (const c of r.candidates) {
      mergeable++;
      console.log(`統合できる: ${s.slug} の部${c.at}と部${c.at + 1}（重み${c.weight}）`);
    }
  }
  console.log(`分割系列${series.length}件。連結でページ数が減る${reducible}件。統合できる隣り合う部${mergeable}件（上限${MERGE_LIMIT}）`);
}

if (require.main === module) main();

module.exports = { analyzeSeries, readSeries, MERGE_LIMIT };
