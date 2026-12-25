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

// ---- 本文の手がかり（text）: issue #2282 ----
const { selectTextFiles } = require("../site/scripts/tech-detect.js");
const realVocabulary = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "site", "apps.json"), "utf8")).techs;
const detectReal = (evidence) => detectTechs(realVocabulary, evidence);

test("本文を読むファイル: 配備のworkflowを先に、ファイル名に手がかりのあるソースを選ぶ", () => {
  const paths = [
    ".github/workflows/cd.yml", ".github/workflows/api-deploy.yml", ".github/workflows/ci.yml",
    "src/hooks/useSpeechRecognition.ts", "src/lib/bluetooth.ts", "src/Timeline.tsx", "src/App.tsx",
  ];
  assert.deepEqual(selectTextFiles(paths), [
    ".github/workflows/api-deploy.yml", ".github/workflows/cd.yml",
    "src/hooks/useSpeechRecognition.ts", "src/lib/bluetooth.ts",
  ]);
  assert.deepEqual(selectFiles(paths).text, selectTextFiles(paths));
});

test("本文を読まないもの: 開発用のAI・評価のworkflow、テスト・文書・変更履歴・README・生成物", () => {
  const paths = [
    ".github/workflows/agent.yml", ".github/workflows/eval-deploy.yml", ".github/workflows/gemini-eval.yml",
    "src/speech.test.ts", "src/speech.spec.js", "src/Speech.stories.tsx", "tests/voice.js", "e2e/voice.js", "docs/speech.js",
    "dist/speech.js", "node_modules/x/speech.js", "README.md", "CHANGELOG.md", "src/changelog.js", "src/readme.js",
  ];
  assert.deepEqual(selectTextFiles(paths), []);
});

test("本文を読むソースは、ファイル名の語で選ぶ。ディレクトリ名だけの設定ファイルや、timeline の line は選ばない", () => {
  const paths = [
    "app/line-link/src/App.tsx", "app/line-link/vite.config.ts", "app/voice-practice/src/main.tsx",
    "src/timeline.js", "src/deadline.js", "src/table.js", "src/enable.js",
    "src/liffGuard.ts", "src/LineNotify.tsx", "src/maps.js", "src/hooks.ts",
  ];
  assert.deepEqual(selectTextFiles(paths).sort(), ["src/LineNotify.tsx", "src/hooks.ts", "src/liffGuard.ts", "src/maps.js"]);
});

test("本文を読む件数は16件まで。1つの語（line）のファイルが多くても、ほかの語（voice）のファイルを選ぶ", () => {
  const lineFiles = Array.from({ length: 30 }, (_, index) => `infra/functions/line_${index}.js`);
  const picked = selectTextFiles([...lineFiles, "app/voice-practice/src/pages/VoicePractice.tsx", "src/geolocation.ts"]);
  assert.equal(picked.length, MAX_FILES.text);
  assert.equal(MAX_FILES.text, 16);
  assert.ok(picked.includes("app/voice-practice/src/pages/VoicePractice.tsx"));
  assert.ok(picked.includes("src/geolocation.ts"));
  const workflows = Array.from({ length: 12 }, (_, index) => `.github/workflows/d${index}-deploy.yml`);
  const withWorkflows = selectTextFiles([...workflows, ...lineFiles]);
  assert.equal(withWorkflows.length, MAX_FILES.text);
  assert.equal(withWorkflows.filter((filePath) => filePath.startsWith(".github/")).length, 6);
});

test("本文の語は、そのまま（部分一致）で拾う。語が無ければ拾わない", () => {
  const vocabulary = [{ id: "ble", name: "BLE", group: "g", detect: { text: ["navigator.bluetooth"] } }];
  assert.deepEqual(detectTechs(vocabulary, { text: ["if (!navigator.bluetooth) return;"] }), ["ble"]);
  assert.deepEqual(detectTechs(vocabulary, { text: ["navigator", "bluetooth"] }), []);
  assert.deepEqual(detectTechs(vocabulary, { text: [] }), []);
  assert.deepEqual(detectTechs(vocabulary, {}), []);
});

test("語彙（apps.json）: 本文の手がかりから、新しい技術を拾う", () => {
  const cases = [
    ["line", { text: ["secrets.LINE_CHANNEL_SECRET"] }],
    ["line", { npm: ["@line/bot-sdk"] }],
    ["gemini", { text: ["https://generativelanguage.googleapis.com/v1beta"] }],
    ["gemini", { npm: ["@google/generative-ai"] }],
    ["google-maps", { text: ["https://maps.googleapis.com/maps/api/js"] }],
    ["firebase", { npm: ["firebase-admin"] }],
    ["google-login", { text: ["<script src='https://accounts.google.com/gsi/client'>"] }],
    ["cognito", { cfn: ["AWS::Cognito::UserPool"] }],
    ["voice", { text: ["new window.webkitSpeechRecognition()"] }],
    ["voice", { text: ["window.speechSynthesis.speak(u)"] }],
    ["voice", { text: ["new PollyClient({})"] }],
    ["motion-sensor", { text: ["window.addEventListener('devicemotion'); DeviceMotionEvent.requestPermission"] }],
    ["ble", { text: ["navigator.bluetooth.requestDevice"] }],
    ["ble", { python: ["bleak"] }],
    ["camera", { text: ["{ video: { facingMode: 'environment' } }"] }],
    ["geolocation", { text: ["navigator.geolocation.watchPosition"] }],
    ["edge-ai", { npm: ["onnxruntime-web"] }],
    ["edge-ai", { python: ["onnxruntime"] }],
    ["nextjs", { npm: ["next"] }],
    ["pwa", { paths: ["frontend/public/sw.js"] }],
    ["pwa", { paths: ["frontend/public/manifest.json"] }],
    ["pwa", { npm: ["vite-plugin-pwa"] }],
  ];
  for (const [id, evidence] of cases) assert.ok(detectReal(evidence).includes(id), `${id} を拾う: ${JSON.stringify(evidence)}`);
});

test("語彙（apps.json）: 効果音（AudioContext）は音声にしない。開発用のAI・名前だけの語は、拾わない", () => {
  assert.deepEqual(detectReal({ text: ["const ctx = new AudioContext(); ctx.createOscillator()"] }), []);
  assert.ok(!detectReal({ text: ["getUserMedia({ audio: true })"] }).includes("camera"));
  assert.ok(!detectReal({ text: ["gemini-1.5"] }).includes("gemini"));
  assert.ok(!detectReal({ npm: ["react"] }).includes("nextjs"));
  assert.ok(!detectReal({ paths: ["manifest.json"] }).includes("pwa"));
  assert.ok(!detectReal({ paths: ["src/manifest.test.ts"] }).includes("pwa"));
});

test("語彙（apps.json）: 区分ごとに、連続して並ぶ（チップの区分が分断されない）", () => {
  const order = [];
  for (const tech of realVocabulary) if (order[order.length - 1] !== tech.group) order.push(tech.group);
  assert.equal(new Set(order).size, order.length, `区分が分断されている: ${order.join(" > ")}`);
  for (const group of ["Google", "認証", "デバイス・センサー"]) assert.ok(order.includes(group), group);
});
