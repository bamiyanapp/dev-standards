"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseFrontmatter, extractSkillsSectionNames } = require("./validate.js");

test("parseFrontmatter: nameとdescriptionを取り出す", () => {
  const fields = parseFrontmatter("---\nname: foo\ndescription: 説明: コロン付き\n---\n# 本文\n", "SKILL.md");
  assert.equal(fields.name, "foo");
  assert.equal(fields.description, "説明: コロン付き");
});

test("parseFrontmatter: frontmatterが無ければ空を返す", () => {
  assert.deepEqual(parseFrontmatter("# 本文だけ\n", "SKILL.md"), {});
});

test("parseFrontmatter: CRLFでも読める", () => {
  const fields = parseFrontmatter("---\r\nname: bar\r\n---\r\n", "SKILL.md");
  assert.equal(fields.name, "bar");
});

test("extractSkillsSectionNames: Skills節の太字項目だけを集める", () => {
  const content = [
    "# Skills (専門手順)",
    "",
    "- **foo**: 説明",
    "- **bar-baz**: 説明",
    "- 太字でない項目",
    "",
    "# 次の節",
    "- **qux**: 対象外",
  ].join("\n");
  assert.deepEqual(extractSkillsSectionNames(content), ["foo", "bar-baz"]);
});

test("extractSkillsSectionNames: Skills節が無ければnullを返す", () => {
  assert.equal(extractSkillsSectionNames("# 別の節\n- **foo**: 説明\n"), null);
});
