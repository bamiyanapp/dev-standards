"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { applyEdit, buildPatch, locate, parseEdits, patchFromOutput } = require("./local-llm-edits.js");
const { runCase } = require("./local-llm-run.js");

function block(file, search, replace) {
  const head = file ? "FILE: " + file + "\n" : "";
  return head + "<<<<<<< SEARCH\n" + search + "\n=======\n" + replace + "\n>>>>>>> REPLACE\n";
}

function makeRepo(content = "一行目\n長い文。\n三行目\n") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-edits-"));
  const run = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  run("init", "-q");
  run("config", "user.email", "test@example.com");
  run("config", "user.name", "test");
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "docs/example.md"), content);
  fs.writeFileSync(path.join(dir, "docs/example.test.js"), 'const fs = require("node:fs");\nprocess.exit(fs.readFileSync("docs/example.md", "utf8").includes("短い文。") ? 0 : 1);\n');
  run("add", ".");
  run("commit", "-q", "-m", "init");
  return dir;
}

const task = {
  id: "t",
  kind: "small-fix",
  title: "文を短くする",
  body: "長い文を短くする",
  files: [{ path: "docs/example.md", content: "一行目\n長い文。\n三行目\n" }],
  tests: [],
  testCommand: "node --test docs/example.test.js",
};

test("parseEdits: FILE行つきの複数ブロックを、説明文やコードフェンスごしに取り出す", () => {
  const raw = `説明です。\n\`\`\`\n${block("a.md", "x", "y")}${block("b.md", "p\nq", "r")}\`\`\`\n`;
  assert.deepEqual(parseEdits(raw), [
    { path: "a.md", search: "x", replace: "y" },
    { path: "b.md", search: "p\nq", replace: "r" },
  ]);
});

test("parseEdits: FILE行が無いブロックは、pathがnullになる。ブロックが無ければ空", () => {
  assert.deepEqual(parseEdits(block("", "x", "y")), [{ path: null, search: "x", replace: "y" }]);
  assert.deepEqual(parseEdits("diff --git a/x b/x\n"), []);
  assert.deepEqual(parseEdits("<<<<<<< SEARCH\nx\n=======\ny\n"), []);
});

test("parseEdits: 変更後の行に混ざった区切り線を、problem として記録する（#2477）", () => {
  const stray = "FILE: a.md\n<<<<<<< SEARCH\n古い行\n=======\n新しい行\n=======\n新しい行（重複）\n>>>>>>> REPLACE\n";
  const [edit] = parseEdits(stray);
  assert.match(edit.problem, /変更後の行に、区切り線（=======）/);
  assert.equal(edit.replace, "新しい行\n=======\n新しい行（重複）");
  const reopened = "FILE: a.md\n<<<<<<< SEARCH\n古い行\n=======\n新しい行\n<<<<<<< SEARCH\n別の行\n>>>>>>> REPLACE\n";
  assert.match(parseEdits(reopened)[0].problem, /変更後の行に、区切り線（<<<<<<< SEARCH）/);
});

test("parseEdits: 変更前の行に混ざった開始線・終了線も、problem にする。崩れていないブロックには付けない（#2477）", () => {
  const closedEarly = "FILE: a.md\n<<<<<<< SEARCH\n古い行\n>>>>>>> REPLACE\n";
  assert.equal(parseEdits(closedEarly).length, 0);
  const reopened = "FILE: a.md\n<<<<<<< SEARCH\n古い行\n<<<<<<< SEARCH\n別の行\n=======\n新しい行\n>>>>>>> REPLACE\n";
  assert.match(parseEdits(reopened)[0].problem, /変更前の行に、区切り線（<<<<<<< SEARCH）/);
  const clean = parseEdits("FILE: a.md\n<<<<<<< SEARCH\n古い行\n=======\n新しい行\n>>>>>>> REPLACE\n");
  assert.deepEqual(clean, [{ path: "a.md", search: "古い行", replace: "新しい行" }]);
});

test("patchFromOutput: 区切り線が混ざったブロックは、extract の失敗にして、差分を作らない（#2477）", () => {
  const stray = "FILE: a.md\n<<<<<<< SEARCH\n古い行\n=======\n新しい行\n=======\n新しい行（重複）\n>>>>>>> REPLACE\n";
  const out = patchFromOutput(stray, { files: [{ path: "a.md" }] }, "/nonexistent");
  assert.equal(out.patchText, undefined);
  assert.equal(out.failure.stage, "extract");
  assert.match(out.failure.reasons[0], /^ブロック1: 変更後の行に、区切り線/);
  // 崩れたブロックが1つでもあれば、ほかのブロックが正しくても、全体を失敗にする
  const mixed = block("a.md", "x", "y") + stray;
  assert.match(patchFromOutput(mixed, { files: [{ path: "a.md" }] }, "/nonexistent").failure.reasons[0], /^ブロック2:/);
});

test("locate・applyEdit: 完全一致を使い、複数か所・見つからない・空は、エラーにする", () => {
  assert.deepEqual(applyEdit("a\nb\nc\n", { search: "b", replace: "B" }), { text: "a\nB\nc\n" });
  assert.match(applyEdit("a\nb\nb\n", { search: "b", replace: "B" }).error, /複数/);
  assert.match(applyEdit("a\n", { search: "z", replace: "Z" }).error, /見つからない/);
  assert.match(applyEdit("a\n", { search: "  ", replace: "Z" }).error, /空/);
});

test("locate: 行ごとの前後の空白の違いは許し、その行の範囲だけを置き換える", () => {
  const text = "x\n  foo\n  bar\ny\n";
  assert.equal(applyEdit(text, { search: "foo\n    bar", replace: "  baz" }).text, "x\n  baz\ny\n");
  assert.deepEqual(locate("a\nb\n", "b"), { start: 2, end: 3 });
});

