"use strict";

// dev-standards#2729: shared/hooks/ のフックは、1ファイルずつsymlinkで取り込まれる。
// 隣のファイルを相対importすると、取り込み側では、その隣のファイルが無く、lintとビルドが失敗する
// （#2722で、storageWriteWarning.jsを足して、karuta#2793が失敗した）。
// 各フックは、1ファイルで完結させる。テスト・テスト用の補助は、対象外にする。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const hooksDir = path.join(__dirname, "..", "shared", "hooks");
const isImplementation = (name) => /\.jsx?$/.test(name) && !/\.test\.jsx?$/.test(name) && name !== "jsdomSetup.js";

test("shared/hooks/ のフックは、隣のファイル・親のファイルを、相対importしない", () => {
  const offenders = [];
  for (const name of fs.readdirSync(hooksDir).filter(isImplementation)) {
    const source = fs.readFileSync(path.join(hooksDir, name), "utf8");
    // コメントの中の例は、除く
    const code = source.split("\n").filter((line) => !/^\s*\/\//.test(line)).join("\n");
    for (const match of code.matchAll(/(?:from\s+|import\s*\(\s*|require\(\s*)["'](\.{1,2}\/[^"']*)["']/g)) {
      offenders.push(`${name}: ${match[1]}`);
    }
  }
  assert.deepEqual(offenders, [], "shared/hooks/のフックは、1ファイルで完結させる（symlink取り込みのため、#2729）");
});
