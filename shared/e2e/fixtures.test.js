import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// fixtureは@playwright/testに依存するため、この環境では読み込めない。
// 形（testとexpectの公開、auto fixture）だけを、ソースで確かめる（#2268）。
const dir = path.dirname(fileURLToPath(import.meta.url));

for (const name of ["coverageFixture.js", "cspFixture.js", "pageErrorFixture.js"]) {
  test(`${name}: testとexpectを公開し、auto fixtureを持つ`, () => {
    const source = fs.readFileSync(path.join(dir, name), "utf8");
    assert.match(source, /export const test = \w+\.extend/);
    assert.match(source, /export \{ expect \}/);
    assert.match(source, /auto: true/);
  });
}
