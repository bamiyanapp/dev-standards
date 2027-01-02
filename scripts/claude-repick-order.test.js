"use strict";

// 拾う順（重要度が高い順。同じなら更新日時が新しい順。それも同じなら番号の小さい順）を固定する（#2539）。
// 規則は reusable-claude-repick.yml の jq にあるため、その式を取り出して、そのまま実行する
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const workflow = fs.readFileSync(path.join(__dirname, "../.github/workflows/reusable-claude-repick.yml"), "utf8");
const program = /jq -r --arg me "\$ME" '\n([\s\S]*?)'\)\n/.exec(workflow)?.[1];

const issue = (number, priority, updated, over = {}) => ({
  number,
  updated_at: updated,
  user: { login: "me" },
  labels: [{ name: "ready-for-auto" }, ...(priority ? [{ name: `priority: ${priority}` }] : [])],
  ...over,
});

function order(issues) {
  const out = execFileSync("jq", ["-r", "--arg", "me", "me", program], { input: JSON.stringify(issues), encoding: "utf8" });
  return out.split("\n").filter(Boolean).map(Number);
}

const OLD = "2026-01-01T00:00:00Z";
const NEW = "2026-02-01T00:00:00Z";

test("workflowから、並べ替えの式を取り出せる", () => {
  assert.ok(program?.includes("sort_by"));
});

test("重要度が高い順に拾う。重要度が無いものは、最後", () => {
  const issues = [issue(1, null, NEW), issue(2, "low", NEW), issue(3, "medium", NEW), issue(4, "high", OLD)];
  assert.deepStrictEqual(order(issues), [4, 3, 2, 1]);
});

test("重要度が同じなら、更新日時が新しい順。日時も同じなら、番号の小さい順", () => {
  const issues = [issue(5, "medium", OLD), issue(9, "medium", NEW), issue(7, "medium", NEW)];
  assert.deepStrictEqual(order(issues), [7, 9, 5]);
});

test("要判断・作業中・他人の投稿・PRは、拾わない", () => {
  const blocked = (number, name) => issue(number, "high", NEW, { labels: [{ name }] });
  const issues = [
    blocked(1, "needs-human"),
    blocked(2, "auto-running"),
    issue(3, "high", NEW, { user: { login: "other" } }),
    issue(4, "high", NEW, { pull_request: {} }),
    issue(5, "low", OLD),
  ];
  assert.deepStrictEqual(order(issues), [5]);
});
