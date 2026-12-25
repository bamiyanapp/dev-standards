"use strict";

// CIの npx の固定の版と、lockfileの版が、食い違わないことを確かめる（dev-standards#2254）。

const test = require("node:test");
const assert = require("node:assert/strict");
const { extractPins, checkPins, readPins, main } = require("./check-tool-versions");
const path = require("node:path");
const fs = require("node:fs");

const lock = { packages: { "node_modules/textlint": { version: "16.2.1" }, "node_modules/jscpd": { version: "5.1.0" }, "node_modules/@scope/tool": { version: "3.4.5" } } };
const packageJson = { devDependencies: { textlint: "^16.0.0", jscpd: "^5.0.0", "@scope/tool": "^3.0.0" } };
const pin = (name, version) => ({ name, version, file: "w.yml", line: 1 });
const check = (...pins) => checkPins(pins, { packageJson, lock });

test("extractPins: -p・--package・npx直接・scoped・1行に複数を、取り出す", () => {
  const text = [
    "        npx --yes -p textlint@16.2.1 -p textlint-rule-preset-ja-technical-writing@12.1.0 \\",
    "          npx --yes jscpd@5 . \\",
    "          npx -y @cyclonedx/cyclonedx-npm@6 --package-lock-only",
    "          npx --package=typescript@5.4 tsc",
    "          npx prettier --check .",
  ].join("\n");
  assert.deepEqual(extractPins(text).map(({ name, version }) => `${name}@${version}`), [
    "textlint@16.2.1", "textlint-rule-preset-ja-technical-writing@12.1.0", "jscpd@5", "@cyclonedx/cyclonedx-npm@6", "typescript@5.4",
  ]);
});

test("extractPins: コメントの行と、npxを使わない行は、読まない。行番号と、ファイル名を持つ", () => {
  const text = ["# npx --yes -p textlint@1.0.0 foo", "run: echo textlint@2.0.0", "run: npx --yes jscpd@5 ."].join("\n");
  assert.deepEqual(extractPins(text, "a.yml"), [{ name: "jscpd", version: "5", file: "a.yml", line: 3 }]);
});

test("完全に固定している道具は、lockfileの版と一致していれば、通る", () => {
  assert.deepEqual(check(pin("textlint", "16.2.1")), { errors: [], skipped: [] });
});

test("完全に固定している道具が、lockfileの版と違えば、直し方つきで、失敗する", () => {
  const { errors } = check(pin("textlint", "15.8.0"));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /w\.yml:1: textlint@15\.8\.0 は、lockfileの版（16\.2\.1）と、一致しません。CIの固定を 16\.2\.1 に直してください/);
  assert.equal(check(pin("textlint", "16.2.2")).errors.length, 1);
});

test("メジャーだけを固定している道具は、メジャーが同じなら通り、違えば失敗する", () => {
  assert.deepEqual(check(pin("jscpd", "5"), pin("jscpd", "5.1"), pin("@scope/tool", "3")).errors, []);
  const { errors } = check(pin("jscpd", "4"), pin("@scope/tool", "2.9"));
  assert.equal(errors.length, 2);
  assert.match(errors[0], /jscpd@4 は、lockfileの版（5\.1\.0）と、メジャーが違います/);
});

test("package.jsonに無い道具は、比べず、対象外として数える", () => {
  const { errors, skipped } = check(pin("typescript", "5"), pin("dependency-cruiser", "16"));
  assert.deepEqual(errors, []);
  assert.equal(skipped.length, 2);
});

test("package.jsonにあるのに、lockfileに無い道具は、失敗する", () => {
  const { errors } = checkPins([pin("textlint", "16.2.1")], { packageJson, lock: { packages: {} } });
  assert.match(errors[0], /textlint が、package-lock\.json にありません/);
});

test("このリポジトリのworkflowの固定は、lockfileと一致している（textlintは、必ず検査の対象になる）", () => {
  const root = path.join(__dirname, "..");
  const pins = readPins(root);
  const names = pins.map((item) => item.name);
  assert.ok(names.includes("textlint") && names.includes("textlint-rule-preset-ja-technical-writing"), "textlintの固定が、読み取れていない");
  const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
  const { errors } = checkPins(pins, { packageJson: read("package.json"), lock: read("package-lock.json") });
  assert.deepEqual(errors, []);
});

test("main: 一致していれば0、食い違えば1を返す", () => {
  const log = console.log;
  const error = console.error;
  console.log = () => {};
  console.error = () => {};
  try {
    assert.equal(main(path.join(__dirname, "..")), 0);
  } finally {
    console.log = log;
    console.error = error;
  }
});
