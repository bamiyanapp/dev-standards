"use strict";

// 開いているイシューから、軽量LLMへ回せる候補を、ルールだけで洗い出す（#2680）。
// 区分は、適格・精緻化すれば適格・不適格の3つで、理由を付ける。ラベル local-llm-ok は、付けない。
// 毎日の status-digest が呼び、Job Summary へ出す。流れは docs/ai-ops/cost-model/local-llm-issues.md にある。

const { git } = require("./local-llm-cases.js");
const { buildCase, parseRequest, readSection } = require("./local-llm-issue-case.js");
const { isForbiddenPath } = require("./local-llm-shadow.js");

const LABEL = "local-llm-ok";

// 付いていれば、不適格にするラベル。local-llm-ok・local-llm-pr は、すでに軽量LLMの経路にある
const EXCLUDED_LABELS = [
  "risk: high",
  "needs-human",
  "verify-only",
  "non-dev",
  "blocked",
  "auto-running",
  "auto-breaker",
  "status-digest",
  LABEL,
  "local-llm-pr",
];

// 題名か本文に語があれば、不適格にする。取りこぼすより、除きすぎる側に倒す
const MANUAL_CATEGORIES = [
  ["認証・秘密情報", /認証|認可|ログイン|秘密情報|\b(?:OAuth|OIDC|secrets?)\b/i],
  ["workflow", /workflow|ワークフロー/i],
  ["インフラ", /インフラ|デプロイ|CloudFormation|Terraform|serverless|\b(?:AWS|IAM|CSP)\b/i],
  ["DB移行", /DB移行|DBの移行|データ移行|マイグレーション|\bmigration\b/i],
  ["破壊的変更", /破壊的|本番データ|breaking change/i],
  ["実機・本番での確認", /実機|本番|手動確認/],
  ["費用がかかる操作", /費用が(?:かか|掛か)|有料|課金/],
];

// 依頼欄を変換できない理由のうち、区分と内訳に使うもの。当てはまらなければ「依頼欄の不備」
const REASON_KINDS = [
  ["解決済み", /^解決済み: /],
  ["変更禁止パス", /^対象ファイルのパスが安全ではない: /],
  ["対象ファイルが3個以上", /^対象ファイルは1〜2個にする（(?:[3-9]|\d{2,})個/],
  ["文脈が上限を超える", /^文脈が上限を超える/],
];
// 依頼欄を直しても、適格にならない理由
const FATAL_KINDS = new Set(REASON_KINDS.map(([kind]) => kind));
const SPLIT_KIND = "対象ファイルが3個以上";
const NAMED_KINDS = new Set(["除くラベル", "手動確認カテゴリ"]);
const CONFIRM_COMMAND = /\bnode --test\b|\bnpm test\b|\bnpm run lint:text\b|\btextlint\b/;

const reason = (kind, detail = "") => ({ kind, detail });

// 本文のバッククォートから、追跡中のファイルを拾う。ファイル名だけの記載は、1件に決まるときだけ数える
function mentionedFiles(body, tracked) {
  const found = new Set();
  for (const [, token] of String(body ?? "").matchAll(/`([^`\n]+)`/g)) {
    const name = token.replace(/:\d+$/, "").replace(/^\.\//, "");
    if (/\s/.test(name) || !/\.[A-Za-z0-9]+$/.test(name)) continue;
    const hits = tracked.includes(name) ? [name] : tracked.filter((file) => file.endsWith(`/${name}`));
    if (hits.length === 1) found.add(hits[0]);
  }
  return [...found];
}

function exclusionReasons(issue) {
  const text = `${issue.title ?? ""}\n${issue.body ?? ""}`;
  return [
    ...EXCLUDED_LABELS.filter((label) => issue.labels.includes(label)).map((label) => reason("除くラベル", label)),
    ...MANUAL_CATEGORIES.filter(([, pattern]) => pattern.test(text)).map(([name]) => reason("手動確認カテゴリ", name)),
  ];
}

function toReason(message) {
  const kind = REASON_KINDS.find(([, pattern]) => pattern.test(message))?.[0] ?? "依頼欄の不備";
  return reason(kind, message.replace(/^解決済み: /, ""));
}

// 依頼欄があるイシューは、実際にケースへ変換できるかで決める
function judgeSection(issue, convert) {
  const request = parseRequest(issue.body);
  const messages = request.reasons ?? convert(issue).reasons ?? [];
  const reasons = messages.map(toReason);
  if (reasons.length === 0) return { verdict: "eligible", reasons };
  const fatal = reasons.some((item) => FATAL_KINDS.has(item.kind));
  return { verdict: fatal ? "ineligible" : "refinable", reasons };
}

// 依頼欄が無いイシューは、本文に出てくるファイルの数で、精緻化の見込みを決める
function judgeFreeText(issue, tracked) {
  const files = mentionedFiles(issue.body, tracked);
  const blockers = files.filter(isForbiddenPath).map((file) => reason("変更禁止パス", file));
  if (files.length === 0) blockers.push(reason("対象ファイルが特定できない"));
  if (files.length > 2) blockers.push(reason(SPLIT_KIND, `${files.length}個`));
  if (blockers.length > 0) return { verdict: "ineligible", reasons: blockers };
  const reasons = [reason("依頼欄が無い", "完了の目印と種別が未記入")];
  if (!CONFIRM_COMMAND.test(String(issue.body ?? ""))) reasons.push(reason("確認コマンドが無い"));
  return { verdict: "refinable", reasons };
}

function judgeBody(issue, { tracked, convert }) {
  const excluded = exclusionReasons(issue);
  if (excluded.length > 0) return { verdict: "ineligible", reasons: excluded };
  return readSection(issue.body) ? judgeSection(issue, convert) : judgeFreeText(issue, tracked);
}

// イシュー1件の判定。リポジトリに触れる処理は、引数（追跡中のファイルと、変換の関数）で受け取る
function judgeCandidate(issue, deps) {
  return { number: issue.number, title: issue.title, ...judgeBody(issue, deps) };
}

function judgeCandidates(issues, deps) {
  const unique = new Map(issues.map((issue) => [issue.number, issue]));
  return [...unique.values()].sort((a, b) => a.number - b.number).map((issue) => judgeCandidate(issue, deps));
}

// 題名と理由はイシューから来るため、メンションと改行を取り除き、タグとして読まれないようにする
const clean = (text) => String(text ?? "").replace(/@/g, "").replace(/[\r\n]+/g, " ").replace(/</g, "&lt;");

function line(result) {
  const reasons = result.reasons.map((item) => (item.detail ? `${item.kind}: ${item.detail}` : item.kind));
  const note = reasons.length > 0 ? `（${clean(reasons.join("／"))}）` : "";
  return `- #${result.number} ${clean(result.title)}${note}`;
}