test("locate: 空白の足し引きは許し、元の本文の位置で、その範囲だけを置き換える（#2471）", () => {
  const original = "前の行。\n例外は、パッチを適用するPRだけである。workflowファイルを変更できない。\n後の行。\n";
  // モデルは、日本語と英数字の間に空白を足しがちである
  const spaced = "例外は、パッチを適用する PR だけである。workflow ファイルを変更できない。";
  const found = locate(original, spaced);
  assert.equal(original.slice(found.start, found.end), "例外は、パッチを適用するPRだけである。workflowファイルを変更できない。");
  assert.equal(applyEdit(original, { search: spaced, replace: "置換後。" }).text, "前の行。\n置換後。\n後の行。\n");
  // 文の途中だけ・空白を減らした場合も、同じように当たる
  const fragment = locate(original, "パッチを 適用する PR だけである。 workflow ファイルを");
  assert.equal(original.slice(fragment.start, fragment.end), "パッチを適用するPRだけである。workflowファイルを");
  const text = "A B C D E F G H I J K L M N O P Q R S T U V\n";
  const squeezed = locate(text, "ABCDEFGHIJKLMNOPQRSTUV");
  assert.equal(text.slice(squeezed.start, squeezed.end), "A B C D E F G H I J K L M N O P Q R S T U V");
});

test("locate: 空白を除いて20文字に満たない・複数か所に当たる・語句が違うときは、失敗にする（#2471）", () => {
  assert.match(applyEdit("a b c d e\n", { search: "abcde", replace: "X" }).error, /見つからない/);
  const twice = "同じ長い文を、二度書いても、まだ足りないほどの長さにする。\n同じ 長い文を、二度書いても、まだ足りないほどの長さにする。\n";
  assert.match(applyEdit(twice, { search: "同じ長い文を、 二度書いても、まだ足りないほどの長さにする。", replace: "X" }).error, /複数/);
  const text = "この行は、十分に長い文で、空白以外の語句が違うと当たらない。\n";
  assert.match(applyEdit(text, { search: "この行は、十分に長い文で、空白以外の言葉が違うと当たらない。", replace: "X" }).error, /見つからない/);
});

test("buildPatch: gitでdiffを作り、作業ツリーは元に戻る", () => {
  const dir = makeRepo();
  const built = buildPatch(parseEdits(block("", "長い文。", "短い文。")), task, dir);
  assert.equal(built.ok, true);
  assert.match(built.patchText, /^diff --git a\/docs\/example\.md b\/docs\/example\.md/);
  assert.match(built.patchText, /-長い文。/);
  assert.match(built.patchText, /\+短い文。/);
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), "一行目\n長い文。\n三行目\n");
  const patchFile = path.join(dir, "p.diff");
  fs.writeFileSync(patchFile, built.patchText);
  execFileSync("git", ["apply", "--check", patchFile], { cwd: dir });
});

test("buildPatch: 対象外のファイル・ファイル不明・見つからない行は、段階つきで失敗し、ツリーは汚れない", () => {
  const dir = makeRepo();
  assert.deepEqual(buildPatch(parseEdits(block("docs/other.md", "x", "y")), task, dir), { ok: false, stage: "validate", reasons: ["対象外のファイル: docs/other.md"] });
  const two = { ...task, files: [...task.files, { path: "docs/example.test.js", content: "" }] };
  assert.equal(buildPatch(parseEdits(block("", "x", "y")), two, dir).stage, "apply");
  const missing = buildPatch(parseEdits(block("", "存在しない行", "y")), task, dir);
  assert.equal(missing.stage, "apply");
  assert.match(missing.reasons[0], /見つからない/);
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }), "");
});

test("runCase: 変更のブロックで答えると、diffを作って適用し、テストが緑なら成功する", async () => {
  const dir = makeRepo();
  const { record, handoff } = await runCase({ task, workdir: dir, generate: async () => block("docs/example.md", "長い文。", "短い文。") });
  assert.equal(record.stage, "passed");
  assert.equal(record.testPassed, true);
  assert.equal(handoff, null);
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), "一行目\n長い文。\n三行目\n");
});

test("runCase: 変更前の行が見つからないときは、applyの失敗として、出力を引き継ぎに残す", async () => {
  const dir = makeRepo();
  const raw = block("docs/example.md", "存在しない行", "短い文。");
  const { record, handoff } = await runCase({ task, workdir: dir, generate: async () => raw });
  assert.equal(record.stage, "apply");
  assert.equal(record.escalated, true);
  assert.match(record.reasons[0], /見つからない/);
  assert.match(handoff.failedPatch, /存在しない行/);
});

test("runCase: 区切り線が混ざった出力は、extractの失敗になり、ファイルを変えず、出力を引き継ぎに残す（#2477）", async () => {
  const dir = makeRepo();
  const before = fs.readFileSync(path.join(dir, "docs/example.md"), "utf8");
  const raw = "FILE: docs/example.md\n<<<<<<< SEARCH\n" + before.split("\n")[0] + "\n=======\n短い文。\n=======\n短い文。\n>>>>>>> REPLACE\n";
  const { record, handoff } = await runCase({ task, workdir: dir, generate: async () => raw });
  assert.equal(record.stage, "extract");
  assert.equal(record.escalated, true);
  assert.equal(record.testPassed, false);
  assert.match(record.reasons[0], /区切り線/);
  assert.match(handoff.failedPatch, /短い文。\n=======\n短い文。/);
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), before);
});

test("runCase: ブロックもdiffも無い出力は、extractの失敗になる", async () => {
  const dir = makeRepo();
  const { record } = await runCase({ task, workdir: dir, generate: async () => "直しました。" });
  assert.equal(record.stage, "extract");
});
