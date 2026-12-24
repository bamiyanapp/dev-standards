"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { findPrefixes, validateConfig, compare } = require("./check-key-retention.js");

const SCRIPT = path.join(__dirname, "check-key-retention.js");
const PERSONAL = { personal: true, ttlSeconds: 2592000 };
const SHARED = { personal: false, noTtlReason: "運用中ずっと使うため" };

// files: { 相対パス: 内容 }。一時ディレクトリに置いて、参照側のルートとして実行する
function run(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "key-retention-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(files)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof body === "string" ? body : JSON.stringify(body));
  }
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT], { cwd: root, encoding: "utf8" });
  return { status, out: stdout + stderr };
}

test("引用符の直後にある接頭辞を、行番号つきで拾う", () => {
  const source = [
    'const PK = "XXX#" + id;',
    "const SK = `YYY_LOG#${id}#ZZZ#${at}`;",
    "if (key.startsWith('A-1#')) {}",
  ].join("\n");
  assert.deepEqual(findPrefixes(source), [
    { prefix: "XXX#", line: 1 },
    { prefix: "YYY_LOG#", line: 2 },
    { prefix: "A-1#", line: 3 },
  ]);
});

test("小文字・色コード・コメントだけの行は拾わない", () => {
  const source = [
    'const url = "page#top"; const color = "#FFF";',
    '// "XXX#" の説明',
    "/**",
    ' * "YYY#" の説明',
    " */",
    '/* "ZZZ#" */',
  ].join("\n");
  assert.deepEqual(findPrefixes(source), []);
});

test("行頭のブロックコメントの後ろにコードがある行は、読む", () => {
  assert.deepEqual(findPrefixes('/* 注 */ put({ PK: "XXX#1" });'), [{ prefix: "XXX#", line: 1 }]);
});

test("正しい一覧は、問題なしになる", () => {
  assert.deepEqual(validateConfig({ sourceDirs: ["api"], prefixes: { "XXX#": PERSONAL, "YYY#": SHARED }, ignore: { "C#": "言語名" } }), []);
});

test("一覧の不備を、項目ごとに報告する", () => {
  const bad = {
    "personalが無い": { ttlSeconds: 60 },
    "期限も理由も無い": { personal: true },
    "期限と理由の両方": { personal: true, ttlSeconds: 60, noTtlReason: "理由" },
    "期限が0": { personal: true, ttlSeconds: 0 },
    "期限が文字列": { personal: true, ttlSeconds: "60" },
    "理由が空白": { personal: false, noTtlReason: " " },
    "項目がnull": null,
  };
  for (const [name, entry] of Object.entries(bad)) {
    assert.equal(validateConfig({ prefixes: { "XXX#": entry } }).length, 1, name);
  }
  assert.equal(validateConfig({ prefixes: { XXX: SHARED } }).length, 1, "#が無い接頭辞");
  assert.equal(validateConfig({ prefixes: {}, ignore: { "C#": "" } }).length, 1, "理由の無い除外");
  assert.equal(validateConfig({ prefixes: {}, sourceDirs: [] }).length, 1, "空のsourceDirs");
  for (const config of [null, [], {}, { prefixes: [] }]) assert.equal(validateConfig(config).length, 1);
});

test("一覧に無い接頭辞と、コードに無い接頭辞を分けて返す", () => {
  const found = [
    { prefix: "XXX#", file: "a.js", line: 1 },
    { prefix: "NEW#", file: "a.js", line: 2 },
    { prefix: "NEW#", file: "b.js", line: 9 },
    { prefix: "C#", file: "b.js", line: 10 },
  ];
  assert.deepEqual(compare({ prefixes: { "XXX#": PERSONAL, "OLD#": SHARED }, ignore: { "C#": "言語名" } }, found), {
    unlisted: [{ prefix: "NEW#", file: "a.js", line: 2 }],
    unused: ["OLD#"],
  });
});

test("一覧が無い参照側は、対象外として成功する", (t) => {
  const { status, out } = run(t, { "backend/src/a.js": 'const PK = "XXX#";' });
  assert.equal(status, 0);
  assert.match(out, /対象外/);
});

test("すべて一覧にあれば成功し、使われていない接頭辞は警告にとどめる", (t) => {
  const { status, out } = run(t, {
    "docs/retention.json": { prefixes: { "XXX#": PERSONAL, "OLD#": SHARED } },
    "backend/src/a.js": 'const PK = "XXX#";',
    "backend/src/a.test.js": 'const PK = "TEST#";',
  });
  assert.equal(status, 0, out);
  assert.match(out, /::warning file=docs\/retention\.json::OLD#/);
});

test("一覧に無い接頭辞があれば、場所を示して失敗する", (t) => {
  const { status, out } = run(t, {
    "docs/retention.json": { sourceDirs: ["api"], prefixes: { "XXX#": PERSONAL } },
    "api/a.ts": 'const PK = "XXX#";\nconst SK = "NEW#";',
  });
  assert.equal(status, 1);
  assert.match(out, /::error file=api\/a\.ts,line=2::NEW#/);
});

test("壊れたJSON・不備のある一覧・ソースの無いディレクトリは、見逃さず失敗する", (t) => {
  const source = { "backend/src/a.js": 'const PK = "XXX#";' };
  assert.equal(run(t, { ...source, "docs/retention.json": "{" }).status, 1);
  assert.equal(run(t, { ...source, "docs/retention.json": { prefixes: { "XXX#": {} } } }).status, 1);
  const missing = run(t, { ...source, "docs/retention.json": { sourceDirs: ["backend/src", "typo"], prefixes: { "XXX#": PERSONAL } } });
  assert.equal(missing.status, 1);
  assert.match(missing.out, /typo/);
});
