"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const preset = require("../default.json");

test("dev-standards更新に1日の猶予がある（#1755）", () => {
  const rule = preset.packageRules.find((r) => r.minimumReleaseAge === "1 day");
  assert.ok(rule);
  assert.deepEqual(rule.matchDepNames, ["dev-standards", "bamiyanapp/dev-standards"]);
});

test("第三者のアクションだけをSHA固定する（#1639）", () => {
  const rule = preset.packageRules.find((r) => r.pinDigests === true);
  assert.ok(rule);
  assert.deepEqual(rule.matchManagers, ["github-actions"]);
  assert.deepEqual(rule.matchPackageNames, ["!actions/**", "!bamiyanapp/**"]);
});

test("@semantic-release/*プラグインのメジャー更新も保留する（#1789）", () => {
  const rule = preset.packageRules.find((r) => r.matchPackageNames?.includes("@semantic-release/**"));
  assert.ok(rule);
  assert.deepEqual(rule.matchUpdateTypes, ["major"]);
  assert.equal(rule.enabled, false);
});
