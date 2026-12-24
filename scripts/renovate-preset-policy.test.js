"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const preset = require("../default.json");

test("dev-standards更新の猶予は0日である（#1755）", () => {
  const rule = preset.packageRules.find((r) => r.minimumReleaseAge === "0 days");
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

// #2082: 安全な更新だけを、CIの成功後に、Renovateが自動でマージする
const automergeRules = () => preset.packageRules.filter((r) => r.automerge === true);

test("自動マージの対象は、メジャー以外の更新に限る（#2082）", () => {
  assert.equal(preset.automerge, undefined);
  assert.equal(automergeRules().length, 1);
  assert.deepEqual([...automergeRules()[0].matchUpdateTypes].sort(), ["digest", "minor", "patch", "pin", "pinDigest"]);
});

test("自動マージは、GitHub側に任せず、RenovateがCIの成功を待つ（#2082）", () => {
  const [rule] = automergeRules();
  assert.equal(rule.automergeType, "pr");
  assert.equal(rule.platformAutomerge, false);
  assert.notEqual(rule.ignoreTests, true);
});

test("第三者の依存の更新は、公開から3日待つ（#2082）", () => {
  assert.equal(preset.minimumReleaseAge, "3 days");
});

test("dev-standardsのメジャー更新は、サブモジュールの更新と同じPRにする（#2082）", () => {
  // サブモジュールの更新は種別がdigestで、版の大小が分からない。分けると、メジャーの中身が自動で入る
  const rule = preset.packageRules.find((r) => r.separateMajorMinor === false && r.matchDepNames?.includes("dev-standards"));
  assert.ok(rule);
  assert.deepEqual(rule.matchDepNames, ["dev-standards", "bamiyanapp/dev-standards"]);
});
