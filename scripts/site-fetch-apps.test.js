"use strict";

// site/scripts/fetch-apps.js（issue #2045）の引用の優先順位・非公開リポジトリの扱い・
// アイコンの選び方を、ネットワークを使わずに固定する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  extractFirstParagraph,
  findIconCandidates,
  detectImageExtension,
  fetchAll,
  save,
} = require("../site/scripts/fetch-apps.js");

const PNG = Buffer.from("89504e470d0a1a0a00", "hex");
const REPO_API = "https://api.github.com/repos/o/r";
const PAGE = "https://app.example/x/";
const app = { id: "a", url: PAGE, repoUrl: "https://github.com/o/r" };

const withHeaders = (body, headers) => ({ __withHeaders: true, body, headers });

// routesに無いURLは404を返す。呼ばれたURLとヘッダーをcallsへ残す
function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, { headers }) => {
    calls.push({ url, headers });
    const body = routes[url];
    if (body?.__withHeaders) return new Response(JSON.stringify(body.body), { headers: body.headers });
    if (typeof body === "number") return new Response("", { status: body });
    if (body === undefined) return new Response("not found", { status: 404 });
    return new Response(Buffer.isBuffer(body) || typeof body === "string" ? body : JSON.stringify(body));
  };
  return { fetchImpl, calls };
}

async function fetchOne(routes, options = {}) {
  const { fetchImpl, calls } = fakeFetch({ [PAGE]: "<html></html>", ...routes });
  const result = await fetchAll([app], options.previous || {}, { fetchImpl, token: options.token, techs: options.techs });
  return { ...result, record: result.records.a, calls };
}

test("概要は GitHubの説明 → README → 手書き の順に選び、引用元を残す", async () => {
  const about = await fetchOne({ [REPO_API]: { private: false, description: "説明" }, [`${REPO_API}/readme`]: "本文" });
  assert.deepEqual([about.record.description, about.record.descriptionSource], ["説明", "github"]);

  const readme = await fetchOne({ [REPO_API]: { private: false, description: null }, [`${REPO_API}/readme`]: "# 題\n\n本文" });
  assert.deepEqual([readme.record.description, readme.record.descriptionSource], ["本文", "readme"]);

  const manual = await fetchOne({ [REPO_API]: { private: false, description: "" } });
  assert.deepEqual([manual.record.description, manual.record.descriptionSource], [null, "manual"]);
});

test("apps.jsonに手書きの説明がある場合は、GitHubの説明もREADMEも、引用しに行かない", async () => {
  const { fetchImpl, calls } = fakeFetch({
    [PAGE]: "<html></html>",
    [REPO_API]: { private: false, description: "Aboutの説明" },
  });
  const manualApp = { ...app, description: "手書きの説明" };
  const result = await fetchAll([manualApp], {}, { fetchImpl });
  assert.deepEqual(
    [result.records.a.description, result.records.a.descriptionSource],
    [null, "manual"],
  );
  assert.ok(!calls.some(({ url }) => url.endsWith("/readme")));
});

test("noIconのアプリは、リンク先のアイコンを取得しない（概要の取得は、通常どおり）", async () => {
  const icon = `${PAGE}favicon.png`;
  const { fetchImpl, calls } = fakeFetch({ [PAGE]: '<link rel="icon" href="favicon.png">', [icon]: PNG });
  const withIcon = await fetchAll([app], {}, { fetchImpl });
  assert.equal(withIcon.records.a.icon, "a.png");
  const before = calls.length;
  const skipped = await fetchAll([{ ...app, noIcon: true }], {}, { fetchImpl });
  assert.equal(skipped.records.a.icon, null);
  assert.equal(skipped.files.size, 0);
  // 取得しなかった実行は、ページにも、アイコンにも、1回も行っていない
  assert.ok(!calls.slice(before).some(({ url }) => url.startsWith(PAGE)));
});

