"use strict";

// シャドーモードを、1件ずつ別ジョブ（matrix）で動かすための部品（issue #2468）。
// ケースのid一覧の取り出し・1件の選択・各ジョブの結果の合算だけを扱う。
// 生成・検証・テストは local-llm-run.js が行う。

const fs = require("node:fs");
const path = require("node:path");

// 1回の実行の上限。local-llm-run.js の MAX_CASES と同じ値にそろえる
const MAX_CASES = 20;
// ジョブが結果を残さなかった件の所要時間。ジョブの時間上限（45分）と同じにして、遅い側へ寄せる
const LOST_DURATION_MS = 45 * 60 * 1000;
// idは、ジョブ名・成果物名・シェルへ渡すため、安全な文字だけにする
const SAFE_ID = /^[\w.-]+$/;

function parseCases(cases) {
  if (!Array.isArray(cases)) throw new Error("ケース一覧はJSON配列で指定してください");
  if (cases.length > MAX_CASES) throw new Error(`1回の実行は${MAX_CASES}件までです（${cases.length}件）`);
  return cases;
}

// ケース一覧からidの配列を取り出す。idが無い・不正・重複のときは、動かす前に止める
function caseIds(cases) {
  const ids = parseCases(cases).map((source) => source?.id);
  if (ids.some((id) => typeof id !== "string" || !SAFE_ID.test(id))) {
    throw new Error("ケースのidは、英数字と . _ - だけの文字列で、必ず書いてください");
  }
  const duplicated = ids.filter((id, at) => ids.indexOf(id) !== at);
  if (duplicated.length > 0) throw new Error(`ケースのidが重複しています: ${[...new Set(duplicated)].join(", ")}`);
  return ids;
}

// 指定したidの1件だけを取り出す。indexは、元の一覧での位置（引き継ぎデータの番号をそろえる）
function selectOne(cases, id) {
  const index = caseIds(cases).indexOf(id);
  if (index < 0) throw new Error(`ケース一覧に、idが見つかりません: ${id}`);
  return { cases: [cases[index]], index };
}

// ジョブが結果を残さなかった件は、失敗として数える（数えないと、成功率が高く見える）
function lostRecord(source) {
  return {
    id: source.id,
    kind: source.kind ?? null,
    eligible: true,
    patchAccepted: false,
    testPassed: false,
    escalated: true,
    ciPassed: null,
    claudeCostAvoidedUsd: 0,
    stage: "job",
    reasons: ["ジョブが結果を残さなかった（準備の失敗・時間切れ・実行の中断）"],
    durationMs: LOST_DURATION_MS,
    lost: true,
  };
}

// 各ジョブの記録を、元の一覧の順に並べる。記録が無い件は lostRecord で埋める
function mergeResults(cases, records) {
  const ids = caseIds(cases);
  const found = new Map();
  for (const record of records) if (record && typeof record.id === "string") found.set(record.id, record);
  return ids.map((id, at) => found.get(id) ?? lostRecord(cases[at]));
}

// ディレクトリの下にある results.json（各ジョブの記録の配列）を、すべて読む
function readResultFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const records = [];
  for (const relative of fs.readdirSync(dir, { recursive: true })) {
    if (path.basename(String(relative)) !== "results.json") continue;
    const parsed = JSON.parse(fs.readFileSync(path.join(dir, String(relative)), "utf8"));
    if (Array.isArray(parsed)) records.push(...parsed);
  }
  return records;
}

module.exports = { LOST_DURATION_MS, caseIds, lostRecord, mergeResults, readResultFiles, selectOne };
