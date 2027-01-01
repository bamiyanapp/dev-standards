"use strict";

// 軽量LLMのPR前の内容判定（#2684）。
// 重複追加・無関係な大きな変更・実質差分なしを弾き、正常な小さな修正は弾かない。

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { checkPatchContent } = require("./local-llm-content-check.js");
const { runCase } = require("./local-llm-run.js");

const patch = (removed, added) =>
  [
    "diff --git a/docs/example.md b/docs/example.md",
    "--- a/docs/example.md",
    "+++ b/docs/example.md",
    "@@ -1,3 +1,3 @@",
    ...removed.map((line) => `-${line}`),
    ...added.map((line) => `+${line}`),
    "",
  ].join("\n");

const BEFORE = "既存の説明文です。ここに手順を書きます。\n別の行です。\n";

test("checkPatchContent: 対象ファイル内にすでにある行の追加は、duplicate で弾く", () => {
  const verdict = checkPatchContent(patch([], ["既存の説明文です。ここに手順を書きます。"]), {
    beforeTexts: [BEFORE],
    marks: ["手順"],
  });
  assert.equal(verdict.accepted, false);
  assert.equal(verdict.stage, "duplicate");
  assert.match(verdict.reasons[0], /重複追加/);
});

test("checkPatchContent: 関連文書にすでにある段落の追加は、duplicate で弾く", () => {
  const related = "関連文書の段落です。\n二行目も同じ内容です。\n";
  // 行の切り方を変えた段落でも、段落として同じなら弾く
  const verdict = checkPatchContent(patch([], ["関連文書の段落です。二行目も", "同じ内容です。"]), {
    beforeTexts: [BEFORE, related],
    marks: ["段落"],
  });
  assert.equal(verdict.accepted, false);
  assert.equal(verdict.stage, "duplicate");
});

test("checkPatchContent: 目印と無関係な大きな追加は、unrelated で弾く", () => {
  const added = ["目印を含む新しい文です。", ...Array.from({ length: 40 }, (_, i) => `無関係な追加の行${i}です。`)];
  const verdict = checkPatchContent(patch([], added), { beforeTexts: [BEFORE], marks: ["目印"] });
  assert.equal(verdict.accepted, false);
  assert.equal(verdict.stage, "unrelated");
  assert.match(verdict.reasons[0], /無関係な大きな変更/);
});

test("checkPatchContent: 空白だけ・実質同じ・目印だけの変更は、no-diff で弾く", () => {
  const whitespace = checkPatchContent(patch(["既存の説明文です。"], ["  既存の説明文です。  "]), {
    beforeTexts: [BEFORE],
    marks: ["説明文"],
  });
  assert.equal(whitespace.stage, "no-diff");
  const blankOnly = checkPatchContent(patch([""], ["", ""]), { beforeTexts: [BEFORE], marks: ["説明文"] });
  assert.equal(blankOnly.stage, "no-diff");
  const markOnly = checkPatchContent(patch([], ["新しい目印"]), { beforeTexts: [BEFORE], marks: ["新しい目印"] });
  assert.equal(markOnly.stage, "no-diff");
  assert.match(markOnly.reasons[0], /完了の目印だけ/);
});

test("checkPatchContent: 正常な小さな修正は弾かない", () => {
  // 目印を含む文への書き換え
  const rewrite = checkPatchContent(patch(["既存の説明文です。ここに手順を書きます。"], ["新しい目印を含む説明文です。"]), {
    beforeTexts: [BEFORE],
    marks: ["新しい目印"],
  });
  assert.deepEqual(rewrite, { accepted: true, stage: "content", reasons: [] });
  // 目印を含む小さな段落の追加
  const addition = checkPatchContent(
    patch([], ["新しい目印の使い方を書きます。", "まず、設定を開きます。", "次に、保存します。"]),
    { beforeTexts: [BEFORE], marks: ["新しい目印"] },
  );
  assert.equal(addition.accepted, true);
  // 短い行の繰り返し（閉じ括弧など）は、重複とみなさない
  const short = checkPatchContent(patch([], ["}", "}"]), { beforeTexts: ["}\n}\n"], marks: [] });
  assert.equal(short.accepted, true);
  // 行の移動は、重複追加ではない
  const moved = checkPatchContent(patch(["既存の説明文です。ここに手順を書きます。"], ["既存の説明文です。ここに手順を書きます。"]), {
    beforeTexts: [BEFORE],
    marks: [],
  });
  assert.equal(moved.stage, "no-diff");
});

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" });

test("runCase: 重複追加は検査の前に弾き、段階と理由を引き継ぎへ残す。正常な修正は通る", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-content-"));
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "t@example.com");
  git(dir, "config", "user.name", "t");
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "docs/example.md"), BEFORE);
  // 関連文書にも、同じ段落がある
  fs.writeFileSync(path.join(dir, "docs/related.md"), "関連文書だけにある説明の段落です。\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "init");
  const diffFor = (content) => {
    fs.writeFileSync(path.join(dir, "docs/example.md"), content);
    const text = git(dir, "diff");
    git(dir, "checkout", "--", "docs/example.md");
    return text;
  };
  const task = {
    kind: "doc-wording",
    title: "目印を足す",
    body: "docs/example.md に新しい目印を書く。",
    labels: ["documentation"],
    files: [{ path: "docs/example.md", content: BEFORE }],
    tests: [],
    testCommand: "npm run lint:text",
    marks: ["新しい目印"],
  };
  const passingTest = () => ({ passed: true, output: "" });
  const duplicate = await runCase({
    task,
    workdir: dir,
    generate: async () => diffFor(`${BEFORE}関連文書だけにある説明の段落です。\n新しい目印を含む文です。\n`),
    runTest: passingTest,
  });
  assert.equal(duplicate.record.stage, "duplicate");
  assert.equal(duplicate.record.testPassed, false);
  assert.equal(duplicate.record.escalated, true);
  assert.deepEqual(duplicate.record.marks, ["新しい目印"]);
  assert.equal(duplicate.handoff.stage, "duplicate");
  assert.match(duplicate.handoff.reasons[0], /重複追加/);
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), BEFORE);
  const good = await runCase({
    task,
    workdir: dir,
    generate: async () => diffFor(`${BEFORE}新しい目印を含む文です。\n`),
    runTest: passingTest,
  });
  assert.equal(good.record.stage, "passed");
  assert.deepEqual(good.record.marks, ["新しい目印"]);
});
