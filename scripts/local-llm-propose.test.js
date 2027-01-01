"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { alreadyDoneMarks, ensureWatchLabel, handoffComment, issueNumber, patchPaths, planFor, prBodyLines, proposeAll } = require("./local-llm-propose.js");

const PATCH = "diff --git a/docs/example.md b/docs/example.md\n--- a/docs/example.md\n+++ b/docs/example.md\n@@ -1 +1,2 @@\n a\n+b\n";
const passed = { id: "issue-2483", stage: "passed", patch: PATCH, durationMs: 142107 };
const failed = { id: "issue-9", stage: "test", testPassed: false, reasons: ["テストが失敗しました"] };

// コマンドを記録し、決まった答えを返す。fail に当たる呼び出しは、例外にする
function fakeRun({ labels = [], fail = null, grepHit = "" } = {}) {
  const calls = [];
  const run = (command, args) => {
    const line = [command, ...args].join(" ");
    calls.push(line);
    if (fail && line.includes(fail)) throw new Error(`失敗: ${fail}`);
    if (line.startsWith("git grep")) return grepHit;
    if (line.includes("--jq .title")) return "題名";
    if (line.includes("[.labels[].name]")) return JSON.stringify(labels);
    if (line.startsWith("git status")) return " M docs/example.md";
    if (line.startsWith("gh pr list")) return "[]";
    if (line.startsWith("gh pr create")) return "https://github.com/o/r/pull/9";
    return "";
  };
  return { run, calls };
}

function handoffDir(handoff) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-propose-"));
  fs.writeFileSync(path.join(dir, "case-0.json"), JSON.stringify(handoff));
  return dir;
}

const HANDOFF = { stage: "test", reasons: ["テストが失敗しました"], guidance: "直してください。", files: ["docs/example.md"], failedPatch: PATCH, testOutputTail: "NG 1件" };
const base = { repo: "o/r", baseRef: "abc1234" };

// 結果の種類だけを取り出す（台帳へ書く）
function outcomesOf({ results, labels = [], dir = handoffDir(HANDOFF), fail = null }) {
  return proposeAll({ ...base, results, handoffDir: dir, run: fakeRun({ labels, fail }).run }).outcomes;
}

test("planFor: 成功（パッチあり）はPR、それ以外はClaudeへ渡す。イシューでないidは、何もしない", () => {
  const plan = planFor([passed, failed, { id: "case-x", stage: "passed", patch: PATCH }, { id: "issue-5", stage: "passed" }]);
  assert.deepEqual(plan.map((item) => item.action), ["propose", "escalate", "skip", "escalate"]);
  assert.deepEqual(plan.map((item) => item.number), [2483, 9, null, 5]);
  assert.equal(issueNumber("issue-12"), 12);
  assert.equal(issueNumber("issue-1a"), null);
});

test("patchPaths: パッチが触るファイルを返す。安全でないパス・変更禁止のパスは、null", () => {
  assert.deepEqual(patchPaths(PATCH), ["docs/example.md"]);
  assert.equal(patchPaths(PATCH.replaceAll("docs/example.md", "../secret.md")), null);
  assert.equal(patchPaths(PATCH.replaceAll("docs/example.md", ".github/workflows/ci.yml")), null);
  assert.equal(patchPaths("説明だけ"), null);
});

