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

// #2634: submodule・uses:のタグ・self_refの3か所を、1つのPRにする
const selfRefManager = () => preset.customManagers.find((m) => m.depNameTemplate === "bamiyanapp/dev-standards");
const fromSlashed = (pattern, flags) => new RegExp(pattern.slice(1, -1), flags);
const detectSelfRefs = (content) =>
  selfRefManager().matchStrings.flatMap((s) => [...content.matchAll(new RegExp(s, "g"))].map((m) => m.groups.currentValue));

test("self_refは、引用符の有無にかかわらず検知する（#2634）", () => {
  for (const line of ["self_ref: v2.10.3", 'self_ref: "v2.10.3"', "self_ref: 'v2.10.3'"]) {
    assert.deepEqual(detectSelfRefs(`    with:\n      ${line}\n`), ["2.10.3"], line);
  }
});

test("self_refの版でない値は、更新の対象にしない（#2634）", () => {
  for (const line of ["self_ref: ${{ github.sha }}", "self_ref: main", 'self_ref: ""']) {
    assert.deepEqual(detectSelfRefs(`      ${line}\n`), [], line);
  }
});

test("self_refは、.ymlと.yamlの両方のworkflowから検知する（#2634）", () => {
  const patterns = selfRefManager().managerFilePatterns.map((p) => fromSlashed(p));
  const matches = (file) => patterns.some((p) => p.test(file));
  assert.ok(matches(".github/workflows/ci.yml"));
  assert.ok(matches(".github/workflows/ci.yaml"));
  assert.ok(!matches("docs/ci.yml"));
});

test("submodule・uses:のタグ・self_refは、同じグループになる（#2634）", () => {
  const places = [
    { manager: "git-submodules", depName: "dev-standards" },
    { manager: "github-actions", depName: "bamiyanapp/dev-standards" },
    { manager: "custom.regex", depName: selfRefManager().depNameTemplate },
  ];
  const allows = (list, value) => list === undefined || list.includes(value);
  for (const { manager, depName } of places) {
    const rules = preset.packageRules.filter(
      (r) =>
        r.groupName !== undefined &&
        allows(r.matchManagers, manager) &&
        allows(r.matchDepNames, depName) &&
        allows(r.matchPackageNames, depName),
    );
    assert.deepEqual(rules.map((r) => r.groupName), ["dev-standards"], manager);
    // 更新の種別で絞ると、digest（submodule）とminor（タグ）が別のPRに分かれる
    assert.equal(rules[0].matchUpdateTypes, undefined);
  }
});
