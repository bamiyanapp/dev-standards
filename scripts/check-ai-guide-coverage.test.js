"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluate, PHASE_DOCS } = require("./check-ai-guide-coverage.js");

function curriculumWith(overrides = {}) {
  return Object.entries(PHASE_DOCS)
    .map(([phase, doc]) => {
      const body =
        overrides[phase] ??
        `dev-standards/docs/${doc}とdev-standards/CLAUDE.mdを読む。\n読んだ文書名を報告する。`;
      return `### フェーズ${phase}のプロンプト\n\n\`\`\`\n${body}\n\`\`\`\n`;
    })
    .join("\n");
}

const base = {
  curriculum: curriculumWith(),
  claudeMd: "[文書](docs/example.md)",
  readme: "docs/example.md",
  docNames: ["example.md"],
  exists: () => true,
};

test("すべて揃っていれば、問題なし", () => {
  assert.deepEqual(evaluate(base), []);
});

test("自フェーズ文書を名指ししないプロンプトを検知する", () => {
  const problems = evaluate({
    ...base,
    curriculum: curriculumWith({ 4: "CLAUDE.mdを読む。読んだ文書名を報告する。" }),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /フェーズ4/);
});

test("読んだ文書名の報告指示が無いプロンプトを検知する", () => {
  const problems = evaluate({
    ...base,
    curriculum: curriculumWith({
      6: "ai-driven-app-phase6-auto-pickup.mdとCLAUDE.mdを読む。",
    }),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /読んだ文書名/);
});

test("CLAUDE.mdのリンク切れを検知する", () => {
  const problems = evaluate({ ...base, exists: () => false });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /実在しません/);
});

test("索引にもCLAUDE.mdにも無い文書を検知する", () => {
  const problems = evaluate({ ...base, docNames: ["example.md", "orphan.md"] });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /orphan\.md/);
});
