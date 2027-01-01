"use strict";

// dev-standards#2726: 着手前に人が承認した「変更範囲」の解析・承認の検証・パスの照合を固定する。
// 承認の範囲内なら、影響の大きい変更も、テストが通れば自動マージする。判定が読めない・確かめられないときは、
// 必ず「承認なし」を返す（フェイルクローズ）。

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  SCOPE_LABEL,
  parseApprovedScope,
  scopeHash,
  isPathInScope,
  parseIssueRefs,
  verifyScopeApproval,
  isFixedManualPath,
} = require("./approvedScope");

const body = (lines) => ["## 概要", "何かをする", "", "## 承認する変更範囲", ...lines, "", "## 完了条件", "- [ ] 済み"].join("\n");

test("範囲の節から、場所と内容を取り出す", () => {
  const scope = parseApprovedScope(body(["- 場所: `infra/`、`backend/serverless.yml`", "- 内容: CloudFrontの関数を直す"]));
  assert.equal(scope.ok, true);
  assert.deepEqual(scope.paths, ["infra/", "backend/serverless.yml"]);
  assert.equal(scope.summary, "CloudFrontの関数を直す");
});

test("場所が複数行に分かれていても、全て取り出す", () => {
  const scope = parseApprovedScope(body(["- 場所: `a/`", "- 場所: `b.js`", "- 内容: 説明"]));
  assert.deepEqual(scope.paths, ["a/", "b.js"]);
});

test("節が無い・場所が空・内容が空は、範囲として読まない", () => {
  assert.equal(parseApprovedScope("## 概要\nなし").ok, false);
  assert.equal(parseApprovedScope(body(["- 内容: 説明だけ"])).ok, false);
  assert.equal(parseApprovedScope(body(["- 場所: `infra/`"])).ok, false);
  assert.equal(parseApprovedScope(undefined).ok, false);
});

test("広すぎる指定（全体・ルート・**だけ）は、範囲として読まない", () => {
  for (const wide of ["`**`", "`*`", "`/`", "`.`", "`./`", "`**/*`"]) {
    const scope = parseApprovedScope(body([`- 場所: ${wide}`, "- 内容: 全部"]));
    assert.equal(scope.ok, false, `${wide} は、広すぎる`);
    assert.match(scope.errors.join(""), /広すぎ/);
  }
});

test("親のディレクトリへ抜ける指定（..）と、絶対パスの指定は、範囲として読まない", () => {
  assert.equal(parseApprovedScope(body(["- 場所: `../secret`", "- 内容: x"])).ok, false);
  assert.equal(parseApprovedScope(body(["- 場所: `infra/../.github/workflows/`", "- 内容: x"])).ok, false);
});

test("先頭の ./ と / は、取り除いて読む", () => {
  assert.deepEqual(parseApprovedScope(body(["- 場所: `./infra/`、`/docs/a.md`", "- 内容: x"])).paths, ["infra/", "docs/a.md"]);
});

test("ハッシュは、範囲の節だけから作る。他の節の書き換えでは変わらず、範囲の書き換えで変わる", () => {
  const a = body(["- 場所: `infra/`", "- 内容: 説明"]);
  const otherSectionChanged = a.replace("何かをする", "別のことをする");
  const scopeChanged = a.replace("`infra/`", "`infra/`、`.github/workflows/`");
  assert.equal(scopeHash(a), scopeHash(otherSectionChanged));
  assert.notEqual(scopeHash(a), scopeHash(scopeChanged));
  assert.match(scopeHash(a), /^[0-9a-f]{32}$/);
  assert.equal(scopeHash("節なし"), null);
});

test("ハッシュは、空白・行末の違いでは変わらない", () => {
  const a = body(["- 場所: `infra/`", "- 内容: 説明"]);
  const b = a.replace("- 内容: 説明", "  - 内容:   説明  ").replace(/\n/g, "\r\n");
  assert.equal(scopeHash(a), scopeHash(b));
});

