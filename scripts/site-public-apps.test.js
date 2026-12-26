"use strict";

// ハブの公開JSONとURLの約束（issue #2234）を固定する。

const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { groupApps, buildPublicApps, parseHash } = require("../site/scripts/generate.js");

const categories = [
  { id: "play", name: "遊び・ゲーム" },
  { id: "life", name: "暮らし & 実用" },
];
const techs = [{ id: "react", name: "React", group: "frontend" }];
const groups = groupApps({
  categories,
  apps: [{
    id: "example", category: "life", name: "例", description: "説明",
    url: "https://example.com/", loginRequired: true,
  }],
});

test("buildPublicApps: 公開項目だけを載せ、コミット数を載せない", () => {
  const publicApps = buildPublicApps(groups, techs);
  assert.deepEqual(Object.keys(publicApps.apps[0]).sort(), [
    "category", "description", "id", "loginRequired", "name", "tech", "url",
  ]);
  assert.equal(JSON.stringify(publicApps).includes("commits"), false);
  assert.deepEqual(publicApps.categories, [{ id: "life", name: "暮らし & 実用" }]);
});

test("用途のidと旧形ハッシュの読み取りは、公開の約束として固定する", () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, "../site/apps.json"), "utf8"));
  assert.deepEqual(data.categories.map((category) => category.id), ["play", "life", "study", "tech"]);
  const categoryIds = data.categories.map((category) => category.id);
  const techIds = data.techs.map((tech) => tech.id);
  assert.equal(parseHash("#play", categoryIds, techIds, () => "").category, "play");
  assert.equal(parseHash("#play-2", categoryIds, techIds, () => "").category, "play");
});
