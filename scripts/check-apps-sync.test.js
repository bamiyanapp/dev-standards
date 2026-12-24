"use strict";

// site/apps.jsonから生成される内容と、実際にコミットされているREADME.mdの
// 「参照側アプリ一覧」セクションが一致しているかを検証する（issue #636）。
// site/apps.jsonを更新したのに`npm run generate:apps`を実行し忘れた場合、
// このテストが失敗して気づけるようにする。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  loadApps,
  loadGroups,
  renderReadmeAppsSection,
  README_START_MARKER,
  README_END_MARKER,
} = require("../site/scripts/generate.js");

const repoRoot = path.resolve(__dirname, "..");

function extractReadmeSection(readmeContent) {
  const startIndex = readmeContent.indexOf(README_START_MARKER);
  const endIndex = readmeContent.indexOf(README_END_MARKER);
  assert.notStrictEqual(startIndex, -1, `README.mdに${README_START_MARKER}が見つかりません`);
  assert.notStrictEqual(endIndex, -1, `README.mdに${README_END_MARKER}が見つかりません`);
  return readmeContent.slice(startIndex + README_START_MARKER.length, endIndex).trim();
}

test("README.mdの参照側アプリ一覧は site/apps.json から生成した内容と一致する", () => {
  const expected = renderReadmeAppsSection(loadGroups()).trim();

  const readmeContent = fs.readFileSync(path.join(repoRoot, "README.md"), "utf-8");
  const actual = extractReadmeSection(readmeContent);

  assert.strictEqual(
    actual,
    expected,
    "README.mdの参照側アプリ一覧がsite/apps.jsonの内容と一致しません。`npm run generate:apps`を実行してコミットしてください。"
  );
});

test("全アプリが用途のどれかに入り、取得の結果とアイコンのファイルが揃っている", () => {
  const apps = loadApps();
  assert.equal(loadGroups().flatMap((group) => group.apps).length, apps.length);

  const siteRoot = path.join(repoRoot, "site");
  const fetched = JSON.parse(fs.readFileSync(path.join(siteRoot, "fetched.json"), "utf-8")).apps;
  assert.deepEqual(
    Object.keys(fetched).sort(),
    apps.map((app) => app.id).sort(),
    "site/fetched.jsonがsite/apps.jsonと一致しません。`npm run fetch:apps`を実行してコミットしてください。"
  );
  for (const [id, record] of Object.entries(fetched)) {
    assert.ok(["github", "readme", "manual"].includes(record.descriptionSource), id);
    assert.equal(record.description === null, record.descriptionSource === "manual", id);
    if (record.icon) assert.ok(fs.existsSync(path.join(siteRoot, "icons", record.icon)), id);
  }
});