test("パスの照合: ディレクトリ・ファイル・*・**", () => {
  assert.equal(isPathInScope("infra/serverless.yml", ["infra/"]), true);
  assert.equal(isPathInScope("infra/a/b/c.yml", ["infra/"]), true);
  assert.equal(isPathInScope("infra2/a.yml", ["infra/"]), false);
  assert.equal(isPathInScope("backend/serverless.yml", ["backend/serverless.yml"]), true);
  assert.equal(isPathInScope("backend/serverless.yml.bak", ["backend/serverless.yml"]), false);
  assert.equal(isPathInScope("src/a.js", ["src/*.js"]), true);
  assert.equal(isPathInScope("src/deep/a.js", ["src/*.js"]), false);
  assert.equal(isPathInScope("src/deep/a.js", ["src/**/*.js"]), true);
  assert.equal(isPathInScope("src/a.js", ["src/**/*.js"]), true);
});

test("パスの照合: 正規表現の記号を含む名前を、そのままの文字として扱う", () => {
  assert.equal(isPathInScope("a+b/c.js", ["a+b/"]), true);
  assert.equal(isPathInScope("aab/c.js", ["a+b/"]), false);
  assert.equal(isPathInScope("x(1).js", ["x(1).js"]), true);
});

test("パスの照合: 範囲が空なら、何にも当たらない", () => {
  assert.equal(isPathInScope("a.js", []), false);
});

test("PR本文から、同じリポジトリの issue 番号を取り出す（Closes・Fixes・Resolves・Refs）", () => {
  assert.deepEqual(parseIssueRefs("概要\n\nCloses #12\nRefs #34\nfixes #5"), [5, 12, 34]);
  assert.deepEqual(parseIssueRefs("Resolves #7, Closes #7"), [7]);
});

test("PR本文: 他のリポジトリの参照・単なる言及は、承認の根拠にしない", () => {
  assert.deepEqual(parseIssueRefs("Closes owner/other#9\nsee #10"), []);
  assert.deepEqual(parseIssueRefs(""), []);
  assert.deepEqual(parseIssueRefs(undefined), []);
});

// ---- 承認の検証 ----
const BOT = "github-actions[bot]";
const T0 = "2027-01-01T00:00:00Z";
const T1 = "2027-01-01T00:10:00Z";
const T2 = "2027-01-01T00:20:00Z";
const issueBody = body(["- 場所: `infra/`", "- 内容: 説明"]);
const labelEvent = (at, actor = "bamiyanapp", name = SCOPE_LABEL) => ({ event: "labeled", label: { name }, actor: { login: actor }, created_at: at });
const hashComment = (hash, at, user = BOT) => ({ body: `承認を記録しました\n<!-- scope-hash:${hash} -->`, user: { login: user }, created_at: at });
const base = () => ({
  body: issueBody,
  labels: [SCOPE_LABEL],
  labelEvents: [labelEvent(T0)],
  comments: [hashComment(scopeHash(issueBody), T1)],
  approverCanWrite: true,
});

test("承認: ラベル・書き込み権限のある付与者・一致するハッシュがそろえば、承認済み", () => {
  const result = verifyScopeApproval(base());
  assert.equal(result.approved, true);
  assert.deepEqual(result.paths, ["infra/"]);
});

test("承認: ラベルが無ければ、承認なし", () => {
  const result = verifyScopeApproval({ ...base(), labels: [] });
  assert.equal(result.approved, false);
  assert.match(result.reason, /ラベル/);
});

test("承認: 付与者に書き込み権限が無い（または確かめられない）なら、承認なし", () => {
  assert.equal(verifyScopeApproval({ ...base(), approverCanWrite: false }).approved, false);
  assert.equal(verifyScopeApproval({ ...base(), approverCanWrite: null }).approved, false);
  assert.equal(verifyScopeApproval({ ...base(), approverCanWrite: undefined }).approved, false);
});

