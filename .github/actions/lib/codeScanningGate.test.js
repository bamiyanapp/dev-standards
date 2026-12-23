"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { judgeCodeScanning, waitForCodeScanning } = require("./codeScanningGate.js");

const ghas = (conclusion, status = "completed", title) => ({ app: { slug: "github-advanced-security" }, name: "CodeQL", status, conclusion, output: { title } });
const analysis = (status = "completed", conclusion = "success") => ({ app: { slug: "github-actions" }, name: "CodeQL / CodeQL解析 (javascript-typescript)", status, conclusion });
const other = { app: { slug: "github-actions" }, name: "ci / チェックの集約", status: "completed", conclusion: "success" };

test("コードスキャンを使っていない（check runが無い）: none", () => {
  assert.equal(judgeCodeScanning([other]).state, "none");
  assert.equal(judgeCodeScanning([]).state, "none");
});

test("新しい指摘が無い: passed", () => {
  assert.equal(judgeCodeScanning([other, analysis(), ghas("success", "completed", "No new alerts in code changed by this pull request")]).state, "passed");
  assert.equal(judgeCodeScanning([ghas("neutral")]).state, "passed");
});

test("新しい指摘がある（failure）: failedになり、理由に、結論とタイトルが入る", () => {
  const verdict = judgeCodeScanning([other, analysis(), ghas("failure", "completed", "1 new alert including 1 high severity security vulnerability")]);
  assert.equal(verdict.state, "failed");
  assert.match(verdict.detail, /failure/);
  assert.match(verdict.detail, /high severity/);
});

test("結果が取れなかった（timed_out・action_required・cancelled）も、failed", () => {
  for (const conclusion of ["timed_out", "action_required", "cancelled"]) {
    assert.equal(judgeCodeScanning([ghas(conclusion)]).state, "failed", conclusion);
  }
});

test("解析jobが実行中、または、結果が未完了: pending", () => {
  assert.equal(judgeCodeScanning([analysis("in_progress", null)]).state, "pending");
  assert.equal(judgeCodeScanning([analysis(), ghas(null, "in_progress")]).state, "pending");
});

test("解析jobは完了したが、結果のcheck runがまだ無い: pending", () => {
  assert.equal(judgeCodeScanning([analysis()]).state, "pending");
});

test("failedは、他にpendingがあっても、failedを優先する", () => {
  assert.equal(judgeCodeScanning([ghas("failure"), analysis("in_progress", null)]).state, "failed");
});

function fakeGithub(sequence) {
  let call = 0;
  return {
    paginate: async () => sequence[Math.min(call++, sequence.length - 1)],
    rest: { checks: { listForRef: {} } },
    calls: () => call,
  };
}
const context = { repo: { owner: "o", repo: "r" } };

test("waitForCodeScanning: pendingの後に、結果が出れば、その結果を返す", async () => {
  const github = fakeGithub([[analysis("in_progress", null)], [analysis(), ghas("success")]]);
  const verdict = await waitForCodeScanning({ github, context, sha: "abc", timeoutMs: 100000, intervalMs: 10, sleep: async () => {} });
  assert.equal(verdict.state, "passed");
  assert.equal(github.calls(), 2);
});

test("waitForCodeScanning: 時間内に、結果が出なければ、pendingのまま返す", async () => {
  const github = fakeGithub([[analysis("in_progress", null)]]);
  const verdict = await waitForCodeScanning({ github, context, sha: "abc", timeoutMs: 50, intervalMs: 100, sleep: async () => {} });
  assert.equal(verdict.state, "pending");
});

test("waitForCodeScanning: failedは、待たずに返す", async () => {
  const github = fakeGithub([[ghas("failure")]]);
  const verdict = await waitForCodeScanning({ github, context, sha: "abc", sleep: async () => { throw new Error("待ってはいけない"); } });
  assert.equal(verdict.state, "failed");
  assert.equal(github.calls(), 1);
});

// reusable-ci.ymlのmerge jobは、新しいファイルを使えないため、判定をインラインで持つ。
// 内容がずれていないことを、同じ入力で比べて確かめる
test("reusable-ci.ymlのインラインの判定は、このファイルの判定と、同じ結果を返す", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const yml = fs.readFileSync(path.join(__dirname, "../../workflows/reusable-ci.yml"), "utf8");
  const start = yml.indexOf("const judgeCodeScanning = (checkRuns) => {");
  const end = yml.indexOf("let scan = { state: \"none\"", start);
  assert.ok(start > 0 && end > start, "インラインの判定が見つかりません");
  const inline = new Function(`${yml.slice(start, end)}\nreturn judgeCodeScanning;`)();
  const fixtures = [
    [], [other], [analysis()], [analysis("in_progress", null)], [ghas("success")], [ghas("neutral")], [ghas("skipped")],
    [ghas("failure", "completed", "1 new alert")], [ghas("timed_out")], [ghas("action_required")], [ghas("cancelled")],
    [ghas(null, "in_progress")], [analysis(), ghas("success")], [analysis("in_progress", null), ghas("failure")], [ghas("stale")], [ghas("weird")],
  ];
  for (const runs of fixtures) assert.deepEqual(inline(runs), judgeCodeScanning(runs), JSON.stringify(runs));
});
