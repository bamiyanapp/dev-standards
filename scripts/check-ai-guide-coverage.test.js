"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluate, PHASE_DOCS } = require("./check-ai-guide-coverage.js");

const DIALOGUE =
  "不足している情報は推測で埋めず、私に質問してほしい。\n" +
  "進める中で疑問があれば、その都度私に確認してほしい。";

function curriculumWith(overrides = {}) {
  const phases = [[1, null], ...Object.entries(PHASE_DOCS)];
  return phases
    .map(([phase, doc]) => {
      const reading = doc
        ? `dev-standards/docs/${doc}とdev-standards/CLAUDE.mdを読む。\n読んだ文書名を報告する。\n`
        : "";
      const body = overrides[phase] ?? `${reading}${DIALOGUE}`;
      return `### フェーズ${phase}のプロンプト\n\n\`\`\`\n${body}\n\`\`\`\n`;
    })
    .join("\n");
}

const base = {
  curriculum: curriculumWith(),
  claudeMd: "[文書](docs/example.md)",
  indexes: { "": "example.md" },
  docPaths: ["example.md"],
  exists: () => true,
};

test("すべて揃っていれば、問題なし", () => {
  assert.deepEqual(evaluate(base), []);
});

test("自フェーズ文書を名指ししないプロンプトを検知する", () => {
  const problems = evaluate({
    ...base,
    curriculum: curriculumWith({
      4: `CLAUDE.mdを読む。読んだ文書名を報告する。\n${DIALOGUE}`,
    }),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /フェーズ4/);
});

test("読んだ文書名の報告指示が無いプロンプトを検知する", () => {
  const problems = evaluate({
    ...base,
    curriculum: curriculumWith({
      6: `ai/ai-driven-app-phase6-auto-pickup.mdとCLAUDE.mdを読む。\n${DIALOGUE}`,
    }),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /読んだ文書名/);
});

test("利用者が埋める虫食いが残るプロンプトを検知する", () => {
  const problems = evaluate({
    ...base,
    curriculum: curriculumWith({ 1: `〈興味・困りごと〉\n${DIALOGUE}` }),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /フェーズ1.*虫食い/);
});

test("対話で確認する指示が無いプロンプトを検知する", () => {
  const problems = evaluate({
    ...base,
    curriculum: curriculumWith({ 1: "候補を提案してほしい。" }),
  });
  assert.equal(problems.length, 2);
  assert.match(problems[0], /フェーズ1.*対話で確認/);
});

test("CLAUDE.mdのリンク切れを検知する", () => {
  const problems = evaluate({ ...base, exists: () => false });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /実在しません/);
});

test("索引にもCLAUDE.mdにも無い文書を検知する", () => {
  const problems = evaluate({ ...base, docPaths: ["example.md", "orphan.md"] });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /orphan\.md/);
});

test("CLAUDE.mdの階層化したリンク先の切れを検知する", () => {
  const problems = evaluate({
    ...base,
    claudeMd: "[文書](docs/ai-ops/automerge/auto-merge-decision/README.md)",
    exists: () => false,
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /auto-merge-decision\/README\.md/);
});
