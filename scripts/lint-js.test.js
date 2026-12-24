"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { ESLint } = require("eslint");
const { evaluateRules } = require("./check-eslint-rules.js");
const { findUnlinted, TARGET_DIRS } = require("./lint-js.js");

const root = path.join(__dirname, "..");
const eslint = new ESLint({ cwd: root });

test("検査されなかったJSだけを返す。JS以外は、対象にしない", () => {
  assert.deepEqual(findUnlinted(["scripts/a.js", "shared/b.jsx", "shared/c.css", ""], ["scripts/a.js"]), ["shared/b.jsx"]);
});

test("対象の3つのディレクトリで、必須ルールがerrorで有効である", async () => {
  assert.deepEqual(TARGET_DIRS, ["scripts", "textlint-rules", "shared"]);
  for (const file of ["scripts/validate.js", "textlint-rules/require-doc-link.js", "shared/ui/AppShell.jsx", "shared/e2e/screenshot.cjs"]) {
    const config = await eslint.calculateConfigForFile(path.join(root, file));
    assert.deepEqual(evaluateRules(config), [], file);
  }
});

test("参照側を失敗させた正規表現（#2105）を、共有コードの違反として見つける", async () => {
  const code = '"use strict";\n\nmodule.exports = (text) => text.replace(/^`+|`+$/g, "");\n';
  const [result] = await eslint.lintText(code, { filePath: path.join(root, "textlint-rules/sample.js") });
  assert.deepEqual(result.messages.map((m) => m.ruleId), ["sonarjs/super-linear-regex"]);
});
