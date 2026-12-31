"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluate, CHECKS, WARN_MODES } = require("./check-security-checks.js");

// entries: ["enable_secret_scan: true", ...]。self_refとfailモードは、既定で入れる
const FAIL_MODES = WARN_MODES.map((w) => `${w.mode}: fail`);
const ci = (entries) => ["jobs:", "  ci:", "    uses: x/reusable-ci.yml@v1", "    with:", "      self_ref: v1", ...entries.map((n) => `      ${n}`), ""].join("\n");
const run = (entries, optOut = {}, facts = { hasServerless: true, today: "2026-12-31" }) =>
  evaluate([{ file: "ci.yml", text: ci(entries) }], optOut, facts);
const names = (findings) => findings.map((f) => f.name);

test("警告対象に、npm_ignore_scriptsとenable_cdn_fonts_checkが入っている（#2649）", () => {
  assert.ok(CHECKS.some((c) => c.name === "npm_ignore_scripts"));
  assert.ok(CHECKS.some((c) => c.name === "enable_cdn_fonts_check"));
  assert.equal(WARN_MODES.length, 7);
});

test("追加入力を書かなくても、既定で有効な検査9件は警告しない。既定で無効な2件だけ警告する", () => {
  assert.deepEqual(names(run(FAIL_MODES)), ["enable_cdn_fonts_check", "npm_ignore_scripts"]);
});

test("すべて有効で、warnモードがfailなら、警告しない", () => {
  const entries = [...CHECKS.map((c) => `${c.name}: true`), ...FAIL_MODES];
  assert.deepEqual(run(entries), []);
});

test("既定で有効な検査を明示的にfalseにすると、理由が無ければ警告する", () => {
  const f = run(["enable_secret_scan: false", "enable_cdn_fonts_check: true", "npm_ignore_scripts: true", ...FAIL_MODES]);
  // secret_scanを切ると、email_scanも単独で警告される（連鎖して消えない。#2649）
  assert.deepEqual(names(f), ["enable_secret_scan", "enable_email_scan"]);
  assert.match(f[0].reason, /security-checks-opt-out\.json/);
});

test("email_scanの未有効は、secret_scanが無効でも単独で警告される（#2649）", () => {
  const f = run(["enable_secret_scan: false", "enable_email_scan: false", "enable_cdn_fonts_check: true", "npm_ignore_scripts: true", ...FAIL_MODES]);
  assert.deepEqual(names(f), ["enable_secret_scan", "enable_email_scan"]);
});

test("serverlessが無ければ、IAM・DynamoDB・ヘッダー・IaC検査は対象外", () => {
  const f = run(["enable_cdn_fonts_check: true", "npm_ignore_scripts: true", ...FAIL_MODES], {}, { hasServerless: false, today: "2026-12-31" });
  assert.deepEqual(f, []);
});

test("コメントアウトしたtrueは、有効と見なさない", () => {
  const text = "with:\n  self_ref: v1\n  # npm_ignore_scripts: true\n  enable_cdn_fonts_check: true\n"
    + FAIL_MODES.map((m) => `  ${m}\n`).join("");
  const f = evaluate([{ file: "a.yml", text }], {}, { hasServerless: false, today: "2026-12-31" });
  assert.deepEqual(names(f), ["npm_ignore_scripts"]);
});

test("理由つきopt-outは警告しない。理由が空なら理由を求める", () => {
  const entries = ["enable_email_scan: false", "enable_eslint_rules_check: false", "enable_cdn_fonts_check: true", "npm_ignore_scripts: true", ...FAIL_MODES];
  const f = run(entries, { enable_email_scan: "対象外の理由", enable_eslint_rules_check: "  " });
  assert.equal(f.some((x) => x.name === "enable_email_scan"), false);
  const e = f.find((x) => x.name === "enable_eslint_rules_check");
  assert.match(e.reason, /理由（空でない文字列）/);
});