const list = (results) => (results.length > 0 ? results.map(line) : ["なし"]);

// 内訳は、ラベルとカテゴリだけ、名前まで分けて数える
const breakdownKey = (item) => (NAMED_KINDS.has(item.kind) ? `${item.kind}: ${item.detail}` : item.kind);

function breakdown(results) {
  if (results.length === 0) return ["対象のイシューがありません。"];
  const counts = new Map();
  for (const result of results) {
    for (const key of new Set(result.reasons.map(breakdownKey))) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const rows = [...counts].sort((a, b) => b[1] - a[1]).map(([kind, count]) => `| ${kind} | ${count} |`);
  return ["1件に理由が複数あれば、それぞれで数えます。", "", "| 理由 | 件数 |", "|---|---|", ...rows];
}

// 候補が0件のときに出す、理由の内訳と、切り出し（#2501）の候補
function emptySections(results) {
  const splittable = results.filter((result) => result.reasons.length > 0 && result.reasons.every((item) => item.kind === SPLIT_KIND));
  return [
    "### 候補が0件の理由の内訳",
    "",
    ...breakdown(results),
    "",
    "### 切り出しの候補",
    "",
    "大きさだけで外れたイシューです。小片を子イシューへ切り出せるかを確かめます（#2501）。",
    "",
    ...list(splittable),
    "",
  ];
}

function renderReport(results) {
  const of = (verdict) => results.filter((result) => result.verdict === verdict);
  const eligible = of("eligible");
  const refinable = of("refinable");
  const ineligible = of("ineligible");
  return [
    `## 軽量LLMの候補（${results.length}件を判定）`,
    "",
    `適格 ${eligible.length}件 / 精緻化すれば適格 ${refinable.length}件 / 不適格 ${ineligible.length}件`,
    "",
    `ラベル \`${LABEL}\` は、自動では付けません。付けてよいのは「適格」だけです。本文を読んで確かめてから付けます。`,
    "",
    ...(eligible.length === 0 ? emptySections(results) : []),
    "### 適格（依頼欄がそろっている）",
    "",
    ...list(eligible),
    "",
    "### 精緻化すれば適格",
    "",
    ...list(refinable),
    "",
    "### 不適格",
    "",
    `<details><summary>${ineligible.length}件の理由を開く</summary>`,
    "",
    ...list(ineligible),
    "",
    "</details>",
    "",
  ].join("\n");
}

// 作業ツリーの HEAD を基準にして、開いているイシューの一覧を判定し、Markdownにする
function buildReport(issues, workdir) {
  const baseRef = git(workdir, ["rev-parse", "HEAD"]).trim();
  const tracked = git(workdir, ["ls-tree", "-r", "-z", "--name-only", baseRef]).split("\0").filter(Boolean);
  // ラベルを付けた場合に変換できるかを、実行器と同じ処理で確かめる
  const convert = (issue) => buildCase({ ...issue, state: "open", labels: [...issue.labels, LABEL] }, workdir, baseRef);
  return renderReport(judgeCandidates(issues, { tracked, convert }));
}

module.exports = { buildReport, judgeCandidate, judgeCandidates, mentionedFiles, renderReport };
