"use strict";

// reusable-ci.ymlの`standards-check` jobの、キー接頭辞の検査（dev-standards#1958）の動く条件を確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const ci = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-ci.yml"), "utf8"));
const step = ci.jobs["standards-check"].steps.find((s) => s.run?.includes("check-key-retention.js"));

test("一覧（docs/retention.json）を置いた参照側だけで動く", () => {
  assert.equal(step.if, "steps.drift.outputs.changed == 'false' && hashFiles('docs/retention.json') != ''");
});

test("違反は失敗にし、実在するスクリプトを実行する", () => {
  assert.equal(step["continue-on-error"], undefined);
  const script = step.run.replace("node dev-standards/", "");
  assert.ok(fs.existsSync(path.join(root, script)), script);
});
