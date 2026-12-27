"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  assertGitRef,
  isSafeRelativePath,
  materializeCase,
  placeTests,
} = require("./local-llm-cases.js");
const { runCases } = require("./local-llm-run.js");
const { classifyTask, summarizeResults } = require("./local-llm-shadow.js");

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const LIB = (value) => `module.exports = () => ${value};\n`;
const SPEC = [
  'const assert = require("node:assert/strict");',
  'const test = require("node:test");',
  'test("2を返す", () => assert.equal(require("./lib.js")(), 2));',
  "",
].join("\n");

// 3つのコミットを作る。base: lib.jsが1を返す。reference: テストを足し、lib.jsを2に直す。later: lib.jsが3に変わる
function makeHistory() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-cases-test-"));
  git(dir, "init", "-q", "-b", "main");
  git(dir, "config", "user.email", "t@example.com");
  git(dir, "config", "user.name", "t");
  fs.writeFileSync(path.join(dir, "lib.js"), LIB(1));
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "base");
  const base = git(dir, "rev-parse", "HEAD");
  fs.writeFileSync(path.join(dir, "lib.js"), LIB(2));
  fs.writeFileSync(path.join(dir, "lib.test.js"), SPEC);
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "reference");
  const reference = git(dir, "rev-parse", "HEAD");
  fs.writeFileSync(path.join(dir, "lib.js"), LIB(3));
  git(dir, "commit", "-q", "-am", "later");
  return { dir, base, reference, truePatch: git(dir, "diff", base, reference, "--", "lib.js") + "\n" };
}

const definition = (history, over = {}) => ({
  id: "case-1",
  kind: "small-fix",
  title: "lib.js が2を返すようにする",
  body: "lib.js の戻り値を2にする。",
  labels: [],
  files: [{ path: "lib.js" }],
  tests: [{ path: "lib.test.js" }],
  testCommand: "node --test lib.test.js",
  baseRef: `${history.base}`,
  reference: { mergeCommit: history.reference },
  ...over,
});

test("assertGitRef: コミットのハッシュ（と親を指す ^）だけを許す", () => {
  assert.equal(assertGitRef("abc1234"), "abc1234");
  assert.equal(assertGitRef(`${"a".repeat(40)}^`), `${"a".repeat(40)}^`);
  for (const bad of ["HEAD", "main", "--upload-pack=x", "abc1234;ls", "abc12", "abc1234^^", undefined]) {
    assert.throws(() => assertGitRef(bad), /gitの参照/);
  }
});

test("isSafeRelativePath: 上の階層・絶対パス・変更禁止パスは許さない", () => {
  assert.equal(isSafeRelativePath("scripts/a.test.js"), true);
  for (const bad of ["../a.js", "/etc/passwd", ".github/workflows/x.yml", "-rf", "a b.js", "", undefined]) {
    assert.equal(isSafeRelativePath(bad), false, String(bad));
  }
});

test("種別 small-fix は、シャドーモードだけで対象になる（本番の既定では対象外）", () => {
  const task = { kind: "small-fix", title: "t", body: "b", files: [{ path: "lib.js", content: "x" }] };
  assert.equal(classifyTask(task).eligible, false);
  assert.match(classifyTask(task).reasons.join(" "), /対象外の種別/);
  assert.equal(classifyTask(task, { shadow: true }).eligible, true);
});

test("materializeCase: 変更前のファイルと、変更後のテストを、gitから読む", () => {
  const history = makeHistory();
  const task = materializeCase(definition(history), history.dir);
  assert.equal(task.files[0].content, LIB(1));
  assert.equal(task.tests[0].content, SPEC);
  const written = { files: [{ path: "lib.js", content: "そのまま" }], tests: [] };
  assert.equal(materializeCase(written, history.dir), written);
  assert.throws(() => materializeCase(definition(history, { files: [{ path: "../x.js" }] }), history.dir), /安全ではありません/);
  assert.throws(() => materializeCase(definition(history, { baseRef: "main" }), history.dir), /gitの参照/);
});

test("placeTests: 実行の間だけ置き、元からあるものは元に戻し、無かったものは消す", () => {
  const history = makeHistory();
  const restore = placeTests(history.dir, [
    { path: "lib.test.js", content: "上書き\n" },
    { path: "new/dir/new.test.js", content: "新規\n" },
  ]);
  assert.equal(fs.readFileSync(path.join(history.dir, "lib.test.js"), "utf8"), "上書き\n");
  assert.equal(fs.readFileSync(path.join(history.dir, "new/dir/new.test.js"), "utf8"), "新規\n");
  restore();
  assert.equal(fs.readFileSync(path.join(history.dir, "lib.test.js"), "utf8"), SPEC);
  assert.equal(fs.existsSync(path.join(history.dir, "new/dir/new.test.js")), false);
  assert.equal(git(history.dir, "status", "--porcelain", "--untracked-files=no"), "");
  assert.throws(() => placeTests(history.dir, [{ path: "../out.js", content: "x" }]), /安全ではありません/);
});

test("runCases: 基準のコミットへ切り替えて動かし、終わったら元の枝へ戻る", async () => {
  const history = makeHistory();
  const seen = [];
  const generate = async (prompt) => {
    seen.push(prompt);
    return history.truePatch;
  };
  const { results, handoffs } = await runCases({ cases: [definition(history)], workdir: history.dir, generate });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, "case-1");
  assert.equal(results[0].kind, "small-fix");
  assert.equal(results[0].testPassed, true, JSON.stringify(results[0]));
  assert.deepEqual(handoffs, []);
  assert.match(seen[0], /module\.exports = \(\) => 1;/);
  assert.equal(git(history.dir, "rev-parse", "--abbrev-ref", "HEAD"), "main");
  assert.equal(fs.readFileSync(path.join(history.dir, "lib.js"), "utf8"), LIB(3));
  assert.equal(git(history.dir, "status", "--porcelain", "--untracked-files=no"), "");
  const summary = summarizeResults(results).metrics.byKind;
  assert.deepEqual(summary, { "small-fix": { eligible: 1, succeeded: 1, successRate: 1 } });
});

test("runCases: 変更後のテストが赤のままなら、Claudeへ渡す引き継ぎになる", async () => {
  const history = makeHistory();
  const noop = async () => "diff --git a/lib.js b/lib.js\n--- a/lib.js\n+++ b/lib.js\n@@ -1 +1 @@\n-module.exports = () => 1;\n+module.exports = () => 1; // 変えていない\n";
  const { results, handoffs } = await runCases({ cases: [definition(history)], workdir: history.dir, generate: noop });
  assert.equal(results[0].testPassed, false);
  assert.equal(results[0].stage, "test");
  assert.equal(handoffs.length, 1);
  assert.equal(git(history.dir, "rev-parse", "--abbrev-ref", "HEAD"), "main");
});

test("runCases: 準備に失敗したケースは、対象外として記録し、ほかのケースを続ける", async () => {
  const history = makeHistory();
  const generate = async () => history.truePatch;
  const cases = [definition(history, { id: "broken", baseRef: "deadbeef" }), definition(history)];
  const { results } = await runCases({ cases, workdir: history.dir, generate });
  assert.equal(results[0].stage, "prepare");
  assert.equal(results[0].eligible, false);
  assert.match(results[0].reasons[0], /準備に失敗/);
  assert.equal(results[1].testPassed, true);
});
