"use strict";

// reusable-cd.yml内の自リポジトリのaction参照は、版を固定しない（#2278）。
// 版を書くと、Renovateの版上げPRがworkflowファイルだけを変える形で出続け、
// コードオーナー承認必須のルールセットで止まる。自己リポジトリ参照（$/）は
// 実行中のコミットへ解決されるため、版上げPR自体が発生しない。
// workflow変更は引き継ぎパッチで適用するため、適用前はパッチの存在と中身を、
// 適用後はworkflow自体を確かめる。パッチだけ消して未適用の状態では、失敗する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const ACTIONS = ["copy-release-config", "copy-changelog-script"];

test("reusable-cd.ymlの自己参照は、$/形式で版を書かない（#2278）", () => {
  const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/reusable-cd.yml"), "utf8");
  const patchPath = path.join(ROOT, ".github/pending-workflow-patches/2278.patch");
  if (fs.existsSync(patchPath)) {
    const patch = fs.readFileSync(patchPath, "utf8");
    for (const action of ACTIONS) {
      assert.match(patch, new RegExp(`^\\+\\s+uses: \\$/\\.github/actions/${action}$`, "m"));
    }
    return;
  }
  for (const action of ACTIONS) {
    assert.match(workflow, new RegExp(`^\\s+uses: \\$/\\.github/actions/${action}$`, "m"));
    assert.doesNotMatch(workflow, new RegExp(`uses: bamiyanapp/dev-standards/\\.github/actions/${action}@`));
  }
});
