"use strict";

// reusable-ci.ymlの、リポジトリ全体でのE2Eの同時実行の上限（e2e_repository_max_parallel、dev-standards#2112）を確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const ci = yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "reusable-ci.yml"), "utf8"));
const slotsJob = ci.jobs["e2e-slots"];
const e2eJob = ci.jobs["frontend-e2e-test"];

// workflowに書かれたrunを、そのまま動かして、枠の番号の表を得る
function assignSlots(maxParallel, runNumber) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-slots-"));
  const output = path.join(dir, "output");
  try {
    execFileSync("bash", ["-e", "-c", slotsJob.steps[0].run], {
      env: { ...process.env, GITHUB_OUTPUT: output, GITHUB_RUN_NUMBER: String(runNumber), MAX_PARALLEL: String(maxParallel) },
      stdio: "pipe",
    });
    return JSON.parse(fs.readFileSync(output, "utf8").replace(/^slots=/, ""));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("枠の番号は、0から上限-1までに収まり、matrixの最大数（256）ぶんある", () => {
  for (const max of [1, 2, 3, 10]) {
    const slots = assignSlots(max, 12345);
    assert.equal(slots.length, 256);
    assert.deepEqual([...new Set(slots)].sort((a, b) => a - b), Array.from({ length: max }, (_, i) => i));
  }
});

test("1回の実行の中では、枠へ均等に割り当てる", () => {
  const used = assignSlots(2, 7).slice(0, 9);
  assert.equal(Math.abs(used.filter((slot) => slot === 0).length - used.filter((slot) => slot === 1).length), 1);
});

test("E2Eが1件だけの実行が続いても、同じ枠に集まらない", () => {
  assert.notEqual(assignSlots(2, 100)[0], assignSlots(2, 101)[0]);
});

test("既定は制限なしで、枠の割り当ても動かない", () => {
  assert.equal(ci.on.workflow_call.inputs.e2e_repository_max_parallel.default, 0);
  assert.equal(slotsJob.if, "inputs.enable_e2e_test && inputs.e2e_repository_max_parallel > 0");
});

test("待っているジョブを、取り消さない", () => {
  assert.equal(e2eJob.concurrency.queue, "max");
  assert.equal(e2eJob.concurrency["cancel-in-progress"], false);
});

test("枠のグループはリポジトリで共通にし、制限なしのときはジョブごとに分ける", () => {
  assert.ok(e2eJob.needs.includes("e2e-slots"));
  const [limited, unlimited] = e2eJob.concurrency.group.split(" || format('e2e-run-");
  assert.match(limited, /format\('e2e-\{0\}-slot-\{1\}', github\.repository, /);
  assert.doesNotMatch(limited, /github\.ref|github\.run_id/);
  assert.match(unlimited, /github\.run_id, inputs\.frontend_dir, strategy\.job-index/);
});
