"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const { FLAGS, countIssues, fetchIssues, run } = require("./flag-counts.js");

const issue = (labels = [], extra = {}) => ({ title: "題名", labels: labels.map((name) => ({ name })), ...extra });
const pr = (labels = []) => issue(labels, { pull_request: { url: "u" } });
const rowOf = (report, head) => report.split("\n").find((line) => line.startsWith(`| ${head}`));

test("表の行は、決めた順のラベルである", () => {
  assert.deepStrictEqual(
    FLAGS.map((flag) => flag.label),
    ["ready-for-auto", "auto-running", "local-llm-ok", "verify-only", "non-dev", "blocked", "needs-human", "provisional", "auto-breaker"],
  );
});

test("PRは、ラベルがあっても数えない", () => {
  const counts = countIssues([issue(["ready-for-auto"]), pr(["ready-for-auto"]), pr()]);
  assert.strictEqual(counts.byLabel["ready-for-auto"], 1);
  assert.strictEqual(counts.total, 1);
  assert.strictEqual(counts.unlabeled, 0);
});

test("ラベルの無いイシューは、フラグに数えず、ラベルなしに数える", () => {
  const counts = countIssues([issue(), issue(["bug", "priority: high"]), issue(["provisional"])]);
  assert.deepStrictEqual(Object.values(counts.byLabel).reduce((a, b) => a + b, 0), 1);
  assert.strictEqual(counts.unlabeled, 3);
  assert.strictEqual(counts.total, 3);
});

test("ラベルなしは、auto-breakerとDependency Dashboardを数えない", () => {
  const counts = countIssues([issue(["auto-breaker"]), issue([], { title: "Dependency Dashboard" }), issue()]);
  assert.strictEqual(counts.unlabeled, 1);
  assert.strictEqual(counts.total, 3);
});

test("区分のラベルを複数持つイシューは、1件として扱う", () => {
  const counts = countIssues([issue(["ready-for-auto", "local-llm-ok"]), issue()]);
  assert.strictEqual(counts.unlabeled, 1);
  assert.strictEqual(counts.total, 2);
  assert.strictEqual(counts.byLabel["local-llm-ok"], 1);
});

test("2つのリポジトリは、プロダクト・開発共通・合計の列になる", async () => {
  const data = {
    "o/product": [issue(["ready-for-auto"]), issue(["needs-human"]), issue()],
    "bamiyanapp/dev-standards": [issue(["ready-for-auto"]), issue(["auto-breaker"])],
  };
  const report = await run(["o/product", "bamiyanapp/dev-standards"], { fetchIssues: async (repo) => data[repo] });
  assert.match(report, /^\| フラグ \| プロダクト \| 開発共通 \| 合計 \|\n\|---\|---\|---\|---\|\n/);
  assert.strictEqual(rowOf(report, "`ready-for-auto`"), "| `ready-for-auto`（着手フラグ） | 1 | 1 | 2 |");
  assert.strictEqual(rowOf(report, "ラベルなし"), "| ラベルなし（除外を除く） | 1 | 0 | 1 |");
  assert.strictEqual(rowOf(report, "**フラグ合計**"), "| **フラグ合計** | **2** | **2** | **4** |");
  assert.strictEqual(rowOf(report, "オープン総数"), "| オープン総数 | 3 | 2 | 5 |");
  assert.ok(report.endsWith("\n\nゴール: 要判断 1件（目標0）／ラベルなし 1件（目標0）→ 未達"));
});

test("1つだけのときは、その列だけを出す", async () => {
  const fake = { fetchIssues: async () => [issue(["non-dev"])] };
  const product = await run(["o/product"], fake);
  assert.match(product, /^\| フラグ \| プロダクト \|\n\|---\|---\|\n/);
  assert.ok(product.endsWith("ゴール: 要判断 0件（目標0）／ラベルなし 0件（目標0）→ 達成"));
  const common = await run(["bamiyanapp/dev-standards"], fake);
  assert.match(common, /^\| フラグ \| 開発共通 \|\n/);
});

test("ゴールの判定は、作業しているリポジトリ（最初）だけで行う", async () => {
  const data = { "o/a": [], "o/b": [issue(["needs-human"]), issue()] };
  const report = await run(["o/a", "o/b"], { fetchIssues: async (repo) => data[repo] });
  assert.ok(report.endsWith("ゴール: 要判断 0件（目標0）／ラベルなし 0件（目標0）→ 達成"));
});

test("リポジトリの指定が、無い・多い・形が違うときは、失敗する", async () => {
  const fake = { fetchIssues: async () => [] };
  await assert.rejects(run([], fake), /使い方/);
  await assert.rejects(run(["o/a", "o/b", "o/c"], fake), /使い方/);
  await assert.rejects(run(["o/a?x=1"], fake), /使い方/);
});

test("ghの出力は、全ページの行を読む", async () => {
  const calls = [];
  const gh = (args) => {
    calls.push(args);
    return `${JSON.stringify(issue(["blocked"]))}\n${JSON.stringify(pr())}\n${JSON.stringify(issue())}\n`;
  };
  const items = await fetchIssues("o/a", { gh, env: {} });
  assert.strictEqual(items.length, 3);
  assert.ok(calls[0].includes("--paginate"));
  assert.ok(calls[0].includes("repos/o/a/issues?state=open&per_page=100"));
});

test("ghが使えないときは、GITHUB_TOKENで、ページをまたいで取る", async () => {
  const pages = {
    "https://api.github.com/repos/o/a/issues?state=open&per_page=100": {
      items: [issue(["ready-for-auto"]), pr()],
      link: '<https://api.github.com/next?page=2>; rel="next", <https://api.github.com/next?page=2>; rel="last"',
    },
    "https://api.github.com/next?page=2": { items: [issue(["ready-for-auto"])], link: null },
  };
  const fetchImpl = async (url, { headers }) => {
    assert.strictEqual(headers.authorization, "Bearer t");
    return { ok: true, json: async () => pages[url].items, headers: { get: () => pages[url].link } };
  };
  const gh = () => {
    throw new Error("spawn gh ENOENT");
  };
  const counts = countIssues(await fetchIssues("o/a", { gh, env: { GITHUB_TOKEN: "t" }, fetchImpl }));
  assert.strictEqual(counts.byLabel["ready-for-auto"], 2);
  assert.strictEqual(counts.total, 2);
});

test("取得に失敗したときは、件数を0とせず、失敗する", async () => {
  const gh = () => {
    throw new Error("gh失敗");
  };
  await assert.rejects(fetchIssues("o/a", { gh, env: {} }), /gh失敗/);
  const fetchImpl = async () => ({ ok: false, status: 404 });
  await assert.rejects(fetchIssues("o/a", { gh, env: { GITHUB_TOKEN: "t" }, fetchImpl }), /404/);
});