test("self_refが無ければ警告する。理由つきopt-outなら警告しない", () => {
  const text = "with:\n  enable_cdn_fonts_check: true\n  npm_ignore_scripts: true\n"
    + FAIL_MODES.map((m) => `  ${m}\n`).join("");
  const facts = { hasServerless: false, today: "2026-12-31" };
  assert.deepEqual(names(evaluate([{ file: "a.yml", text }], {}, facts)), ["self_ref"]);
  assert.deepEqual(evaluate([{ file: "a.yml", text }], { self_ref: "スクリプトを使う検査を使わないため" }, facts), []);
  // 式形式（dev-standards自身のself_ref: ${{ github.sha }}）も、指定ありと見なす
  const expr = text.replace("with:", "with:\n  self_ref: ${{ github.sha }}");
  assert.deepEqual(evaluate([{ file: "a.yml", text: expr }], {}, facts), []);
});

test("warnのまま放置すると警告する（#2650）", () => {
  const f = run(["enable_cdn_fonts_check: true", "npm_ignore_scripts: true"]);
  assert.deepEqual(names(f), WARN_MODES.map((w) => w.mode));
  assert.match(f[0].reason, /期限つきwarn/);
});

test("期限つきwarnは、期限内なら警告せず、期限切れはerrorで強く出す（#2650）", () => {
  const entries = ["enable_cdn_fonts_check: true", "npm_ignore_scripts: true"];
  const optOut = Object.fromEntries(WARN_MODES.map((w) => [w.mode, { since: "2026-12-01", until: "2027-01-31", reason: "是正中" }]));
  assert.deepEqual(run(entries, optOut), []);
  const expired = run(entries, optOut, { hasServerless: true, today: "2027-02-01" });
  assert.deepEqual(names(expired), WARN_MODES.map((w) => w.mode));
  assert.ok(expired.every((f) => f.severity === "error" && /期限切れ/.test(f.reason)));
  // 期限日当日は、まだ期限内
  assert.deepEqual(run(entries, optOut, { hasServerless: true, today: "2027-01-31" }), []);
});

test("期限つきwarnの書き方が不正なら、書き方を求める（#2650）", () => {
  const entries = ["enable_cdn_fonts_check: true", "npm_ignore_scripts: true", ...FAIL_MODES.filter((m) => !m.startsWith("iac_check_mode"))];
  for (const entry of ["理由だけ", { until: "2027-13-01", reason: "是正中" }, { until: "2027-01-31", reason: " " },
    { since: "2027-02-01", until: "2027-01-31", reason: "是正中" }]) {
    const f = run(entries, { iac_check_mode: entry });
    assert.deepEqual(names(f), ["iac_check_mode"], JSON.stringify(entry));
    assert.match(f[0].reason, /until/);
  }
});

test("検査を理由つきで外していれば、warn放置も見ない。cdn_fontsは有効にしたときだけ見る", () => {
  const f = run(["npm_ignore_scripts: true"], { enable_iac_check: "IaCが無いため" });
  assert.equal(f.some((x) => x.name === "iac_check_mode"), false);
  assert.equal(f.some((x) => x.name === "cdn_fonts_mode"), false);
  assert.equal(f.some((x) => x.name === "enable_cdn_fonts_check"), true);
});

test("CODEOWNERSが無ければ警告する。あれば・理由つきopt-outなら警告しない（#1761）", () => {
  const entries = [...CHECKS.map((c) => `${c.name}: true`), ...FAIL_MODES];
  const missing = run(entries, {}, { hasServerless: true, hasCodeowners: false, today: "2026-12-31" });
  assert.deepEqual(names(missing), ["codeowners"]);
  assert.match(missing[0].reason, /CODEOWNERS/);
  assert.deepEqual(run(entries, {}, { hasServerless: true, hasCodeowners: true, today: "2026-12-31" }), []);
  assert.deepEqual(run(entries, { codeowners: "個人リポジトリのため" }, { hasServerless: true, hasCodeowners: false, today: "2026-12-31" }), []);
  const empty = run(entries, { codeowners: " " }, { hasServerless: true, hasCodeowners: false, today: "2026-12-31" });
  assert.match(empty[0].reason, /理由（空でない文字列）/);
});