test("承認: ラベルの付与の記録が無ければ、承認なし", () => {
  assert.equal(verifyScopeApproval({ ...base(), labelEvents: [] }).approved, false);
  assert.equal(verifyScopeApproval({ ...base(), labelEvents: [labelEvent(T0, "x", "別のラベル")] }).approved, false);
});

test("承認: 承認の後に、範囲の節が書き換えられたら、無効", () => {
  const edited = issueBody.replace("`infra/`", "`infra/`、`.github/workflows/`");
  const result = verifyScopeApproval({ ...base(), body: edited });
  assert.equal(result.approved, false);
  assert.match(result.reason, /書き換え/);
});

test("承認: 範囲の外の節を書き換えても、承認は保たれる", () => {
  assert.equal(verifyScopeApproval({ ...base(), body: issueBody.replace("何かをする", "別のことをする") }).approved, true);
});

test("承認: ハッシュの記録が無ければ、承認なし", () => {
  assert.equal(verifyScopeApproval({ ...base(), comments: [] }).approved, false);
});

test("承認: ボット以外が書いた、ハッシュのコメントは、信用しない", () => {
  const forged = [hashComment(scopeHash(issueBody), T1, "someone")];
  assert.equal(verifyScopeApproval({ ...base(), comments: forged }).approved, false);
});

test("承認: ラベルの付与より前の、古いハッシュの記録は、信用しない", () => {
  const stale = [hashComment(scopeHash(issueBody), "2026-12-31T23:00:00Z")];
  assert.equal(verifyScopeApproval({ ...base(), comments: stale }).approved, false);
});

test("承認: ラベルを付け直したら、付け直しの後の記録だけを見る", () => {
  const events = [labelEvent(T0), labelEvent(T2)];
  assert.equal(verifyScopeApproval({ ...base(), labelEvents: events }).approved, false);
  const comments = [hashComment(scopeHash(issueBody), T1), hashComment(scopeHash(issueBody), "2027-01-01T00:25:00Z")];
  assert.equal(verifyScopeApproval({ ...base(), labelEvents: events, comments }).approved, true);
});

test("承認: 記録が複数あれば、最新のハッシュだけを見る", () => {
  const comments = [hashComment("f".repeat(32), T1), hashComment(scopeHash(issueBody), T2)];
  assert.equal(verifyScopeApproval({ ...base(), comments }).approved, true);
  const reversed = [hashComment(scopeHash(issueBody), T1), hashComment("f".repeat(32), T2)];
  assert.equal(verifyScopeApproval({ ...base(), comments: reversed }).approved, false);
});

test("承認: 範囲が読めない本文は、ハッシュが合っていても、承認なし", () => {
  const broken = "## 承認する変更範囲\n- 内容: 場所が無い";
  const result = verifyScopeApproval({ ...base(), body: broken, comments: [hashComment(scopeHash(broken), T1)] });
  assert.equal(result.approved, false);
});

test("承認: 入力が欠けていても、例外を投げず、承認なしを返す", () => {
  assert.equal(verifyScopeApproval({}).approved, false);
  assert.equal(verifyScopeApproval().approved, false);
});

// ---- 常に人が確認する（固定）----
test("固定: 自動マージの判定そのものと、CODEOWNERSは、常に人が確認する", () => {
  for (const file of [
    ".github/CODEOWNERS",
    "CODEOWNERS",
    "docs/CODEOWNERS",
    ".github/actions/merge-pr/action.yml",
    ".github/actions/lib/autoMergePolicy.js",
    ".github/actions/lib/autoMergePolicy.test.js",
    ".github/actions/lib/approvedScope.js",
    ".github/actions/lib/mergeOnApproval.js",
    ".github/actions/lib/mergePrWithRetry.js",
    ".github/actions/lib/codeScanningGate.js",
    ".github/actions/lib/riskLabels.js",
    ".github/actions/lib/workflowChangePolicy.js",
    ".github/workflows/reusable-ci.yml",
    ".github/workflows/reusable-merge-on-approval.yml",
    ".github/workflows/merge-on-approval.yml",
  ]) {
    assert.equal(isFixedManualPath(file), true, `${file} は、固定で人の確認`);
  }
});

