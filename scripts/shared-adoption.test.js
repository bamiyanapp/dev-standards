"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { analyzeRepo, renderMarkdown, summarize } = require("./shared-adoption.js");
const config = require("./shared-adoption.config.json");

test("設定には10部品以上ある", () => {
  assert.ok(config.components.length >= 10);
});

test("analyzeRepo: 採用・個別実装・テスト除外を判定する", () => {
  const files = [
    { path: "src/App.jsx", content: "import { NotificationProvider } from './shared/NotificationProvider.jsx';" },
    { path: "src/api.js", content: "export const load = () => fetch('/items');" },
    { path: "src/App.test.jsx", content: "window.confirm('x')" },
  ];
  const result = analyzeRepo(files, config);
  assert.equal(result.notification.adopted, true);
  assert.equal(result["api-client"].adopted, false);
  assert.equal(result["api-client"].legacy, true);
  assert.equal(result["confirm-dialog"].legacy, false);
});

test("summarize: 採用数・未採用・理由なしを出す", () => {
  const repos = [
    { name: "karuta", files: [{ path: "a.js", content: "createApiClient({})" }] },
    { name: "kingyo", files: [{ path: "a.js", content: "fetch('/x')" }] },
    { name: "suku2park", files: [{ path: "a.js", content: "" }] },
  ];
  const summary = summarize(repos, config, [
    { repo: "suku2park", component: "api-client", reason: "WordPress配布のため対象外" },
  ]);
  const api = summary.find((row) => row.id === "api-client");
  assert.deepEqual(api.adopted, ["karuta"]);
  assert.equal(api.notAdopted.find((entry) => entry.repo === "kingyo").reason, null);
  assert.equal(api.notAdopted.find((entry) => entry.repo === "kingyo").legacy, true);
  assert.match(api.notAdopted.find((entry) => entry.repo === "suku2park").reason, /対象外/);
  const markdown = renderMarkdown(summary, repos.map((repo) => repo.name));
  assert.match(markdown, /理由なし/);
  assert.match(markdown, /自動生成/);
});
