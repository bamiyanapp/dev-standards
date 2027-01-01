// 自動着手まわりのラベルが、入口の文書（labels.md）に、すべて載っていることを確かめる（#2569）。
// 新しいラベルを labels.json へ足して、文書を直し忘れると、失敗する。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const definition = require("../.github/labels.json");
const doc = fs.readFileSync(path.join(repoRoot, "docs/ai-ops/auto-pickup/labels.md"), "utf-8");

// 自動着手と関係の無いラベル。重要度・リスク・種別は、別の文書が扱う
const NOT_AUTO_PICKUP = [/^priority: /, /^risk: /, /^(bug|enhancement|documentation)$/];

test("自動着手まわりのラベルは、すべて、labels.md に載っている", () => {
  const names = definition.labels.map((label) => label.name);
  const targets = names.filter((name) => !NOT_AUTO_PICKUP.some((pattern) => pattern.test(name)));
  assert.ok(targets.length >= 11, `対象のラベルが少なすぎる: ${targets.join(", ")}`);
  const missing = targets.filter((name) => !doc.includes(`\`${name}\``));
  assert.deepEqual(missing, [], `labels.md に載っていないラベル: ${missing.join(", ")}`);
});

test("着手フラグは2種類あることを、冒頭で説明している", () => {
  const head = doc.split("\n## ")[0] + doc.split("\n## ")[1];
  assert.ok(head.includes("`ready-for-auto`") && head.includes("`local-llm-ok`"));
});
