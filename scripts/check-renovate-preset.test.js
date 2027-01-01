"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseConfig, extendsPreset, evaluate } = require("./check-renovate-preset.js");

test("extendsPreset: github>・local>のどちらも、#タグ・:プリセット名つきも、継承と認める", () => {
  for (const value of ["github>bamiyanapp/dev-standards", "local>bamiyanapp/dev-standards", "github>bamiyanapp/dev-standards#v2.0.0", "github>bamiyanapp/dev-standards:default"]) {
    assert.equal(extendsPreset({ extends: ["config:recommended", value] }), true, value);
  }
});

test("extendsPreset: 継承していない・名前が似た別リポジトリ・extendsが無い場合は、false", () => {
  assert.equal(extendsPreset({ extends: ["config:recommended"] }), false);
  assert.equal(extendsPreset({ extends: ["github>bamiyanapp/dev-standards-fork"] }), false);
  assert.equal(extendsPreset({ extends: ["github>other/dev-standards"] }), false);
  assert.equal(extendsPreset({}), false);
  assert.equal(extendsPreset({ extends: "github>bamiyanapp/dev-standards" }), false);
});

test("evaluate: 継承していれば警告なし。していなければ、導入のしかたとopt-outを示す", () => {
  assert.equal(evaluate({ extends: ["github>bamiyanapp/dev-standards"] }, null), null);
  const message = evaluate({ extends: ["config:recommended"] }, null);
  assert.match(message, /github>bamiyanapp\/dev-standards/);
  assert.match(message, /renovate-preset-opt-out\.json/);
});

test("evaluate: 理由つきのopt-outは警告なし。理由が空なら、理由を求める", () => {
  assert.equal(evaluate({ extends: [] }, { reason: "独自の設定で足りる" }), null);
  assert.match(evaluate({ extends: [] }, { reason: "  " }), /理由/);
  assert.match(evaluate({ extends: [] }, {}), /理由/);
});

test("parseConfig: JSON5のコメント・末尾カンマを許す（URLの//は壊さない）", () => {
  const text = `{
    // コメント
    "extends": ["github>bamiyanapp/dev-standards",], /* 末尾カンマ */
    "x": "https://example.com/a",
  }`;
  const config = parseConfig(text);
  assert.equal(extendsPreset(config), true);
  assert.equal(config.x, "https://example.com/a");
});

test("evaluate: /で囲まない正規表現らしいmanagerFilePatternsを警告する（#1675）", () => {
  const config = {
    extends: ["github>bamiyanapp/dev-standards"],
    customManagers: [{ managerFilePatterns: ["^\\.github/workflows/.*\\.yml$"] }],
  };
  const message = evaluate(config, null);
  assert.match(message, /managerFilePatterns/);
  assert.match(message, /\/\.\.\.\//);
});

test("evaluate: /で囲んだ正規表現と、globのmanagerFilePatternsは警告しない（#1675）", () => {
  const config = {
    extends: ["github>bamiyanapp/dev-standards"],
    customManagers: [
      { managerFilePatterns: ["/^\\.github/workflows/.*\\.yml$/"] },
      { managerFilePatterns: [".github/workflows/*.yml", "**/*.yaml"] },
    ],
  };
  assert.equal(evaluate(config, null), null);
});

test("parseConfig: 正規表現の//を含む通常のJSONを壊さない（#1675）", () => {
  const text = JSON.stringify({
    extends: ["github>bamiyanapp/dev-standards"],
    packageRules: [{ matchPackageNames: ["/^actions\\//"] }],
    customManagers: [{ managerFilePatterns: ["/^\\.github/workflows/.*\\.yml$/"] }],
  });
  const config = parseConfig(text);
  assert.equal(extendsPreset(config), true);
  assert.equal(evaluate(config, null), null);
});

test("default.json: submodule・uses:・self_refを束ね、semantic-release v26を保留する（#1674）", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const preset = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "default.json"), "utf8"));
  const group = preset.packageRules.find((rule) => rule.groupName === "dev-standards");
  assert.ok(group, "dev-standardsのグループ化ルールがある");
  assert.deepEqual(group.matchManagers, ["git-submodules", "github-actions", "custom.regex"]);
  assert.deepEqual(group.matchDepNames, ["dev-standards", "bamiyanapp/dev-standards"]);
  assert.equal(group.matchDatasources, undefined);
  const hold = preset.packageRules.find((rule) => rule.matchPackageNames?.includes("semantic-release"));
  assert.equal(hold?.allowedVersions, "<26");
  const manager = preset.customManagers?.find((entry) => entry.depNameTemplate === "bamiyanapp/dev-standards");
  assert.ok(manager, "self_refのcustomManagerがある");
  assert.deepEqual(manager.managerFilePatterns, ["/^\\.github/workflows/.*\\.ya?ml$/"]);
});

test("default.json: エコシステム共通の上限固定・保留を持つ（#1832）", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const preset = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "default.json"), "utf8"));
  const ruleFor = (name) => preset.packageRules.find((rule) => rule.matchPackageNames?.includes(name));
  // TypeScript 7系はtypescript-eslint・Next.jsが未対応のため保留する
  assert.equal(ruleFor("typescript")?.allowedVersions, "<7.0.0");
  // serverless/osls v4はサインイン必須化・frameworkVersion: 3との非互換のため保留する
  assert.equal(ruleFor("serverless")?.allowedVersions, "<4.0.0");
  assert.equal(ruleFor("osls")?.allowedVersions, "<4.0.0");
  // sass v2はred()等の削除でBootstrapのSCSSがコンパイルできないため保留する（karuta#2655）
  assert.equal(ruleFor("sass")?.allowedVersions, "<2.0.0");
  // Node.jsメジャーは、検知できる参照だけが進んでずれるため自動更新しない
  const node = preset.packageRules.find((rule) => rule.matchDepNames?.includes("node"));
  assert.deepEqual(node?.matchUpdateTypes, ["major"]);
  assert.equal(node?.enabled, false);
  // 第三者GitHub ActionsだけをSHA固定する（#1639）
  const pin = preset.packageRules.find((rule) => rule.pinDigests === true);
  assert.deepEqual(pin?.matchPackageNames, ["!actions/**", "!bamiyanapp/**"]);
});
