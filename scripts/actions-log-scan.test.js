"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseRunCount, scanLog, scanRepository, render } = require("./actions-log-scan.js");

// 値は、組み立てて作る（secret-value-patterns.test.jsと同じ理由）
const TOKEN = "aB3".repeat(8);
const LINE_ID = "U" + "0a".repeat(16);

// パス（クエリを除く）ごとの応答を返す、模擬のAPI。数値はHTTPステータス、Errorは通信エラーを表す
function fakeFetch(routes, calls = []) {
  return async (url) => {
    const { pathname, searchParams } = new URL(url);
    calls.push(url);
    const route = routes[pathname.replace("/repos/o/r/actions", "")];
    const body = typeof route === "function" ? route(searchParams) : route;
    if (body instanceof Error) throw body;
    if (typeof body === "number" || body === undefined) return { ok: false, status: body ?? 404 };
    return { ok: true, status: 200, json: async () => body, text: async () => body };
  };
}

const ROUTES = {
  "/workflows": { workflows: [{ id: 1, name: "Deploy" }, { id: 2, name: "Never run" }] },
  "/workflows/1/runs": { workflow_runs: [{ id: 10 }] },
  "/workflows/2/runs": { workflow_runs: [] },
  "/runs/10/jobs": {
    jobs: [
      { id: 100, name: "deploy", conclusion: "success" },
      { id: 101, name: "skipped job", conclusion: "skipped" },
      { id: 102, name: "expired", conclusion: "success" },
    ],
  },
  "/jobs/100/logs": `ok\n{"userId":"${LINE_ID}"}\nok\n${LINE_ID} ${TOKEN}\n`,
  "/jobs/102/logs": 410,
};
const scan = (routes, calls) => scanRepository("o/r", { runCount: 1, fetchImpl: fakeFetch(routes, calls), token: "x" });

test("parseRunCount: 空は1、範囲外・数字以外はエラー", () => {
  assert.equal(parseRunCount(""), 1);
  assert.equal(parseRunCount(undefined), 1);
  assert.equal(parseRunCount("5"), 5);
  for (const bad of ["0", "6", "-1", "1.5", "abc"]) assert.throws(() => parseRunCount(bad), /整数/, bad);
});

test("scanLog: 値の形ごとに、件数と行番号を返す", () => {
  assert.deepEqual(scanLog(ROUTES["/jobs/100/logs"]), [
    { id: "line-id", count: 2, lines: [2, 4] },
    { id: "opaque-token", count: 1, lines: [4] },
  ]);
});

test("scanLog: 色付けの制御文字の直後の値も見つける", () => {
  assert.deepEqual(scanLog(`\u001b[32m${LINE_ID}\u001b[0m`), [{ id: "line-id", count: 1, lines: [1] }]);
});

test("scanRepository: 成功した実行だけを調べ、読めないログは、飛ばさずに記録する", async () => {
  const calls = [];
  const result = await scan(ROUTES, calls);
  assert.equal(result.workflows, 1);
  assert.equal(result.scannedJobs, 1);
  assert.deepEqual(result.findings.map((f) => [f.workflow, f.job, f.id]), [["Deploy", "deploy", "line-id"], ["Deploy", "deploy", "opaque-token"]]);
  assert.deepEqual(result.unreadable.map((u) => [u.job, u.reason]), [["expired", "HTTP 410"]]);
  assert.ok(calls.some((url) => url.includes("/workflows/1/runs?status=success&per_page=1")));
  assert.ok(!calls.some((url) => url.includes("/jobs/101/")), "スキップしたジョブのログは、取りに行かない");
});

test("scanRepository: 100件を超えるジョブを、次のページまで読む", async () => {
  const jobs = Array.from({ length: 101 }, (_, i) => ({ id: 100, name: `j${i}`, conclusion: "success" }));
  const result = await scan({
    ...ROUTES,
    "/runs/10/jobs": (params) => ({ jobs: params.get("page") === "1" ? jobs.slice(0, 100) : jobs.slice(100) }),
    "/jobs/100/logs": "ok",
  });
  assert.equal(result.scannedJobs, 101);
});

test("scanRepository: 一覧を読めないときは、一致なしにせず、エラーにする", async () => {
  await assert.rejects(scan({ "/workflows": 403 }), /HTTP 403/);
});

test("scanRepository: 通信エラーの文言（署名つきURL等）を、結果に残さない", async () => {
  const result = await scan({ ...ROUTES, "/jobs/100/logs": new Error("https://example.com/?sig=abc") });
  assert.equal(result.unreadable[0].reason, "通信エラー");
  assert.doesNotMatch(render(result), /sig=/);
});

test("render: 件数と位置だけを出し、一致した値を出さない", async () => {
  const result = await scan(ROUTES);
  const markdown = render(result);
  assert.match(markdown, /一致: 3件/);
  assert.match(markdown, /\| Deploy \| \[deploy\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/10\/job\/100\) \| LINEのユーザー・グループ・ルームID \| 2 \| 2, 4 \|/);
  assert.match(markdown, /HTTP 410/);
  assert.ok(!markdown.includes(LINE_ID) && !markdown.includes(TOKEN));
});

test("render: ジョブ名に入った値も伏せ、表を壊す文字を無害にする", () => {
  const finding = { workflow: "CI", job: `t (${TOKEN}) a|b`, url: "https://x", id: "line-id", count: 12, lines: Array.from({ length: 12 }, (_, i) => i + 1) };
  const markdown = render({ repo: "o/r", runCount: 1, workflows: 1, scannedJobs: 1, findings: [finding], unreadable: [] });
  assert.ok(!markdown.includes(TOKEN));
  assert.match(markdown, /a\\\|b/);
  assert.match(markdown, /9, 10 ほか2行/);
});

test("render: 「一致なし」と「1件も読めなかった」を区別する", () => {
  const base = { repo: "o/r", runCount: 1, workflows: 1, findings: [], unreadable: [] };
  assert.match(render({ ...base, scannedJobs: 1 }), /✅/);
  const none = render({ ...base, scannedJobs: 0 });
  assert.doesNotMatch(none, /✅/);
  assert.match(none, /確認できていない/);
});