test("fixedIconのアプリは、取得せず、置いた画像のファイル名を記録する。ファイルが無ければ失敗にする", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fixed-icon-"));
  fs.writeFileSync(path.join(dir, "a-fixed.png"), PNG);
  const { fetchImpl, calls } = fakeFetch({ [PAGE]: '<link rel="icon" href="favicon.png">', [`${PAGE}favicon.png`]: PNG });
  const fixedApp = { ...app, noIcon: true, fixedIcon: "a-fixed.png" };
  const result = await fetchAll([fixedApp], {}, { fetchImpl, iconsDir: dir });
  assert.deepEqual([result.records.a.icon, result.records.a.iconSource, result.files.size], ["a-fixed.png", "fixed", 0]);
  assert.deepEqual(result.errors, []);
  assert.ok(!calls.some(({ url }) => url.startsWith(PAGE)));
  const missing = await fetchAll([{ ...fixedApp, fixedIcon: "none.png" }], {}, { fetchImpl, iconsDir: dir });
  assert.match(missing.errors.join("\n"), /fixedIconのファイルがありません: icons\/none\.png/);
  const unsafe = await fetchAll([{ ...fixedApp, fixedIcon: "../x.png" }], {}, { fetchImpl, iconsDir: dir });
  assert.match(unsafe.errors.join("\n"), /icons\/ 直下の画像のファイル名/);
});

test("save: fixedIconの画像は、使われているので、取得したアイコンの整理で消えない", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fixed-save-"));
  fs.mkdirSync(path.join(root, "icons"));
  fs.writeFileSync(path.join(root, "icons/keep.png"), PNG);
  fs.writeFileSync(path.join(root, "icons/stale.png"), PNG);
  save(root, { records: { a: { icon: "keep.png", iconSource: "fixed" } }, files: new Map() });
  assert.deepEqual(fs.readdirSync(path.join(root, "icons")), ["keep.png"]);
});

const COMMITS_API = `${REPO_API}/commits?per_page=1`;
const TREE_API = `${REPO_API}/git/trees/main?recursive=1`;
const LANGUAGES_API = `${REPO_API}/languages`;
const vocabulary = [
  { id: "react", name: "React", group: "画面", detect: { npm: ["react"] } },
  { id: "python", name: "Python", group: "裏側", detect: { languages: ["Python"] } },
  { id: "actions", name: "GitHub Actions", group: "基盤", detect: { paths: [".github/workflows/"] } },
];
const publicRepo = { private: false, default_branch: "main", description: "説明" };
const LAST_PAGE_LINK =
  '<https://api.github.com/repositories/1/commits?per_page=1&page=2>; rel="next", <https://api.github.com/repositories/1/commits?per_page=1&page=345>; rel="last"';

test("コミット数は、Linkヘッダーの最終ページの番号。無ければ返った件数。見つからなければnull", async () => {
  const counted = await fetchOne({ [REPO_API]: publicRepo, [COMMITS_API]: withHeaders([{}], { link: LAST_PAGE_LINK }) });
  assert.equal(counted.record.commits, 345);
  assert.equal((await fetchOne({ [REPO_API]: publicRepo, [COMMITS_API]: [{ sha: "x" }] })).record.commits, 1);
  assert.equal((await fetchOne({ [REPO_API]: publicRepo, [COMMITS_API]: [] })).record.commits, 0);
  assert.equal((await fetchOne({ [REPO_API]: publicRepo })).record.commits, null);
});

test("公開リポジトリの技術は、依存・言語・置き場から、語彙に当てはまるものだけを拾う", async () => {
  const { record, calls } = await fetchOne(
    {
      [REPO_API]: publicRepo,
      [TREE_API]: { tree: [{ path: "package.json", type: "blob" }, { path: ".github/workflows/ci.yml", type: "blob" }, { path: "src", type: "tree" }] },
      [`${REPO_API}/contents/package.json`]: '{"dependencies":{"react":"19","left-pad":"1"}}',
      [LANGUAGES_API]: { Python: 900, Shell: 100 },
    },
    { techs: vocabulary }
  );
  assert.deepEqual(record.techs, ["react", "python", "actions"]);
  assert.ok(calls.some(({ url }) => url === `${REPO_API}/contents/package.json`));
});

