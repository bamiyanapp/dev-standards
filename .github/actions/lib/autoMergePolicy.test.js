"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { MANUAL_REVIEW_MARKER, evaluateAutoMergePolicy, checkAutoMergePolicy, reportManualReview } = require("./autoMergePolicy.js");

const allowedAuthors = "bamiyanapp,renovate[bot],github-actions[bot]";
const evaluate = (over = {}) => evaluateAutoMergePolicy({ author: "bamiyanapp", files: ["README.md"], allowedAuthors, ...over });

test("通常の機能修正・テスト追加・docsは、自動マージの対象になる", () => {
  const result = evaluate({ files: ["frontend/src/App.jsx", "frontend/src/App.test.jsx", "docs/guide.md"] });
  assert.deepEqual(result, { manualReview: false, reasons: [] });
});

test("Renovateの通常の更新（package.jsonとlockfileだけ）は、自動マージの対象になる", () => {
  assert.equal(evaluate({ author: "renovate[bot]", files: ["package.json", "package-lock.json"] }).manualReview, false);
});

test("risk: highラベルだけでも、人の確認を残す。ほかのriskラベルでは止めない", () => {
  const result = evaluate({ labels: ["risk: high"], files: ["frontend/src/bootstrap.scss"] });
  assert.equal(result.manualReview, true);
  assert.match(result.reasons[0], /risk: high/);
  assert.equal(evaluate({ labels: ["risk: medium", "enhancement"] }).manualReview, false);
});

test("workflow・インフラ・CSP・DB移行・AI設定・依存更新の経路の変更は、人の確認を残す", () => {
  for (const file of [
    ".github/workflows/ci.yml",
    ".github/actions/merge-pr/action.yml",
    ".github/CODEOWNERS",
    "infra/main.tf",
    "backend/serverless-data.yml",
    "bot/template.yaml",
    "frontend/csp.js",
    "backend/migrations/001-add-table.js",
    ".claude/settings.json",
    ".mcp.json",
    "CLAUDE.md",
    "renovate.json",
    "default.json",
  ]) {
    assert.equal(evaluate({ files: ["README.md", file] }).manualReview, true, file);
  }
});

test("対象のパスに似ているだけのファイルでは、止めない", () => {
  for (const file of ["docs/infra/guide.md", "docs/CLAUDE.md", "src/cspell.json", "src/template.html", "dev-standards-notes.md", "docs/migration.md", "src/authorProfile.js", "shared/hooks/useSessionStorageState.js"]) {
    assert.equal(evaluate({ files: [file] }).manualReview, false, file);
  }
});

test("dev-standardsの更新PR（workflowとサブモジュール）は、人の確認を残す", () => {
  const result = evaluate({ author: "renovate[bot]", files: [".github/workflows/ci.yml", "dev-standards"] });
  assert.equal(result.reasons.length, 2);
});

test("許可リストに無い作成者は、人の確認を残す。大文字小文字は区別しない。空なら制限しない", () => {
  assert.equal(evaluate({ author: "someone-else" }).manualReview, true);
  assert.equal(evaluate({ author: undefined }).manualReview, true);
  assert.equal(evaluate({ author: "Bamiyanapp" }).manualReview, false);
  assert.equal(evaluate({ author: "someone-else", allowedAuthors: "" }).manualReview, false);
});

test("自動着手のPR（claude[bot]）は、許可リストにあれば自動マージの対象になり、無ければ人の確認を残す（#2180）", () => {
  const author = "claude[bot]";
  const withClaude = `${allowedAuthors},claude[bot]`;
  assert.deepEqual(evaluate({ author, allowedAuthors: withClaude }), { manualReview: false, reasons: [] });

  const { reasons } = evaluate({ author });
  assert.equal(reasons.length, 1);
  assert.match(reasons[0], /claude\[bot\].*許可リストにありません/);
});

test("claude[bot]が許可リストにあっても、risk: high・workflow・インフラ・認証・CODEOWNERSの変更は、人の確認を残す（#2180）", () => {
  const base = { author: "claude[bot]", allowedAuthors: `${allowedAuthors},claude[bot]` };
  for (const [over, reason] of [
    [{ labels: ["risk: high"] }, /risk: high/],
    [{ files: [".github/workflows/ci.yml"] }, /CI\/CD/],
    [{ files: ["infra/main.tf"] }, /インフラ/],
    [{ files: [".github/CODEOWNERS"] }, /CODEOWNERS/],
    [{ files: ["shared/lambda/googleSessionAuth.js"] }, /認証\/認可/],
    [{ files: ["shared/lambda/loginFlow.js"] }, /認証\/認可/],
    [{ files: ["shared/lambda/cognitoTokens.js"] }, /認証\/認可/],
  ]) {
    const { manualReview, reasons } = evaluate({ ...base, ...over });
    assert.equal(manualReview, true, JSON.stringify(over));
    // 止める理由は、作成者ではなく、変更の内容である
    assert.equal(reasons.length, 1, JSON.stringify(over));
    assert.match(reasons[0], reason);
  }
});

