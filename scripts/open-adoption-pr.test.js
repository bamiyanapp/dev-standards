"use strict";

// scripts/open-adoption-pr.js（issue #2253）。PRを出す処理そのものは、open-bot-pr.jsにあり、
// site-open-apps-pr.test.jsが、手元のgitと偽のghで確かめている。ここでは、採用状況の文書だけが対象で、
// 専用のブランチ・題名で動くことを、偽のコマンドの記録で確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const { BRANCH, PATHS, openAdoptionPr } = require("./open-adoption-pr.js");

function recorder({ status = "", openPrs = [] } = {}) {
  const calls = [];
  const run = (command, args) => {
    calls.push([command, ...args]);
    if (command === "git" && args[0] === "status") return status;
    if (command === "gh" && args[1] === "list") return JSON.stringify(openPrs);
    return "https://github.com/o/r/pull/9";
  };
  return { calls, run };
}

test("変更の対象は、採用状況の文書だけである", () => {
  assert.deepEqual(PATHS, ["docs/intro/shared-adoption-status"]);
  const { calls, run } = recorder();
  openAdoptionPr({ run });
  assert.deepEqual(calls[0], ["git", "status", "--porcelain", "--", ...PATHS]);
});

test("変更が無ければ、ブランチもPRも作らない", () => {
  const { calls, run } = recorder();
  assert.equal(openAdoptionPr({ run }), null);
  assert.equal(calls.length, 1);
});

test("変更があれば、専用のブランチへpushして、PRを作る。本文に、走査の実行のURLを付ける", () => {
  const { calls, run } = recorder({ status: " M docs/intro/shared-adoption-status/README.md" });
  assert.equal(openAdoptionPr({ run, runUrl: "https://example.com/run/1" }), "https://github.com/o/r/pull/9");
  assert.ok(calls.some((c) => c[0] === "git" && c[1] === "checkout" && c.includes(BRANCH)));
  assert.ok(calls.some((c) => c[0] === "git" && c.includes("push") && c.includes(`HEAD:refs/heads/${BRANCH}`)));
  const create = calls.find((c) => c[0] === "gh" && c[2] === "create");
  assert.ok(create, "PRを作っていない");
  assert.equal(create[create.indexOf("--title") + 1], "docs(shared): 共通部品の採用状況を更新する");
  assert.match(create[create.indexOf("--body") + 1], /走査の実行: https:\/\/example\.com\/run\/1/);
});

test("開いているPRがあれば、新しいPRを作らず、そのURLを返す", () => {
  const { calls, run } = recorder({ status: " M docs/intro/shared-adoption-status/README.md", openPrs: [{ url: "https://github.com/o/r/pull/5" }] });
  assert.equal(openAdoptionPr({ run }), "https://github.com/o/r/pull/5");
  assert.ok(!calls.some((c) => c[0] === "gh" && c.includes("create")));
});