test("prBodyLines: 軽量LLMが作った・未確認と、Closes（マージでイシューを閉じる・#2501）を書く", () => {
  const text = prBodyLines(2483, passed).join("\n");
  assert.match(text, /イシュー #2483 から作った変更です。\*\*内容は、人が読んで確かめていません。\*\*/);
  assert.match(text, /Closes #2483/);
  assert.doesNotMatch(text, /Refs #/);
  assert.match(text, /約142秒/);
  assert.match(text, /重複追加・無関係な大きな変更・実質差分なしでないこと/);
});

test("proposeAll: 成功した件は、パッチを適用して、PRを出し、ラベルを付けて、基準のコミットへ戻る", () => {
  const { run, calls } = fakeRun();
  const { lines, failed: count, outcomes } = proposeAll({ ...base, results: [passed], handoffDir: "/none", run, runUrl: "https://example.test/run/1" });
  assert.equal(count, 0);
  assert.deepEqual(lines, ["#2483: PR https://github.com/o/r/pull/9"]);
  assert.deepEqual(outcomes, [{ number: 2483, outcome: "pr", url: "https://github.com/o/r/pull/9", stage: "passed", reasons: [], durationMs: 142107, kind: undefined, claudeUsage: undefined, refinementTokens: undefined }]);
  assert.ok(calls.some((line) => line.includes("repos/o/r/issues/2483/labels") && line.includes("labels[]=local-llm-pr")), "イシューにも、PR済みのラベルを付ける");
  const order = ["git apply", "git checkout -B local-llm/issue-2483", "push --force origin HEAD:refs/heads/local-llm/issue-2483", "gh pr create", "gh pr edit https://github.com/o/r/pull/9 --add-label local-llm-pr", "git checkout -q --force --detach abc1234"];
  let at = -1;
  for (const part of order) {
    const found = calls.findIndex((line, i) => i > at && line.includes(part));
    assert.ok(found > at, `順に呼ばれていない: ${part}`);
    at = found;
  }
  const create = calls.find((line) => line.startsWith("gh pr create"));
  assert.match(create, /--title 題名/);
  assert.match(create, /内容は、人が読んで確かめていません/);
  assert.match(create, /実行: https:\/\/example\.test\/run\/1/);
});

test("proposeAll: 出したPRには、見届けのラベル claude-watch を付けない（先に、軽量LLM自身が直す・#2531）", () => {
  const { run, calls } = fakeRun();
  proposeAll({ ...base, results: [passed], handoffDir: "/none", run });
  assert.ok(!calls.some((line) => line.includes("claude-watch")));
});

test("ensureWatchLabel: ラベルを作る。作れなくても、例外にしない", () => {
  const ok = fakeRun();
  ensureWatchLabel(ok.run, "o/r");
  assert.ok(ok.calls.some((line) => line.includes("repos/o/r/labels") && line.includes("name=claude-watch")));
  const broken = fakeRun({ fail: "name=claude-watch" });
  assert.doesNotThrow(() => ensureWatchLabel(broken.run, "o/r"));
});

test("proposeAll: 失敗した件は、引き継ぎをコメントし、ready-for-auto を付ける。PRは作らない", () => {
  const { run, calls } = fakeRun({ labels: ["enhancement"] });
  const { lines } = proposeAll({ ...base, results: [failed], handoffDir: handoffDir(HANDOFF), run });
  assert.deepEqual(lines, ["#9: 引き継ぎをコメントし、ready-for-auto を付けた"]);
  assert.deepEqual(outcomesOf({ results: [failed], labels: ["enhancement"] }), [
    { number: 9, outcome: "handoff", url: undefined, stage: "test", reasons: ["テストが失敗しました"], durationMs: undefined, kind: undefined, claudeUsage: undefined, refinementTokens: undefined },
  ]);
  const comment = calls.find((line) => line.includes("/comments"));
  assert.match(comment, /軽量LLMで失敗したため、Claudeへ渡します（test）/);
  assert.match(comment, /失敗したパッチ/);
  assert.ok(calls.some((line) => line.includes("/labels") && line.includes("labels[]=ready-for-auto")));
  assert.ok(!calls.some((line) => line.startsWith("gh pr create")));
});

test("proposeAll: needs-human が付いていれば渡さない。ready-for-auto が付いていれば、コメントだけ", () => {
  const blocked = fakeRun({ labels: ["needs-human"] });
  const first = proposeAll({ ...base, results: [failed], handoffDir: handoffDir(HANDOFF), run: blocked.run });
  assert.match(first.lines[0], /needs-human が付いているため、Claudeへ渡しません/);
  assert.ok(!blocked.calls.some((line) => line.includes("/comments") || line.includes("/labels")));
  const already = fakeRun({ labels: ["ready-for-auto"] });
  const second = proposeAll({ ...base, results: [failed], handoffDir: handoffDir(HANDOFF), run: already.run });
  assert.match(second.lines[0], /すでに付いている/);
  assert.ok(already.calls.some((line) => line.includes("/comments")));
  assert.ok(!already.calls.some((line) => line.includes("/labels")));
});

test("proposeAll: 引き継ぎデータが無ければ、渡せないと書く。1件の失敗で、ほかの件を止めない", () => {
  const missing = proposeAll({ ...base, results: [failed], handoffDir: "/none", run: fakeRun().run });
  assert.match(missing.lines[0], /引き継ぎデータが見つからない/);
  const { run } = fakeRun({ fail: "gh pr create" });
  const both = proposeAll({ ...base, results: [passed, { ...failed, id: "issue-9" }], handoffDir: handoffDir(HANDOFF), run });
  assert.equal(both.failed, 1);
  assert.match(both.lines[0], /^#2483: 失敗しました/);
  assert.match(both.lines[1], /^#9: /);
});

test("handoffComment: 長すぎるコメントは、上限で切る", () => {
  const long = handoffComment({ ...HANDOFF, testOutputTail: "x".repeat(70000) }, "");
  assert.ok(long.length < 61000);
  assert.match(long, /長いため、ここで切りました/);
});

test("proposeAll: 結果の種類を返す（保留・データなし・失敗も、台帳に残せる）", () => {
  assert.equal(outcomesOf({ results: [failed], labels: ["needs-human"] })[0].outcome, "blocked");
  assert.equal(outcomesOf({ results: [failed], dir: "/none" })[0].outcome, "no-data");
  assert.equal(outcomesOf({ results: [passed], fail: "gh pr create" })[0].outcome, "error");
});

test("proposeAll: PR作成の直前に目印が最新のmainにあれば、PRを作らず、段階と理由で引き継ぐ（#2684）", () => {
  const marked = { ...passed, marks: ["新しい目印"] };
  const { run, calls } = fakeRun({ labels: ["enhancement"], grepHit: "FETCH_HEAD:docs/example.md" });
  const { lines, outcomes } = proposeAll({ ...base, results: [marked], handoffDir: "/none", run });
  assert.match(lines[0], /完了の目印が最新のmainにあるため、PRを作らず/);
  assert.deepEqual(outcomes, [
    {
      number: 2483,
      outcome: "handoff",
      url: undefined,
      stage: "already-done",
      reasons: ["完了の目印が、最新のmainに、すでにある: 新しい目印"],
      durationMs: 142107,
      kind: undefined,
      claudeUsage: undefined,
      refinementTokens: undefined,
    },
  ]);
  assert.ok(calls.some((line) => line.startsWith("git fetch --quiet origin main")), "最新のmainを取得する");
  assert.ok(calls.some((line) => line.startsWith("git grep -F -l -e 新しい目印 FETCH_HEAD")), "目印を再確認する");
  assert.ok(!calls.some((line) => line.startsWith("gh pr create")), "PRを作らない");
  const comment = calls.find((line) => line.includes("/comments"));
  assert.match(comment, /already-done/);
  assert.match(comment, /完了の目印が、最新のmainに、すでにある: 新しい目印/);
  assert.ok(calls.some((line) => line.includes("labels[]=ready-for-auto")));
});

test("alreadyDoneMarks: 目印が無ければ確かめない。見つからなければ空。取得できなければ止める", () => {
  const { run, calls } = fakeRun();
  assert.deepEqual(alreadyDoneMarks(passed, run), []);
  assert.equal(calls.length, 0);
  assert.deepEqual(alreadyDoneMarks({ marks: ["目印"] }, fakeRun().run), []);
  const noHit = () => {
    throw Object.assign(new Error("exit 1"), { status: 1 });
  };
  // fetchは成功し、grepだけが「見つからない」になる形
  let fetched = false;
  const grepMiss = (command, args) => {
    if (args[0] === "fetch") {
      fetched = true;
      return "";
    }
    return noHit();
  };
  assert.deepEqual(alreadyDoneMarks({ marks: ["目印"] }, grepMiss), []);
  assert.equal(fetched, true);
  assert.throws(
    () => alreadyDoneMarks({ marks: ["目印"] }, () => { throw new Error("network"); }),
    (error) => error.stage === "already-done-check" && /PRを作らない/.test(error.message),
  );
});