test("参照側が指定したパスも、人の確認を残す。カンマを含む正規表現を、途中で切らない", () => {
  const extraPatterns = "(^|/)auth[^/]*\\.js$\n\n  ^src/a{1,2}/  \n";
  assert.equal(evaluate({ files: ["backend/src/authService.js"], extraPatterns }).manualReview, true);
  assert.equal(evaluate({ files: ["src/aa/x.js"], extraPatterns }).manualReview, true);
  assert.equal(evaluate({ files: ["src/b/x.js"], extraPatterns }).manualReview, false);
});

test("参照側の指定が正規表現として読めなければ、例外にせず、人の確認を残す", () => {
  const result = evaluate({ extraPatterns: "(" });
  assert.equal(result.manualReview, true);
  assert.match(result.reasons[0], /正規表現として読めません/);
});

test("変更ファイルが多いときは、理由に出すファイル名を5件までにする", () => {
  const files = Array.from({ length: 7 }, (_, i) => `.github/workflows/w${i}.yml`);
  const { reasons } = evaluate({ files });
  assert.match(reasons[0], /w4\.yml` ほか2件$/);
  assert.doesNotMatch(reasons[0], /w5\.yml/);
});

const context = { repo: { owner: "o", repo: "r" } };

function fakeGithub({ files = [], comments = [], commentError = null } = {}) {
  const calls = [];
  const github = {
    paginate: async (fn) => (fn === github.rest.pulls.listFiles ? files : comments),
    rest: {
      pulls: { listFiles: () => {} },
      issues: {
        listComments: () => {},
        createComment: async (args) => { if (commentError) throw commentError; calls.push(["create", args.issue_number, args.body]); },
        updateComment: async (args) => { calls.push(["update", args.comment_id, args.body]); },
      },
    },
  };
  return { github, calls };
}
const pr = (over = {}) => ({ number: 5, user: { login: "bamiyanapp" }, labels: [], changed_files: 1, ...over });

test("checkAutoMergePolicy: PRのラベル・作成者・変更ファイルから判定する", async () => {
  const { github } = fakeGithub({ files: [{ filename: "docs/a.md" }] });
  assert.equal((await checkAutoMergePolicy({ github, context, pr: pr(), allowedAuthors })).manualReview, false);
  assert.equal((await checkAutoMergePolicy({ github, context, pr: pr({ labels: [{ name: "risk: high" }] }), allowedAuthors })).manualReview, true);
  assert.equal((await checkAutoMergePolicy({ github, context, pr: pr({ user: { login: "x" } }), allowedAuthors })).manualReview, true);
});

test("checkAutoMergePolicy: 対象のパスから外へ移動した変更も、見つける", async () => {
  const { github } = fakeGithub({ files: [{ filename: "old/ci.yml", previous_filename: ".github/workflows/ci.yml" }] });
  assert.equal((await checkAutoMergePolicy({ github, context, pr: pr() })).manualReview, true);
});

test("checkAutoMergePolicy: 変更ファイルの全件を取得できないときは、人の確認を残す", async () => {
  const { github } = fakeGithub({ files: [{ filename: "docs/a.md" }] });
  const result = await checkAutoMergePolicy({ github, context, pr: pr({ changed_files: 3001 }) });
  assert.equal(result.manualReview, true);
  assert.match(result.reasons[0], /3001件のうち1件/);
});

function fakeCore() {
  const out = { warnings: [], summary: "" };
  const summary = { addRaw(text) { out.summary += text; return summary; }, write: async () => {} };
  return { out, core: { warning: (message) => out.warnings.push(message), summary } };
}

test("reportManualReview: 警告・Job Summary・PRコメントに、理由を残す。既存のコメントは更新する", async () => {
  const first = fakeGithub();
  const { core, out } = fakeCore();
  await reportManualReview({ github: first.github, context, core, prNumber: 5, reasons: ["理由A"] });
  assert.equal(first.calls[0][0], "create");
  assert.ok(first.calls[0][2].startsWith(MANUAL_REVIEW_MARKER));
  for (const text of [first.calls[0][2], out.warnings[0], out.summary]) assert.match(text, /理由A/);

  const second = fakeGithub({ comments: [{ id: 1, body: null }, { id: 9, body: `${MANUAL_REVIEW_MARKER}\n前回` }] });
  await reportManualReview({ github: second.github, context, core, prNumber: 5, reasons: ["理由B"] });
  assert.deepEqual(second.calls.map((call) => call.slice(0, 2)), [["update", 9]]);
});

test("reportManualReview: コメントできなくても、例外にせず、警告を出す", async () => {
  const { github } = fakeGithub({ commentError: new Error("forbidden") });
  const { core, out } = fakeCore();
  await reportManualReview({ github, context, core, prNumber: 5, reasons: ["理由"] });
  assert.match(out.warnings[1], /forbidden/);
});