test("本文の手がかり: 配備のworkflowとソースを読み、READMEとテストは読まない。件数は16件まで（#2282）", async () => {
  const textVocabulary = [
    { id: "line", name: "LINE", group: "基盤", detect: { text: ["LINE_CHANNEL"] } },
    { id: "voice", name: "音声", group: "基盤", detect: { text: ["SpeechRecognition"] } },
    { id: "gemini", name: "Gemini", group: "基盤", detect: { text: ["GEMINI_API_KEY"] } },
  ];
  const tree = (paths) => ({ tree: paths.map((path) => ({ path, type: "blob" })) });
  const contents = (path) => `${REPO_API}/contents/${path}`;
  const found = await fetchOne(
    {
      [REPO_API]: publicRepo,
      [TREE_API]: tree([
        ".github/workflows/cd.yml", ".github/workflows/agent.yml", "src/hooks/useSpeechRecognition.ts",
        "src/hooks/useSpeechRecognition.test.ts", "README.md", "docs/line.js",
      ]),
      [contents(".github/workflows/cd.yml")]: "env:\n  LINE_CHANNEL_SECRET: x",
      [contents(".github/workflows/agent.yml")]: "env:\n  GEMINI_API_KEY: x",
      [contents("src/hooks/useSpeechRecognition.ts")]: "new window.SpeechRecognition()",
      [contents("src/hooks/useSpeechRecognition.test.ts")]: "GEMINI_API_KEY",
      [LANGUAGES_API]: {},
    },
    { techs: textVocabulary }
  );
  assert.deepEqual(found.record.techs, ["line", "voice"], "開発用のAI・テストの語は、証拠にしない");
  const read = found.calls.map(({ url }) => url);
  assert.ok(!read.includes(contents(".github/workflows/agent.yml")));
  assert.ok(!read.includes(contents("src/hooks/useSpeechRecognition.test.ts")));
  assert.ok(!read.includes(contents("README.md")));

  const many = Array.from({ length: 40 }, (_, index) => `src/speech_${index}.ts`);
  const capped = await fetchOne({ [REPO_API]: publicRepo, [TREE_API]: tree(many), [LANGUAGES_API]: {} }, { techs: textVocabulary });
  assert.equal(capped.calls.filter(({ url }) => url.includes("/contents/")).length, 16, "本文を読むのは、16件まで");
});

test("backend/のserverless.ymlは、関数の定義でLambda、中のリソース型でDynamoDBを拾う。関数の無いものは、Lambdaにしない（#2241）", async () => {
  const lambdaVocabulary = [
    { id: "lambda", name: "AWS Lambda", group: "基盤", detect: { cfn: ["AWS::Lambda::Function"], serverless: ["functions"] } },
    { id: "serverless", name: "Serverless Framework", group: "基盤", detect: { paths: ["serverless.yml"] } },
    { id: "dynamodb", name: "DynamoDB", group: "基盤", detect: { cfn: ["AWS::DynamoDB::Table"] } },
  ];
  const tree = (paths) => ({ tree: paths.map((path) => ({ path, type: "blob" })) });
  const withFunctions =
    "service: api\nprovider:\n  name: aws\nfunctions:\n  hello:\n    handler: src/handler.hello\nresources:\n  Resources:\n    Table:\n      Type: AWS::DynamoDB::Table\n";
  const found = await fetchOne(
    {
      [REPO_API]: publicRepo,
      [TREE_API]: tree(["backend/serverless.yml", "backend/src/handler.js"]),
      [`${REPO_API}/contents/backend/serverless.yml`]: withFunctions,
      [LANGUAGES_API]: {},
    },
    { techs: lambdaVocabulary }
  );
  assert.deepEqual(found.record.techs, ["lambda", "serverless", "dynamodb"]);

  const infraOnly = "service: site\nprovider:\n  name: aws\nresources:\n  Resources:\n    Bucket:\n      Type: AWS::S3::Bucket\n";
  const notLambda = await fetchOne(
    {
      [REPO_API]: publicRepo,
      [TREE_API]: tree(["infra/site-stack/serverless.yml"]),
      [`${REPO_API}/contents/infra/site-stack/serverless.yml`]: infraOnly,
      [LANGUAGES_API]: {},
    },
    { techs: lambdaVocabulary }
  );
  assert.deepEqual(notLambda.record.techs, ["serverless"]);
});

