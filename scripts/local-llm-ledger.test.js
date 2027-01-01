"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { MARKER, mergeRows, normalizeBaseline, parseBaseline, parseRows, refreshPrStates, renderLedger, summarizeRows, upsertLedger } = require("./local-llm-ledger.js");

const RUN1 = "https://github.com/o/r/actions/runs/1";
const RUN2 = "https://github.com/o/r/actions/runs/2";
const outcomes = [
  { number: 9, outcome: "pr", url: "https://github.com/o/r/pull/3", stage: "passed", reasons: [] },
  { number: 5, outcome: "handoff", stage: "duplicate", reasons: ["重複追加: すでにある行を足している"] },
];
const NOW = new Date("2026-12-28T10:00:00Z");

// コマンドを記録し、決まった答えを返す
function fakeRun(existing = null) {
  const calls = [];
  const run = (command, args) => {
    calls.push([command, ...args].join(" "));
    if (args.includes("--paginate")) return existing ? JSON.stringify(existing) : "";
    return "";
  };
  return { run, calls };
}

test("mergeRows・renderLedger・parseRows: 表を作り、読み戻せる。件数を種類ごとに数える", () => {
  const rows = mergeRows([], outcomes, { runUrl: RUN1, date: "2026-12-28" });
  const text = renderLedger(rows);
  assert.ok(text.startsWith(MARKER));
  assert.match(text, /累計（直近200件まで）: PR作成 1 \/ 引き継ぎ 1/);
  assert.match(text, /\| 2026-12-28 \| #9 \| 未測定 \| passed \| PR作成 \| 未測定 \| \[#3\]\(https:\/\/github\.com\/o\/r\/pull\/3\) \| 未測定 \| 未測定 \| 無 \| 未測定 \| 未測定 \| passed \| \[実行\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/1\) \|/);
  assert.deepEqual(parseRows(text).map((row) => [row.issue, row.outcome, row.detail, row.link]), [
    [9, "PR作成", "passed", "https://github.com/o/r/pull/3"],
    [5, "引き継ぎ", "duplicate: 重複追加: すでにある行を足している", "-"],
  ]);
});

test("mergeRows: 同じ実行・同じイシューは、足さない。別の実行は、足す。上限を超えたら、古い行から捨てる", () => {
  const first = mergeRows([], outcomes, { runUrl: RUN1, date: "2026-12-28" });
  assert.equal(mergeRows(first, outcomes, { runUrl: RUN1, date: "2026-12-29" }).length, 2);
  assert.equal(mergeRows(first, outcomes, { runUrl: RUN2, date: "2026-12-29" }).length, 4);
  const many = Array.from({ length: 250 }, (_, i) => ({ number: i + 1, outcome: "pr", url: "-" }));
  const rows = mergeRows([], many, { runUrl: RUN1, date: "2026-12-28" });
  assert.equal(rows.length, 200);
  assert.equal(rows[0].issue, 51);
});

test("upsertLedger: コメントが無ければ作り、あれば、同じコメントを更新する（新しいコメントを足さない）", () => {
  const created = fakeRun();
  assert.equal(upsertLedger({ repo: "o/r", outcomes, runUrl: RUN1, run: created.run, now: NOW }), 2);
  assert.ok(created.calls.some((line) => line.includes("-X POST repos/o/r/issues/2501/comments")));
  const body = created.calls.find((line) => line.includes("-X POST")).split("body=")[1];
  const existing = { id: 77, body };
  const updated = fakeRun(existing);
  assert.equal(upsertLedger({ repo: "o/r", outcomes: [{ number: 12, outcome: "pr", url: "-" }], runUrl: RUN2, run: updated.run, now: NOW }), 3);
  assert.ok(updated.calls.some((line) => line.includes("-X PATCH repos/o/r/issues/comments/77")));
  assert.ok(!updated.calls.some((line) => line.includes("-X POST")));
});

test("upsertLedger: 処理した件が無い・実行のURLが無いときは、何も書かない", () => {
  const { run, calls } = fakeRun();
  assert.equal(upsertLedger({ repo: "o/r", outcomes: [], runUrl: RUN1, run }), 0);
  assert.equal(upsertLedger({ repo: "o/r", outcomes, runUrl: "", run }), 0);
  assert.equal(calls.length, 0);
});

const measured = [
  { number: 9, outcome: "pr", url: "https://github.com/o/r/pull/3", stage: "passed", durationMs: 120000, kind: "small-fix", refinementTokens: 500 },
  {
    number: 5,
    outcome: "handoff",
    stage: "test",
    durationMs: 60000,
    kind: "small-fix",
    claudeUsage: { calls: 1, turns: 12, costUsd: 0.4 },
  },
  { number: 6, outcome: "handoff", stage: "generate", kind: "small-fix" },
];
const baseline = [0.2, 0.4, 0.6, 0.8].map((costUsd) => ({ kind: "small-fix", costUsd }));

test("台帳の1行に、結果段階・所要時間・PR番号・マージ・CI・引き継ぎ・実測を記録し、読み戻せる（#2681）", () => {
  const rows = mergeRows([], measured, { runUrl: RUN1, date: "2026-12-28" });
  rows[0].merged = true;
  rows[0].ci = "success";
  const text = renderLedger(rows, baseline);
  assert.match(text, /\| small-fix \| passed \| PR作成 \| 120\.0秒 \| \[#3\]\(https:\/\/github\.com\/o\/r\/pull\/3\) \| 済 \| 成功 \| 無 \| 未測定 \| 500 \|/);
  assert.match(text, /\| small-fix \| test \| 引き継ぎ \| 60\.0秒 \| - \| - \| - \| 有 \| 1回\/12ターン\/\$0\.4000 \| 未測定 \|/);
  const back = parseRows(text);
  assert.equal(back[0].prNumber, 3);
  assert.equal(back[0].merged, true);
  assert.equal(back[0].ci, "success");
  assert.equal(back[1].handoff, true);
  assert.deepEqual(back[1].claude, { calls: 1, turns: 12, costUsd: 0.4 });
  assert.equal(back[2].durationMs, null);
  assert.equal(back[2].claude, null);
  assert.deepEqual(parseBaseline(text), baseline);
});

test("集計: 未測定を0として集計しない。実測と推定範囲を分けて出す（#2681）", () => {
  const rows = mergeRows([], measured, { runUrl: RUN1, date: "2026-12-28" });
  const stats = summarizeRows(rows, baseline);
  assert.equal(stats.successRate, 1 / 3);
  assert.equal(stats.handoffRate, 2 / 3);
  // マージ未判定のPRは分母に入れない（未測定を「未マージ」として数えない）
  assert.equal(stats.prMergeRate, null);
  assert.equal(stats.prMergedUnmeasured, 1);
  // 所要時間は測定できた2件だけで平均する（未測定の1件を0秒にしない）
  assert.equal(stats.meanDurationMs, 90000);
  assert.equal(stats.durationUnmeasured, 1);
  // 引き継ぎ費・精緻化トークンは測定分だけを合計し、未測定件数を分ける
  assert.equal(stats.handoffCostUsd, 0.4);
  assert.equal(stats.handoffCostUnmeasured, 1);
  assert.equal(stats.refinementTokens, 500);
  assert.equal(stats.refinementUnmeasured, 2);
  // 回避量は同じ種別の実測分布（基準分布4件＋引き継ぎ実測0.4）の四分位範囲で推定する
  assert.deepEqual(stats.avoidedRangeUsd, [0.4, 0.6]);
  assert.ok(Math.abs(stats.netRangeUsd[0]) < 1e-9 && Math.abs(stats.netRangeUsd[1] - 0.2) < 1e-9);
  assert.equal(stats.partialEstimate, true);
  const text = renderLedger(rows, baseline);
  assert.match(text, /集計（実測）/);
  assert.match(text, /集計（推定）/);
  assert.match(text, /PRマージ率: 未測定/);
  assert.match(text, /純削減量の推定範囲: \$0\.0000〜\$0\.2000（部分推定/);
});

test("集計: 基準分布が無ければ推定は未測定で、0にはならない（#2681）", () => {
  const rows = mergeRows([], [measured[0]], { runUrl: RUN1, date: "2026-12-28" });
  const stats = summarizeRows(rows, []);
  assert.equal(stats.avoidedRangeUsd, null);
  assert.equal(stats.netRangeUsd, null);
  assert.match(renderLedger(rows), /回避できたClaude利用費の推定範囲: 未測定/);
});

test("normalizeBaseline: claude-usageの集計は、labelを種別として1回あたりの費にする（#2397・#2681）", () => {
  assert.deepEqual(normalizeBaseline([{ label: "small-fix", calls: 2, costUsd: 1 }]), [{ kind: "small-fix", costUsd: 0.5 }]);
  assert.deepEqual(normalizeBaseline([{ kind: "small-fix", costUsd: -1 }, { costUsd: 1 }, null]), []);
});

test("旧形式の行は、無かった項目を未測定として引き継ぐ（#2681）", () => {
  const old = "| 2026-12-28 | #9 | PR作成 | https://github.com/o/r/pull/3 | [実行](https://github.com/o/r/actions/runs/1) |";
  const rows = parseRows(old);
  assert.equal(rows[0].prNumber, 3);
  assert.equal(rows[0].durationMs, null);
  assert.equal(rows[0].merged, null);
  assert.match(renderLedger(rows), /1件あたり所要時間: 未測定/);
});

test("mergeRows: 後から分かった実測は、同じ行の未測定項目だけを埋める（#2681）", () => {
  const first = mergeRows([], [measured[2]], { runUrl: RUN1, date: "2026-12-28" });
  const filled = mergeRows(first, [{ ...measured[2], claudeUsage: { calls: 1, turns: 3, costUsd: 0.1 } }], {
    runUrl: RUN1,
    date: "2026-12-29",
  });
  assert.equal(filled.length, 1);
  assert.deepEqual(filled[0].claude, { calls: 1, turns: 3, costUsd: 0.1 });
});

test("refreshPrStates: マージ有無とCI結果を読み直し、読めなければ未測定のままにする（#2681）", () => {
  const rows = mergeRows([], measured, { runUrl: RUN1, date: "2026-12-28" });
  const run = (command, args) => {
    const line = args.join(" ");
    if (line.includes("/pulls/3")) return JSON.stringify({ merged: true, sha: "abc" });
    if (line.includes("/check-runs")) return JSON.stringify([{ status: "completed", conclusion: "success" }]);
    throw new Error("読めない");
  };
  refreshPrStates(rows, { repo: "o/r", run });
  assert.equal(rows[0].merged, true);
  assert.equal(rows[0].ci, "success");
  const broken = mergeRows([], measured, { runUrl: RUN1, date: "2026-12-28" });
  refreshPrStates(broken, {
    repo: "o/r",
    run: () => {
      throw new Error("読めない");
    },
  });
  assert.equal(broken[0].merged, null);
  assert.equal(broken[0].ci, null);
});

test("parseRows: 詳細の列が無い旧い行も読み、詳細は - になる（#2684）", () => {
  const old = "| 2026-12-28 | #9 | PR作成 | https://github.com/o/r/pull/3 | [実行](https://github.com/o/r/actions/runs/1) |";
  assert.equal(parseRows(old)[0].detail, "-");
  // 詳細に表を壊す文字があっても、1セルに収まる
  const rows = mergeRows([], [{ number: 1, outcome: "error", stage: "unrelated", reasons: ["a|b\nc"] }], {
    runUrl: RUN1,
    date: "2026-12-28",
  });
  assert.equal(parseRows(renderLedger(rows))[0].detail, "unrelated: a b c");
});