test("固定: 判定に関わらない workflow・設定は、固定に含めない", () => {
  for (const file of ["infra/serverless.yml", ".github/workflows/deploy-infra.yml", "CLAUDE.md", "backend/auth.js", "docs/a.md"]) {
    assert.equal(isFixedManualPath(file), false, `${file} は、固定ではない`);
  }
});

// ---- CODEOWNERS（GitHubの設定が止めるパスは、免除の対象から外す）----
const { parseCodeowners, isCodeownersProtected, latestLabelEvent } = require("./approvedScope");

const OWNERS = parseCodeowners(`
# コメント
/.claude/ @bamiyanapp
/CLAUDE.md @bamiyanapp
/.github/workflows/ @bamiyanapp
/.github/CODEOWNERS @bamiyanapp
/backend/serverless.yml @bamiyanapp
*.lock @bamiyanapp # 行末のコメント
docs/secret/ @bamiyanapp
/noowner
`);

test("CODEOWNERS: 先頭が / のパスは、ルートからの位置だけに当たる", () => {
  assert.equal(isCodeownersProtected("CLAUDE.md", OWNERS), true);
  assert.equal(isCodeownersProtected("docs/CLAUDE.md", OWNERS), false);
  assert.equal(isCodeownersProtected("backend/serverless.yml", OWNERS), true);
  assert.equal(isCodeownersProtected("other/backend/serverless.yml", OWNERS), false);
});

test("CODEOWNERS: ディレクトリは、配下の全てのファイルに当たる", () => {
  assert.equal(isCodeownersProtected(".github/workflows/ci.yml", OWNERS), true);
  assert.equal(isCodeownersProtected(".github/workflows/sub/a.yml", OWNERS), true);
  assert.equal(isCodeownersProtected(".github/actions/a.yml", OWNERS), false);
  assert.equal(isCodeownersProtected(".claude/skills/x/SKILL.md", OWNERS), true);
});

test("CODEOWNERS: 先頭が / でなく、途中にも / が無いパスは、どの深さにも当たる", () => {
  assert.equal(isCodeownersProtected("package.lock", OWNERS), true);
  assert.equal(isCodeownersProtected("a/b/yarn.lock", OWNERS), true);
  assert.equal(isCodeownersProtected("a/b/lockfile.txt", OWNERS), false);
});

test("CODEOWNERS: 途中に / があるパスは、ルートからの位置に当たる", () => {
  assert.equal(isCodeownersProtected("docs/secret/a.md", OWNERS), true);
  assert.equal(isCodeownersProtected("x/docs/secret/a.md", OWNERS), false);
});

test("CODEOWNERS: 担当者の無い行・コメントの行は、無視する。空の入力も安全", () => {
  assert.equal(isCodeownersProtected("noowner", OWNERS), false);
  assert.deepEqual(parseCodeowners(""), []);
  assert.deepEqual(parseCodeowners(undefined), []);
  assert.equal(isCodeownersProtected("a.js", []), false);
});

test("ラベルの付与の記録から、最新の1件を選ぶ", () => {
  const events = [labelEvent(T0, "a"), labelEvent(T2, "b"), labelEvent(T1, "c"), { event: "unlabeled", label: { name: SCOPE_LABEL }, created_at: "2027-01-02T00:00:00Z" }];
  assert.equal(latestLabelEvent(events).actor.login, "b");
  assert.equal(latestLabelEvent([]), null);
  assert.equal(latestLabelEvent(undefined), null);
});
