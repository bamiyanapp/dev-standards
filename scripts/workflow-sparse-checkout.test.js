"use strict";

// workflowの`sparse-checkout`の一覧に、取得するスクリプトが読み込むファイルの漏れが無いことを確かめる（dev-standards#2562）。
// 一覧にあるスクリプトが`require("./x.js")`で読むファイルも、同じ一覧に無いと、実行時に MODULE_NOT_FOUND で失敗する。
// 参照側では、sparse-checkoutで必要なファイルだけを取得するため、漏れは、参照側のworkflowの失敗として現れる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const workflowsDir = path.join(root, ".github", "workflows");
const RELATIVE_REQUIRE = /require\("(\.{1,2}\/[^"]+)"\)/g;

// 一覧（改行区切り）の各パスについて、相対のrequireを、リポジトリ直下からのパスで返す
function requiredFiles(file) {
  const abs = path.join(root, file);
  if (!file.endsWith(".js") || !fs.existsSync(abs)) return [];
  const source = fs.readFileSync(abs, "utf8");
  return [...source.matchAll(RELATIVE_REQUIRE)].map((m) => {
    const resolved = path.join(path.dirname(file), m[1]);
    return (resolved.endsWith(".js") ? resolved : `${resolved}.js`).split(path.sep).join("/");
  });
}

// 全workflowの、sparse-checkoutの一覧を（workflow名・job名・一覧）で集める
function sparseLists() {
  const lists = [];
  for (const name of fs.readdirSync(workflowsDir).filter((f) => f.endsWith(".yml"))) {
    const doc = yaml.load(fs.readFileSync(path.join(workflowsDir, name), "utf8"));
    for (const [jobName, job] of Object.entries(doc.jobs ?? {})) {
      for (const step of job.steps ?? []) {
        const value = step.with?.["sparse-checkout"];
        if (typeof value === "string") {
          lists.push({ name, jobName, files: value.split("\n").map((s) => s.trim()).filter(Boolean) });
        }
      }
    }
  }
  return lists;
}

test("sparse-checkoutを使うworkflowが、検査の対象に含まれている", () => {
  assert.ok(sparseLists().length >= 3);
});

for (const { name, jobName, files } of sparseLists()) {
  test(`${name}（${jobName}）: 一覧のスクリプトが読み込むファイルが、同じ一覧にある`, () => {
    const listed = new Set(files);
    const missing = files.flatMap(requiredFiles).filter((f) => !listed.has(f));
    assert.deepEqual([...new Set(missing)], [], `${name}の${jobName}: sparse-checkoutの一覧に、次のファイルを足す`);
  });
}

test("requiredFiles: 相対のrequireを、リポジトリ直下からのパスで返す", () => {
  assert.deepEqual(requiredFiles("scripts/pr-watch-steps.js").sort(), [
    "scripts/claude-breaker.js",
    "scripts/pr-watch-judge.js",
    "scripts/pr-watch-log.js",
  ]);
  assert.deepEqual(requiredFiles("scripts/pr-watch-log.js"), []);
  assert.deepEqual(requiredFiles("scripts/no-such-file.js"), []);
});