test("非公開リポジトリは、技術を拾わず（読みにも行かず）、コミット数だけを数える", async () => {
  const { record, calls } = await fetchOne(
    { [REPO_API]: { ...publicRepo, private: true }, [COMMITS_API]: withHeaders([{}], { link: LAST_PAGE_LINK }), [TREE_API]: { tree: [] } },
    { techs: vocabulary, token: "t" }
  );
  assert.equal(record.commits, 345);
  assert.equal(record.techs, null);
  assert.ok(!calls.some(({ url }) => url.includes("/git/trees/") || url.includes("/contents/") || url.endsWith("/languages")));
});

test("コミット数・技術の取得が失敗しても、概要は取り込み、その2つだけ前回の値を保つ", async () => {
  const previous = { a: { description: "前回", descriptionSource: "github", icon: null, iconSource: null, commits: 7, techs: ["react"] } };
  const { record, errors } = await fetchOne({ [REPO_API]: publicRepo, [COMMITS_API]: 500 }, { previous, techs: vocabulary });
  assert.equal(record.description, "説明");
  assert.deepEqual([record.commits, record.techs], [7, ["react"]]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /コミット数・技術/);
});

test("リポジトリの情報は、1回の実行で、1リポジトリにつき1回だけ読む", async () => {
  const { calls } = await fetchOne(
    { [REPO_API]: publicRepo, [TREE_API]: { tree: [] }, [COMMITS_API]: [{}] },
    { techs: vocabulary }
  );
  assert.equal(calls.filter(({ url }) => url === REPO_API).length, 1);
});

test("雛形のままのREADMEは引用しない", async () => {
  const { record } = await fetchOne({
    [REPO_API]: { private: false, description: null },
    [`${REPO_API}/readme`]: "# 題\n\nこのプロジェクトは、[Create React App](https://example.com) でブートストラップされました。",
  });
  assert.equal(record.descriptionSource, "manual");
});

test("非公開・見つからないリポジトリの説明は取り込まず、READMEも読みに行かない", async () => {
  const secret = { [`${REPO_API}/readme`]: "秘密の本文" };
  const hidden = await fetchOne({ ...secret, [REPO_API]: { private: true, description: "秘密" } }, { token: "t" });
  const missing = await fetchOne(secret);
  for (const { record, calls } of [hidden, missing]) {
    assert.deepEqual([record.description, record.descriptionSource], [null, "manual"]);
    assert.ok(!calls.some(({ url }) => url.endsWith("/readme")));
  }
});

test("トークンはGitHub APIにだけ送る", async () => {
  const { calls } = await fetchOne({ [REPO_API]: { private: false, description: "説明" } }, { token: "t" });
  for (const { url, headers } of calls) {
    assert.equal(Boolean(headers?.Authorization), url.startsWith("https://api.github.com/"), url);
  }
});

test("一時的な失敗では前回の結果を保ち、エラーとして報告する", async () => {
  const previous = { a: { description: "前回", descriptionSource: "github", icon: null, iconSource: null } };
  for (const status of [401, 403, 429, 500]) {
    const { record, errors } = await fetchOne({ [REPO_API]: status }, { previous });
    assert.equal(record, previous.a);
    assert.equal(errors.length, 1);
  }
});

