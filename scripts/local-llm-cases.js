"use strict";

// シャドーモードの実行器（local-llm-run.js）が使う、gitと「ケースの準備」の補助（#2402）。
// 過去の変更を再現するケースは、中身を書かず、場所（コミットとパス）だけを書ける。
// ここは、その場所から中身を読み、変更後のテストを実行の間だけ置き、作業ツリーを守る。

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { isForbiddenPath } = require("./local-llm-shadow.js");

const SAFE_ARG = /^[\w./@-]+$/;
// gitの参照は、コミットのハッシュ（と、その親を指す ^）だけを許す。オプションや式を紛れ込ませない
const GIT_REF = /^[0-9a-f]{7,40}\^?$/;

function safePaths(paths) {
  return (
    paths.length > 0 &&
    paths.every((item) => SAFE_ARG.test(item) && !item.startsWith("-") && !item.split("/").includes(".."))
  );
}

function git(workdir, args) {
  return execFileSync("git", args, { cwd: workdir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function assertCleanTree(workdir) {
  if (git(workdir, ["status", "--porcelain", "--untracked-files=no"]).trim() !== "") {
    throw new Error("作業ツリーに未コミットの変更があります。クリーンな状態で実行してください");
  }
}

function assertGitRef(ref) {
  if (!GIT_REF.test(String(ref))) throw new Error(`gitの参照が読めません（コミットのハッシュだけ許します）: ${ref}`);
  return String(ref);
}

function isSafeRelativePath(file) {
  return typeof file === "string" && safePaths([file]) && !isForbiddenPath(file);
}

// 定義ファイルのケースへ、gitから読んだ中身を入れる。中身が書いてあれば、そのまま使う
function materializeCase(task, workdir) {
  const needs = (item) => !(item && typeof item.content === "string");
  const fill = (items, ref) =>
    (Array.isArray(items) ? items : []).map((item) => {
      if (!needs(item)) return item;
      if (!isSafeRelativePath(item && item.path)) throw new Error(`パスが安全ではありません: ${item && item.path}`);
      return { ...item, content: git(workdir, ["show", `${ref}:${item.path}`]) };
    });
  const files = Array.isArray(task.files) ? task.files : [];
  const tests = Array.isArray(task.tests) ? task.tests : [];
  if (!files.some(needs) && !tests.some(needs)) return task;
  const result = { ...task };
  if (files.some(needs)) result.files = fill(files, assertGitRef(task.baseRef));
  if (tests.some(needs)) result.tests = fill(tests, assertGitRef(task.reference && task.reference.mergeCommit));
  return result;
}

// 変更後のテストを、実行の間だけ置く。戻す関数を返す（元からあったものはgitで、無かったものは削除で戻す）
function placeTests(workdir, tests) {
  const placed = [];
  const restore = () => {
    for (const item of placed.reverse()) {
      try {
        if (item.existed) git(workdir, ["checkout", "--", item.path]);
        else fs.rmSync(path.join(workdir, item.path), { force: true });
      } catch {
        // 戻せなかったものは、次のケースの前の「クリーンな作業ツリー」の確認で見つかる
      }
    }
  };
  try {
    for (const test of Array.isArray(tests) ? tests : []) {
      if (!isSafeRelativePath(test && test.path)) throw new Error(`テストのパスが安全ではありません: ${test && test.path}`);
      const target = path.join(workdir, test.path);
      placed.push({ path: test.path, existed: fs.existsSync(target) });
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, String(test.content ?? ""));
    }
  } catch (error) {
    restore();
    throw error;
  }
  return restore;
}

// 準備に失敗したケースの記録。判定の前なので、Claudeへは回さない（対象外として数え、理由を残す）
function prepareFailure(task, error) {
  return {
    id: task.id ?? null,
    kind: task.kind ?? null,
    eligible: false,
    patchAccepted: false,
    testPassed: false,
    escalated: false,
    ciPassed: null,
    claudeCostAvoidedUsd: 0,
    stage: "prepare",
    reasons: [`ケースの準備に失敗: ${error.message}`],
    durationMs: 0,
  };
}

// 今いる場所（ブランチ名、無ければコミット）。実行の最後に戻るために覚える
function currentPlace(workdir) {
  try {
    return git(workdir, ["symbolic-ref", "-q", "--short", "HEAD"]).trim();
  } catch {
    return git(workdir, ["rev-parse", "HEAD"]).trim();
  }
}


module.exports = {
  assertCleanTree,
  assertGitRef,
  currentPlace,
  git,
  isSafeRelativePath,
  materializeCase,
  placeTests,
  prepareFailure,
  safePaths,
};
