"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { MARKER, mergeRows, parseRows, renderLedger, upsertLedger } = require("./local-llm-ledger.js");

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
  assert.match(text, /\| 2026-12-28 \| #9 \| PR作成 \| passed \| https:\/\/github\.com\/o\/r\/pull\/3 \| \[実行\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/1\) \|/);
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

test("parseRows: 詳細の列が無い旧い行も読み、詳細は - になる（#2684）", () => {
  const old = "| 2026-12-28 | #9 | PR作成 | https://github.com/o/r/pull/3 | [実行](https://github.com/o/r/actions/runs/1) |";
  assert.deepEqual(parseRows(old), [
    {
      date: "2026-12-28",
      issue: 9,
      outcome: "PR作成",
      detail: "-",
      link: "https://github.com/o/r/pull/3",
      run: "https://github.com/o/r/actions/runs/1",
    },
  ]);
  // 詳細に表を壊す文字があっても、1セルに収まる
  const rows = mergeRows([], [{ number: 1, outcome: "error", stage: "unrelated", reasons: ["a|b\nc"] }], {
    runUrl: RUN1,
    date: "2026-12-28",
  });
  assert.equal(parseRows(renderLedger(rows))[0].detail, "unrelated: a b c");
});
