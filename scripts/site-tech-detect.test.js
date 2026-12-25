"use strict";

// site/scripts/tech-detect.js（issue #2228）の、依存・インフラ定義・言語・置き場の読み取りと、
// 技術の語彙とのつき合わせを、ネットワークを使わずに固定する。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  parseNpmPackages,
  parsePythonPackages,
  parseCfnTypes,
  parseServerless,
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
  assert.deepEqual(picked.serverless, []);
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

test("serverless.ymlは、どの階層（深さ3まで）にあっても、専用の枠で選ぶ（node_modulesは除く）", () => {
  const paths = [
    "serverless.yml", "backend/serverless.yml", "infra/auth-stack/serverless.yaml", "a/b/c/serverless.yml",
    "node_modules/x/serverless.yml", "docs/serverless.yml.md", "infra/api.yml",
  ];
  const picked = selectFiles(paths);
  assert.deepEqual(picked.serverless, ["backend/serverless.yml", "infra/auth-stack/serverless.yaml", "serverless.yml"]);
  assert.deepEqual(picked.cfn, ["infra/api.yml"], "serverless.ymlは、cfnの枠に二重に入れない");
  const many = Array.from({ length: 30 }, (_, index) => `s${index}/serverless.yml`);
  assert.equal(selectFiles(many).serverless.length, MAX_FILES.serverless);
});

test("インフラ定義ではないJSON（package・tsconfigなど）は、cfnの枠を使わない。枠は12件", () => {
  const noise = Array.from({ length: 20 }, (_, index) => `infra/stack${index}/package-lock.json`);
  const paths = [
    ...noise, "infra/package.json", "infra/tsconfig.json", "infra/tsconfig.build.json",
    "infra/site-stack/template.yml", "infra/site-stack/api.json",
  ];
  const picked = selectFiles(paths);
  assert.deepEqual(picked.cfn, ["infra/site-stack/api.json", "infra/site-stack/template.yml"]);
  const many = Array.from({ length: 30 }, (_, index) => `infra/s${index}.yml`);
  assert.equal(selectFiles(many).cfn.length, MAX_FILES.cfn);
  assert.equal(MAX_FILES.cfn, 12);
});

test("探す場所は、infra・cloudformation・cfn・template・backend・deploy・aws・iac・stacksの下。backend以下などはyamlだけ", () => {
  const paths = [
    "backend/stack.yml", "deploy/api.yaml", "aws/sam.yml", "iac/net.yml", "stacks/db.yml",
    "backend/data.json", "deploy/config.json", "docs/stack.yml", "src/stack.yml",
  ];
  assert.deepEqual(selectFiles(paths).cfn, ["aws/sam.yml", "backend/stack.yml", "deploy/api.yaml", "iac/net.yml", "stacks/db.yml"]);
});

test("serverless.ymlの中身は、フレームワークの利用と、関数の定義を分けて読む", () => {
  const withFunctions = "service: api\nprovider:\n  name: aws\n  runtime: nodejs20.x\nfunctions:\n  hello:\n    handler: src/handler.hello\n";
  assert.deepEqual(parseServerless(withFunctions).sort(), ["framework", "functions"]);
  const infraOnly = "service: site\nprovider:\n  name: aws\nresources:\n  Resources:\n    Bucket:\n      Type: AWS::S3::Bucket\n";
  assert.deepEqual(parseServerless(infraOnly), ["framework"], "関数を定義しない（S3だけ）は、Lambdaとしない");
  const fileRef = "service: api\nprovider:\n  name: aws\nfunctions: ${file(./functions.yml)}\n";
  assert.deepEqual(parseServerless(fileRef).sort(), ["framework", "functions"], "別ファイルから読む関数も、関数の定義とする");
  const commented = "service: s\nprovider:\n  name: aws\n# functions:\n#   hello:\n#     handler: a.b\n";
  assert.deepEqual(parseServerless(commented), ["framework"], "コメントは、関数の定義としない");
  const emptyFunctions = "service: s\nprovider:\n  name: aws\nfunctions:\nresources:\n  Resources: {}\n";
  assert.deepEqual(parseServerless(emptyFunctions), ["framework"], "空のfunctionsは、関数の定義としない");
  assert.deepEqual(parseServerless("hello: world\n"), []);
  assert.deepEqual(parseServerless(""), []);
});

test("Lambdaは、serverless.ymlの関数・CloudFormationの型・Lambda向けの依存のどれかで拾い、Serverless Frameworkは設定ファイルの置き場で拾う", () => {
  const vocabulary = [
    { id: "lambda", detect: { cfn: ["AWS::Lambda::Function"], serverless: ["functions"], npm: ["serverless-http"], python: ["mangum"] } },
    { id: "sls", detect: { paths: ["serverless.yml", "serverless.yaml"], npm: ["serverless"] } },
    { id: "any-sls", detect: { serverless: ["*"] } },
  ];
  assert.deepEqual(detectTechs(vocabulary, { serverless: ["framework", "functions"], paths: ["backend/serverless.yml"] }), ["lambda", "sls", "any-sls"]);
  assert.deepEqual(detectTechs(vocabulary, { serverless: ["framework"], paths: ["infra/serverless.yml"] }), ["sls", "any-sls"], "関数が無ければ、Lambdaは付かない");
  assert.deepEqual(detectTechs(vocabulary, { npm: ["serverless-http"] }), ["lambda"]);
  assert.deepEqual(detectTechs(vocabulary, { python: ["Mangum"] }), ["lambda"]);
  assert.deepEqual(detectTechs(vocabulary, { npm: ["serverless"] }), ["sls"]);
  assert.deepEqual(detectTechs(vocabulary, { paths: ["docs/serverless.yml.md", "my-serverless.yml"] }), []);
});