test("アイコンは画像と判定できた最初の候補を使い、無ければnullにする", async () => {
  const repo = { [REPO_API]: { private: false, description: "説明" } };
  const html = '<link rel="icon" href="f.png"><link rel="apple-touch-icon" href="t.png">';
  const apple = await fetchOne({ ...repo, [PAGE]: html, [`${PAGE}t.png`]: PNG, [`${PAGE}f.png`]: PNG });
  assert.deepEqual([apple.record.icon, apple.record.iconSource], ["a.png", `${PAGE}t.png`]);
  // 存在しないパスにも200でHTMLを返すSPAと、大きすぎる画像は、次の候補へ回す
  // S3 + CloudFrontが無いファイルに返す403も、同じ扱いにする
  for (const rejected of [403, "<html></html>", Buffer.concat([PNG, Buffer.alloc(300 * 1024)])]) {
    const next = await fetchOne({ ...repo, [PAGE]: html, [`${PAGE}t.png`]: rejected, [`${PAGE}f.png`]: PNG });
    assert.equal(next.record.iconSource, `${PAGE}f.png`);
  }
  const none = await fetchOne(repo);
  assert.deepEqual([none.record.icon, none.record.iconSource, none.files.size], [null, null, 0]);
});

test("アイコンの候補は apple-touch-icon・大きいfavicon・慣例の置き場所 の順で、https以外は除く", () => {
  const html = `
    <!-- <link rel="icon" href="old.png"> -->
    <link rel=icon href=s.png sizes=16x16><link sizes='192x192' href='l.png?a=1&amp;b=2' rel='shortcut icon'>
    <link rel="icon" href="data:image/png;base64,AA=="><link rel="mask-icon" href="m.svg">
    <link rel="apple-touch-icon" href="/t.png">`;
  assert.deepEqual(findIconCandidates(html, PAGE), [
    "https://app.example/t.png",
    `${PAGE}l.png?a=1&b=2`,
    `${PAGE}s.png`,
    `${PAGE}apple-touch-icon.png`,
    `${PAGE}favicon.ico`,
    `${PAGE}favicon.png`,
  ]);
});

test("detectImageExtensionは中身で判定し、SVGとHTMLは受け付けない", () => {
  assert.equal(detectImageExtension(PNG), "png");
  assert.equal(detectImageExtension(Buffer.from("ffd8ffe0", "hex")), "jpg");
  assert.equal(detectImageExtension(Buffer.from("00000100", "hex")), "ico");
  assert.equal(detectImageExtension(Buffer.from("RIFF0000WEBP")), "webp");
  assert.equal(detectImageExtension(Buffer.from("<svg></svg>")), null);
});

test("extractFirstParagraphは見出し・バッジ・表・箇条書き・コードを飛ばし、装飾を外す", () => {
  const markdown = [
    "---\ntitle: x\n---",
    "<!-- メモ -->",
    "# 題",
    "[![CI](https://example.com/b.svg)](https://example.com)",
    "- 項目",
    "| a | b |\n|---|---|",
    "```sh\nnpm start\n```",
    "**強調**と[リンク](https://example.com)の\n続き。",
    "次の段落",
  ].join("\n\n");
  assert.equal(extractFirstParagraph(markdown), "強調とリンクの続き。");
  assert.equal(extractFirstParagraph("Title\n=====\nHello\nworld"), "Hello world");
  assert.equal(extractFirstParagraph("# 題だけ\n"), null);
});

test("saveは使わなくなったアイコンを消し、結果をJSONに書く", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-apps-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "icons"));
  fs.writeFileSync(path.join(root, "icons", "old.png"), PNG);
  const records = { a: { description: null, descriptionSource: "manual", icon: "a.png", iconSource: "u" } };
  save(root, { records, files: new Map([["a.png", PNG]]) });
  assert.deepEqual(fs.readdirSync(path.join(root, "icons")), ["a.png"]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, "fetched.json"), "utf-8")), { apps: records });
});
