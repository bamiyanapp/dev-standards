"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { evaluateCodeScanning, checkCodeScanning } = require("./codeScanningGate.js");

const context = { repo: { owner: "bamiyanapp", repo: "dev-standards" } };
const analysis = (over = {}) => ({ name: "CodeQL解析 (javascript-typescript)", app: { slug: "github-actions" }, status: "completed", conclusion: "success", ...over });
const result = (over = {}) => ({ name: "CodeQL", app: { slug: "github-advanced-security" }, status: "completed", conclusion: "success", html_url: "https://example.invalid/r", ...over });
const other = (over = {}) => ({ name: "CI / 単体", app: { slug: "github-actions" }, status: "completed", conclusion: "success", ...over });

test("evaluateCodeScanning: CodeQLを使っていないPRは、そのまま通す（従来どおり）", () => {
  assert.equal(evaluateCodeScanning([]).state, "none");
  assert.equal(evaluateCodeScanning([other(), other({ conclusion: "failure" })]).state, "none"); // CodeQLと関係の無いcheck runは、見ない
});

test("evaluateCodeScanning: 結果が成功なら通す", () => {
  assert.equal(evaluateCodeScanning([other(), analysis(), result()]).state, "clear");
});

test("evaluateCodeScanning: 結果のcheck runが失敗（新しい指摘）なら止める", () => {
  const v = evaluateCodeScanning([analysis(), result({ conclusion: "failure" })]);
  assert.equal(v.state, "blocked");
  assert.deepEqual(v.runs.map((r) => r.name), ["CodeQL"]);
});

test("evaluateCodeScanning: 要対応・タイムアウト・キャンセルも止める。解析の失敗も止める（確認できないため）", () => {
  for (const conclusion of ["action_required", "timed_out", "cancelled"]) {
    assert.equal(evaluateCodeScanning([analysis(), result({ conclusion })]).state, "blocked", conclusion);
  }
  assert.equal(evaluateCodeScanning([analysis({ conclusion: "failure" })]).state, "blocked");
});

test("evaluateCodeScanning: 解析または結果が未完了なら待つ", () => {
  assert.equal(evaluateCodeScanning([analysis({ status: "in_progress", conclusion: null })]).state, "pending");
  assert.equal(evaluateCodeScanning([analysis(), result({ status: "queued", conclusion: null })]).state, "pending");
});

test("evaluateCodeScanning: 解析は終わったが、結果のcheck runが無いときは、result-missing", () => {
  assert.equal(evaluateCodeScanning([analysis()]).state, "result-missing");
});

test("evaluateCodeScanning: 未完了が、失敗より先に判定される（終わるまで待つ）", () => {
  assert.equal(evaluateCodeScanning([analysis({ status: "in_progress", conclusion: null }), result({ conclusion: "failure" })]).state, "pending");
});

function fakeGithub(...responses) {
  let i = 0;
  const listForRef = () => {};
  return {
    rest: { checks: { listForRef } },
    paginate: async (fn, params) => {
      assert.equal(fn, listForRef);
      assert.equal(params.ref, "sha1");
      const r = responses[Math.min(i++, responses.length - 1)];
      if (r instanceof Error) throw r;
      return r;
    },
    calls: () => i,
  };
}
const noSleep = async () => {};

test("checkCodeScanning: 指摘が無ければ通す", async () => {
  const out = await checkCodeScanning({ github: fakeGithub([analysis(), result()]), context, sha: "sha1", sleep: noSleep });
  assert.equal(out.allow, true);
  assert.equal(out.state, "clear");
});

test("checkCodeScanning: CodeQLが無ければ、待たずに通す", async () => {
  const github = fakeGithub([other()]);
  const out = await checkCodeScanning({ github, context, sha: "sha1", sleep: noSleep });
  assert.equal(out.allow, true);
  assert.equal(out.state, "none");
  assert.equal(github.calls(), 1);
});

test("checkCodeScanning: 重大な指摘があれば、自動マージしない（理由とURLを出す）", async () => {
  const out = await checkCodeScanning({ github: fakeGithub([analysis(), result({ conclusion: "failure" })]), context, sha: "sha1", sleep: noSleep });
  assert.equal(out.allow, false);
  assert.equal(out.state, "blocked");
  assert.match(out.message, /CodeQL（failure）https:\/\/example\.invalid\/r/);
});

test("checkCodeScanning: 解析が終わるまで待ってから、判断する", async () => {
  const running = [analysis({ status: "in_progress", conclusion: null })];
  const github = fakeGithub(running, running, [analysis(), result({ conclusion: "failure" })]);
  let slept = 0;
  const out = await checkCodeScanning({ github, context, sha: "sha1", sleep: async () => { slept++; } });
  assert.equal(out.state, "blocked");
  assert.equal(slept, 2);
  assert.equal(github.calls(), 3);
});

test("checkCodeScanning: 待っても終わらなければ、確認できないため、自動マージしない", async () => {
  const out = await checkCodeScanning({ github: fakeGithub([analysis({ status: "in_progress", conclusion: null })]), context, sha: "sha1", timeoutMs: 0, sleep: noSleep });
  assert.equal(out.allow, false);
  assert.equal(out.state, "timeout");
});

test("checkCodeScanning: 結果のcheck runが出ないときは、猶予のあとで、警告つきで通す", async () => {
  const out = await checkCodeScanning({ github: fakeGithub([analysis()]), context, sha: "sha1", resultGraceMs: 0, sleep: noSleep });
  assert.equal(out.allow, true);
  assert.equal(out.state, "result-missing");
});

test("checkCodeScanning: 読み取れない（403・404）ときは、警告つきで通す。それ以外のエラーは投げる", async () => {
  for (const status of [403, 404]) {
    const err = Object.assign(new Error("denied"), { status });
    const out = await checkCodeScanning({ github: fakeGithub(err), context, sha: "sha1", sleep: noSleep });
    assert.equal(out.allow, true);
    assert.equal(out.state, "unavailable");
  }
  await assert.rejects(checkCodeScanning({ github: fakeGithub(Object.assign(new Error("boom"), { status: 500 })), context, sha: "sha1", sleep: noSleep }), /boom/);
});

// reusable-ci.yml の merge job は、このファイルを読み込めない（checkoutしないため）ので、
// BEGIN〜END の本文を、インラインで複製している。2つの本文が、ずれていないことを確かめる
function between(text) {
  const m = text.match(/\/\/ BEGIN codeScanningGate\n([\s\S]*?)\n\s*\/\/ END codeScanningGate/);
  assert.ok(m, "BEGIN〜END の印が見つからない");
  return m[1].split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
}

test("インラインの複製（reusable-ci.yml）が、このファイルの本文と一致する", () => {
  const lib = between(fs.readFileSync(path.join(__dirname, "codeScanningGate.js"), "utf8"));
  const inline = between(fs.readFileSync(path.join(__dirname, "../../workflows/reusable-ci.yml"), "utf8"));
  assert.equal(inline, lib);
});

test("複合action merge-pr が、このファイルを読み込み、マージの前に確かめる", () => {
  const action = fs.readFileSync(path.join(__dirname, "../merge-pr/action.yml"), "utf8");
  assert.match(action, /\.\.\/lib\/codeScanningGate\.js/);
  assert.ok(action.indexOf("checkCodeScanning") < action.indexOf("mergePrWithRetry(")); // マージより前
});
