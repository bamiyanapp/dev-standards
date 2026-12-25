"use strict";

// site/scripts/tech-detect.js（issue #2228）の、依存・インフラ定義・言語・置き場の読み取りと、
// 技術の語彙とのつき合わせを、ネットワークを使わずに固定する。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  parseNpmPackages,
  parsePythonPackages,
  parseCfnTypes,
  languageShares,
  selectFiles,
  detectTechs,
  MAX_FILES,
} = require("../site/scripts/tech-detect.js");

test("package.jsonは、4種類の依存の名前をすべて拾い、壊れた中身は空にする", () => {
  const text = JSON.stringify({ dependencies: { react: "1" }, devDependencies: { vite: "1" }, peerDependencies: { a: "1" }, optionalDependencies: { b: "1" } });
  assert.deepEqual(parseNpmPackages(text).sort(), ["a", "b", "react", "vite"]);
  assert.deepEqual(parseNpmPackages("{壊れた"), []);
  assert.deepEqual(parseNpmPackages("{}"), []);
});

test("Pythonの依存は、requirements系・pyproject.tomlから、表記ゆれを1本化して拾う", () => {
  const requirements = "# 注釈\nnumpy>=1.2\nStable_Baselines3[extra]==2.3 # 後ろの注釈\n-e .[dev]\n\ngymnasium";
  assert.deepEqual(parsePythonPackages(requirements).sort(), ["gymnasium", "numpy", "stable-baselines3"]);
  const toml = ['dependencies = [', '  "numpy",', '  "Gymnasium>=1.0",', ']', 'aws = ["boto3"]  # クラウド', 'name = "toio-racer"'].join("\n");
  const names = parsePythonPackages(toml);
  assert.ok(["numpy", "gymnasium", "boto3"].every((name) => names.includes(name)));
});

test("CloudFormationのリソース型は、YAMLにもJSONにも対応して拾う", () => {
  const yaml = "Resources:\n  A:\n    Type: AWS::S3::Bucket\n  B:\n    Type: 'AWS::Lambda::Function'\n  C:\n    Type: String";
  assert.deepEqual(parseCfnTypes(yaml).sort(), ["AWS::Lambda::Function", "AWS::S3::Bucket"]);
  assert.deepEqual(parseCfnTypes('{"Type": "AWS::DynamoDB::Table"}'), ["AWS::DynamoDB::Table"]);
  assert.deepEqual(parseCfnTypes("Type: Foo::Bar"), []);
});

test("言語の内訳は、割合にする。合計が0なら空にする", () => {
  assert.deepEqual(languageShares({ Python: 900, Shell: 100 }), [
    { name: "Python", share: 0.9 },
    { name: "Shell", share: 0.1 },
  ]);
  assert.deepEqual(languageShares({}), []);
  assert.deepEqual(languageShares(null), []);
});

test("読むファイルは、深さと件数の上限の中で、種類ごとに選ぶ（node_modulesは除く）", () => {
  const paths = [
    "package.json", "frontend/package.json", "a/b/package.json", "node_modules/x/package.json",
    "requirements.txt", "pyproject.toml", "docs/requirements.txt", "x/y/pyproject.toml",
    "infra/api.yml", "infra/sub/hosting.yaml", "template.yml", "deep/er/template.yml", ".github/workflows/ci.yml", "docs/a.yml", "infra/notes.md",
  ];
  const picked = selectFiles(paths);
  assert.deepEqual(picked.npm, ["frontend/package.json", "package.json"]);
  assert.deepEqual(picked.python, ["docs/requirements.txt", "pyproject.toml", "requirements.txt"]);
  assert.deepEqual(picked.cfn, ["infra/api.yml", "infra/sub/hosting.yaml", "template.yml"]);
  const many = Array.from({ length: 30 }, (_, index) => `d${index}/package.json`);
  assert.equal(selectFiles(many).npm.length, MAX_FILES.npm);
});

test("技術は、依存・Pythonの依存・リソース型・言語・置き場のどれかが当てはまれば拾い、語彙の並びで返す", () => {
  const vocabulary = [
    { id: "react", detect: { npm: ["react"] } },
    { id: "py-lib", detect: { python: ["Stable_Baselines3"] } },
    { id: "bucket", detect: { cfn: ["AWS::S3::Bucket"] } },
    { id: "any-cfn", detect: { cfn: ["*"] } },
    { id: "ts", detect: { languages: ["TypeScript"] } },
    { id: "node", detect: { paths: ["package.json"] } },
    { id: "actions", detect: { paths: [".github/workflows/"] } },
    { id: "manual-only" },
  ];
  const evidence = {
    npm: ["react"],
    python: ["stable-baselines3"],
    cfn: ["AWS::S3::Bucket"],
    languages: [{ name: "TypeScript", share: 0.5 }],
    paths: ["frontend/package.json", ".github/workflows/ci.yml"],
  };
  assert.deepEqual(detectTechs(vocabulary, evidence), ["react", "py-lib", "bucket", "any-cfn", "ts", "node", "actions"]);
  assert.deepEqual(detectTechs(vocabulary, {}), []);
});

test("わずかな言語（全体の10%未満）・無関係なパスは、技術として拾わない", () => {
  const vocabulary = [
    { id: "ts", detect: { languages: ["TypeScript"] } },
    { id: "node", detect: { paths: ["package.json"] } },
    { id: "actions", detect: { paths: [".github/workflows/"] } },
  ];
  const evidence = {
    languages: [{ name: "TypeScript", share: 0.05 }],
    paths: ["my-package.json", "docs/.github/workflows/x.yml", "x/package.jsonl"],
  };
  assert.deepEqual(detectTechs(vocabulary, evidence), []);
});
