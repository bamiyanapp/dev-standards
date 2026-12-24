#!/usr/bin/env node
"use strict";

// 自動着手のPRを、CIが正常になるまで見届ける判定（#2154）。reusable-claude-pr-watch.yml が使う。
// そのコミットの全チェックと、目印のコメントから、次にすることを決める。
//   pending: 実行中のチェックがある。次の完了のイベントを待つ（何もしない）
//   success: 全チェックが成功した（スキップを含む）。成功を1回だけ書く
//   fix:     失敗があり、直す回数に余りがある。Claudeに直させる
//   giveup:  失敗があり、直す回数を使い切った。人の判断に回す
//   hold:    失敗は無いが、取り消し・承認待ちがある。何もしない（人が見る）
//   skip:    このコミットは、すでに処理した。何もしない

const fs = require("node:fs");

const FAILED = new Set(["failure", "timed_out", "startup_failure"]);
const HELD = new Set(["cancelled", "action_required", "stale"]);
const OK = new Set(["success", "skipped", "neutral"]);

// コメントの目印。コミットごとに、1種類につき1回だけ書く
const marker = (kind, sha) => `<!-- claude-pr-watch:${kind}:${sha} -->`;

function judge({ checkRuns, comments, headSha, maxAttempts }) {
  const bodies = (comments || []).map((c) => (typeof c === "string" ? c : c.body || ""));
  const has = (kind, sha) => bodies.some((b) => b.includes(marker(kind, sha)));
  // 直しを始めたコミットの数。同じコミットで2回数えない
  const attempts = new Set(
    bodies.flatMap((b) => [...b.matchAll(/<!-- claude-pr-watch:attempt:([0-9a-f]{7,40}) -->/g)].map((m) => m[1])),
  ).size;

  const runs = checkRuns || [];
  const failed = runs.filter((r) => r.status === "completed" && FAILED.has(r.conclusion)).map((r) => r.name);

  if (["attempt", "success", "giveup"].some((kind) => has(kind, headSha))) {
    return { state: "skip", failed, attempts };
  }
  // 実行中のものが残るあいだは、失敗があっても待つ（全部そろってから、まとめて直す）
  if (runs.length === 0 || runs.some((r) => r.status !== "completed")) return { state: "pending", failed, attempts };
  if (failed.length > 0) return { state: attempts >= maxAttempts ? "giveup" : "fix", failed, attempts };
  if (runs.some((r) => HELD.has(r.conclusion))) return { state: "hold", failed, attempts };
  if (runs.every((r) => OK.has(r.conclusion))) return { state: "success", failed, attempts };
  return { state: "hold", failed, attempts };
}

function main(env = process.env) {
  const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
  const result = judge({
    checkRuns: read(env.CHECK_RUNS_FILE),
    comments: read(env.COMMENTS_FILE),
    headSha: env.HEAD_SHA,
    maxAttempts: Number(env.MAX_ATTEMPTS || 3),
  });
  const lines = [`state=${result.state}`, `attempts=${result.attempts}`, `failed=${result.failed.join(", ")}`];
  if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
  console.log(lines.join("\n"));
  return result;
}

if (require.main === module) main();

module.exports = { judge, marker, main };
