"use strict";

// dev-standards#2651: self_refの手渡しを廃止し、参照中の版をjob.workflow_shaから
// 自動で特定する。互換のため入力は残し、明示した場合はその値を優先して、
// 非推奨の警告を出す。pickup・repick・pr-watchは#2645で同じ方式へ移すため、
// ここでは対象にしない。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const workflowsDir = path.join(__dirname, "..", ".github", "workflows");
const load = (name) => yaml.load(fs.readFileSync(path.join(workflowsDir, name), "utf8"));
const EFFECTIVE_REF = "${{ inputs.self_ref != '' && inputs.self_ref || job.workflow_sha }}";

const TARGETS = [
  "reusable-secret-full-scan.yml",
  "reusable-dependency-full-scan.yml",
  "reusable-dependency-deprecation-scan.yml",
  "reusable-lambda-runtime-eol-scan.yml",
  "reusable-runtime-version-scan.yml",
  "reusable-actions-log-scan.yml",
  "reusable-merge-on-approval.yml",
  "reusable-canary-status.yml",
  "reusable-ci.yml",
];

for (const name of TARGETS) {
  test(`${name}: self_refは任意で既定が空。書かなくても参照中の版を特定できる`, () => {
    const input = load(name).on.workflow_call.inputs.self_ref;
    assert.equal(input.type, "string");
    assert.equal(input.default, "");
    assert.equal(input.required, undefined);
    assert.match(input.description, /非推奨/);
    assert.match(input.description, /job\.workflow_sha/);
  });

  test(`${name}: dev-standardsの取得は、明示したself_refを優先し、無ければjob.workflow_shaを使う`, () => {
    const text = fs.readFileSync(path.join(workflowsDir, name), "utf8");
    assert.ok(text.includes(EFFECTIVE_REF), "自動特定の式が無い");
    // 素のinputs.self_refをrefや環境変数へ渡す経路が残っていないこと
    assert.doesNotMatch(text, /ref: \$\{\{ inputs\.self_ref \}\}/);
    assert.doesNotMatch(text, /INPUTS_SELF_REF: \$\{\{ inputs\.self_ref \}\}/);
    // 空指定で機能を止める条件が残っていないこと（非推奨警告のifだけが例外）
    for (const line of text.split("\n")) {
      if (/inputs\.self_ref == ''/.test(line)) assert.fail(`空指定で止める条件が残っている: ${line.trim()}`);
      if (/if:.*inputs\.self_ref != ''/.test(line)) {
        assert.ok(
          ["if: inputs.self_ref != ''", "if: inputs.self_ref != '' || job.workflow_sha != ''"].includes(line.trim()),
          `警告以外の条件にself_refが残っている: ${line.trim()}`,
        );
      }
    }
  });

  test(`${name}: self_refを明示した呼び出し側へ、非推奨の警告を出す`, () => {
    const steps = Object.values(load(name).jobs).flatMap((job) => job.steps ?? []);
    const warning = steps.find((step) => step.name === "self_refの指定が非推奨であることを警告する");
    assert.ok(warning, "非推奨警告のステップが無い");
    assert.equal(warning.if, "inputs.self_ref != ''");
    assert.match(warning.run, /::warning/);
    assert.match(warning.run, /job\.workflow_sha/);
  });
}

test("自リポジトリの呼び出し側は、self_refを手渡ししない（#2645対象のpickup系を除く）", () => {
  for (const name of ["ci.yml", "periodic-scans.yml", "actions-log-scan.yml", "merge-on-approval.yml"]) {
    const text = fs.readFileSync(path.join(workflowsDir, name), "utf8");
    assert.ok(!text.split("\n").some((line) => line.trimStart().startsWith("self_ref:")), `${name}にself_refの手渡しが残っている`);
  }
});
