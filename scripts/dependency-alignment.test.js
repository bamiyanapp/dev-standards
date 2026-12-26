"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { analyze, majorOf } = require("./dependency-alignment.js");

test("majorOf: 版の指定からメジャーを取り出す", () => {
  assert.equal(majorOf("^19.2.0"), 19);
  assert.equal(majorOf("~7.1.0"), 7);
  assert.equal(majorOf("latest"), null);
});

test("analyze: 分布と、1つ以上遅れた参照側を出す", () => {
  const rows = analyze([
    { name: "a", packages: [{ dependencies: { vite: "^8.0.0", react: "^19.0.0" } }] },
    { name: "b", packages: [{ devDependencies: { vite: "^6.0.0", react: "^19.0.0" } }] },
    { name: "c", packages: [{ dependencies: { vite: "^7.0.0" } }] },
  ]);
  const vite = rows.find((row) => row.name === "vite");
  assert.equal(vite.max, 8);
  assert.deepEqual(vite.lagging, ["b", "c"]);
  const react = rows.find((row) => row.name === "react");
  assert.deepEqual(react.lagging, []);
});
