"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluate, TARGETS } = require("./check-caller-workflows.js");

const caller = (trigger, reusable, extra = "") => [
  "name: Caller",
  "on:",
  `  ${trigger}:`,
  "jobs:",
  "  call:",
  `    uses: bamiyanapp/dev-standards/.github/workflows/reusable-${reusable}.yml@v1`,
  extra,
  "",
].join("\n");

const all = [
  { file: "codeql.yml", text: caller("pull_request", "codeql") },
  { file: "claude-pr-watch.yml", text: caller("workflow_run", "claude-pr-watch") },
  { file: "merge-on-approval.yml", text: caller("pull_request_review", "merge-on-approval") },
  { file: "periodic-scans.yml", text: caller("schedule", "dependency-full-scan") },
  { file: "cleanup-branches.yml", text: caller("schedule", "cleanup-branches", "    with:\n      dry_run: false") },
];
const names = (findings) => findings.map((f) => f.name);

test("対象は、CodeQL・claude-pr-watch・merge-on-approval・periodic-scans・cleanup-branchesの5件", () => {
  assert.deepEqual(TARGETS.map((t) => t.name),
    ["codeql", "claude-pr-watch", "merge-on-approval", "periodic-scans", "cleanup-branches"]);
});

test("すべて導入済みなら、警告しない", () => {
  assert.deepEqual(evaluate(all, {}), []);
});

test("不足している呼び出し側ファイルを、警告する（#2654）", () => {
  const findings = evaluate([all[0]], {});
  assert.deepEqual(names(findings), ["claude-pr-watch", "merge-on-approval", "periodic-scans", "cleanup-branches"]);
  assert.match(findings[0].reason, /caller-workflows-opt-out\.json/);
});

test("トリガーが合わない呼び出しは、導入済みと見なさない", () => {
  const wrong = [{ file: "a.yml", text: caller("workflow_dispatch", "claude-pr-watch") }];
  assert.equal(evaluate(wrong, {}).some((f) => f.name === "claude-pr-watch"), true);
  const noSchedule = [{ file: "a.yml", text: caller("workflow_dispatch", "secret-full-scan") }];
  assert.equal(evaluate(noSchedule, {}).some((f) => f.name === "periodic-scans"), true);
});

test("コメントの中の呼び出しで、誤って導入済みと判定しない", () => {
  const commented = "on:\n  pull_request:\njobs:\n  x:\n    # uses: bamiyanapp/dev-standards/.github/workflows/reusable-codeql.yml@v1\n    runs-on: ubuntu-latest\n";
  assert.equal(evaluate([{ file: "a.yml", text: commented }], {}).some((f) => f.name === "codeql"), true);
});

test("理由つきopt-outは警告しない。理由が空なら理由を求める", () => {
  const findings = evaluate([], {
    codeql: "既定のCodeQL設定を使っているため",
    "claude-pr-watch": " ",
  });
  assert.equal(findings.some((f) => f.name === "codeql"), false);
  assert.match(findings.find((f) => f.name === "claude-pr-watch").reason, /理由（空でない文字列）/);
});

test("scheduleでcleanup-branchesを呼ぶのにdry_runがfalseでなければ、効いていないと警告する（#2654）", () => {
  for (const extra of ["", "    with:\n      dry_run: true"]) {
    const workflows = [...all.slice(0, 4), { file: "cleanup.yml", text: caller("schedule", "cleanup-branches", extra) }];
    assert.deepEqual(names(evaluate(workflows, {})), ["cleanup-branches-dry-run"], extra);
  }
  const workflows = [...all.slice(0, 4), { file: "cleanup.yml", text: caller("schedule", "cleanup-branches") }];
  assert.deepEqual(evaluate(workflows, { "cleanup-branches-dry-run": "一覧の確認だけに使うため" }), []);
});

test("手動実行だけのcleanup-branchesは、dry_runを警告しない", () => {
  const workflows = [...all.slice(0, 4),
    { file: "cleanup.yml", text: caller("workflow_dispatch", "cleanup-branches", "    with:\n      dry_run: ${{ inputs.dry_run }}") }];
  assert.deepEqual(evaluate(workflows, {}), []);
});
