"use strict";

// 軽量LLMの結果の台帳（#2501・#2681）。実行のたびに、1つのコメントを更新する。
// 新しいイシューやPRは、増やさない。件数は、コメントの表から数え直す（別の保存先は、持たない）。
// 1行に、結果段階・所要時間・PR番号・マージ有無・CI結果・引き継ぎ有無を記録する。
// マージとCIは、更新のたびにPRの現在状態を読み直して埋める（作成直後は未確定のため）。
// 引き継ぎ先のClaude実測（呼び出し回数・ターン数・利用費）と精緻化トークンは、
// 取れる範囲で記録し、取れない値は推測で埋めず「未測定」と書く。未測定は0として集計しない。
// 成功件の回避量は、同じ種別のClaude着手の実測分布（基準分布と引き継ぎ実測）から
// 四分位範囲として推定し、実測値とは分けて表示する。純削減量は、回避量の推定範囲から
// 詳細の列には、失敗した段階と理由を残す（#2684）。成功した件は、段階だけを残す。
// 引き継ぎのClaude実測費を差し引いた範囲である（精緻化トークンは費に換算せず、別に表示する）。

const MARKER = "<!-- local-llm-ledger -->";
const BASELINE_MARKER = /<!-- local-llm-ledger-baseline:(\[.*?\]) -->/;
const LEDGER_ISSUE = 2501;
const MAX_ROWS = 200;
const MAX_REFRESH = 50;
const { UNMEASURED, clean, normalizeBaseline, numOrNull, summarizeRows } = require("./local-llm-ledger-stats.js");
const OUTCOME_LABELS = {
  pr: "PR作成",
  handoff: "引き継ぎ",
  blocked: "保留（needs-human）",
  "no-change": "変更なし",
  "no-data": "データなし",
  error: "失敗",
};
const MAX_DETAIL_LENGTH = 160;

// 段階と理由を、表の1セルに収まる形にする。表を壊す文字は置き換える（#2684）
function detailFor(item) {
  const stage = typeof item?.stage === "string" && item.stage !== "" ? item.stage : "";
  const reasons = (Array.isArray(item?.reasons) ? item.reasons : []).filter(Boolean);
  const text = (stage && reasons.length > 0 ? `${stage}: ${reasons.join("; ")}` : stage || reasons.join("; ")).replace(/[|\r\n]+/g, " ").trim();
  if (text === "") return "-";
  return text.length > MAX_DETAIL_LENGTH ? `${text.slice(0, MAX_DETAIL_LENGTH)}…` : text;
}

const CI_LABELS = { success: "成功", failure: "失敗", pending: "実行中" };

const orUnmeasured = (value) => (value === null || value === undefined || value === "" ? UNMEASURED : value);

function prNumberOf(url) {
  const match = /\/pull\/(\d+)/.exec(String(url ?? ""));
  return match ? Number(match[1]) : null;
}

// Claude実測。呼び出し回数・ターン数・利用費のうち、取れたものだけを残す
function normalizeClaude(value) {
  if (!value || typeof value !== "object") return null;
  const claude = {
    calls: numOrNull(value.calls),
    turns: numOrNull(value.turns),
    costUsd: numOrNull(value.costUsd ?? value.costUSD),
  };
  return Object.values(claude).some((item) => item !== null) ? claude : null;
}

function parseBaseline(body) {
  const match = BASELINE_MARKER.exec(String(body ?? ""));
  if (!match) return [];
  try {
    return normalizeBaseline(JSON.parse(match[1]));
  } catch {
    return [];
  }
}

function parseClaudeCell(cell) {
  const parts = cell.trim().split("/");
  if (parts.length !== 3) return null;
  const value = (text, suffix) => (text === UNMEASURED ? null : numOrNull(Number(text.replace(suffix, ""))));
  return normalizeClaude({ calls: value(parts[0], /回$/), turns: value(parts[1], /ターン$/), costUsd: value(parts[2], /^\$/) });
}

const cellOrNull = (cell) => (cell === UNMEASURED || cell === "-" || cell === "" ? null : cell);
const linkOf = (cell) => {
  const open = cell.indexOf("(");
  const close = cell.lastIndexOf(")");
  return open >= 0 && close > open ? cell.slice(open + 1, close) : cell;
};

function parseNewRow(cells) {
  const link = linkOf(cells[6]);
  const duration = /^([\d.]+)秒$/.exec(cells[5]);
  let merged = null;
  if (cells[7] === "済") merged = true;
  else if (cells[7] === "未") merged = false;
  return {
    date: cells[0],
    issue: Number(cells[1].slice(1)),
    kind: cellOrNull(cells[2]),
    stage: cellOrNull(cells[3]),
    outcome: cells[4],
    durationMs: duration ? Math.round(Number(duration[1]) * 1000) : null,
    link,
    prNumber: prNumberOf(link),
    merged,
    ci: Object.keys(CI_LABELS).find((key) => CI_LABELS[key] === cells[8]) ?? null,
    handoff: cells[9] === "有",
    claude: parseClaudeCell(cells[10]),
    refinementTokens: cellOrNull(cells[11]) === null ? null : numOrNull(Number(cells[11])),
    detail: cells.length === 14 ? cells[12] : "-",
    run: linkOf(cells[cells.length - 1]),
  };
}

// 旧形式の行は、無かった項目を未測定として引き継ぐ（0にはしない）
function parseOldRow(cells) {
  return {
    date: cells[0],
    issue: Number(cells[1].slice(1)),
    kind: null,
    stage: null,
    outcome: cells[2],
    durationMs: null,
    link: cells[3],
    prNumber: prNumberOf(cells[3]),
    merged: null,
    ci: null,
    handoff: cells[2] === OUTCOME_LABELS.handoff,
    claude: null,
    refinementTokens: null,
    detail: "-",
    run: linkOf(cells[4]),
  };
}

function parseRows(body) {
  const rows = [];
  for (const line of String(body ?? "").split("\n")) {
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cells[0] ?? "") || !/^#\d+$/.test(cells[1] ?? "")) continue;
    if (cells.length === 13 || cells.length === 14) rows.push(parseNewRow(cells));
    else if (cells.length === 5) rows.push(parseOldRow(cells));
  }
  return rows;
}

function rowFromOutcome(item, { runUrl, date }) {
  const outcome = OUTCOME_LABELS[item.outcome] ?? item.outcome;
  const link = item.url || "-";
  return {
    date,
    issue: item.number,
    kind: clean(item.kind) || null,
    stage: clean(item.stage) || null,
    outcome,
    durationMs: numOrNull(item.durationMs),
    link,
    prNumber: prNumberOf(link),
    merged: typeof item.merged === "boolean" ? item.merged : null,
    ci: CI_LABELS[item.ci] ? item.ci : null,
    handoff: typeof item.handoff === "boolean" ? item.handoff : outcome === OUTCOME_LABELS.handoff,
    claude: normalizeClaude(item.claude ?? item.claudeUsage),
    refinementTokens: numOrNull(item.refinementTokens),
    detail: detailFor(item),
    run: runUrl,
  };
}

// 同じ実行・同じイシューの行は、足さない（再実行・再送で、二重に数えない）。
// 後から分かった実測（Claude利用費など）は、未測定だった項目だけを埋める
function fillUnmeasured(existing, row) {
  for (const key of ["kind", "stage", "durationMs", "merged", "ci", "refinementTokens"]) {
    if (existing[key] === null && row[key] !== null) existing[key] = row[key];
  }
  if ((existing.detail === "-" || !existing.detail) && row.detail && row.detail !== "-") existing.detail = row.detail;
  if (!row.claude) return;
  existing.claude ??= { calls: null, turns: null, costUsd: null };
  for (const key of ["calls", "turns", "costUsd"]) {
    if (existing.claude[key] === null) existing.claude[key] = row.claude[key];
  }
}

function mergeRows(rows, outcomes, { runUrl, date }) {
  const merged = rows.map((row) => ({ ...row }));
  const byKey = new Map(merged.map((row) => [`${row.run}#${row.issue}`, row]));
  for (const item of outcomes) {
    const row = rowFromOutcome(item, { runUrl, date });
    const existing = byKey.get(`${runUrl}#${item.number}`);
    if (!existing) {
      merged.push(row);
      byKey.set(`${runUrl}#${item.number}`, row);
      continue;
    }
    fillUnmeasured(existing, row);
  }
  return merged.slice(-MAX_ROWS);
}

const percent = (rate) => (rate === null ? UNMEASURED : `${Math.round(rate * 100)}%`);
const usd = (value) => (value === null ? UNMEASURED : `$${value.toFixed(4)}`);
const usdRange = (range) => (range === null ? UNMEASURED : `$${range[0].toFixed(4)}〜$${range[1].toFixed(4)}`);

function claudeCell(claude) {
  if (!claude) return UNMEASURED;
  const part = (value, suffix) => (value === null ? UNMEASURED : value + suffix);
  const cost = claude.costUsd === null ? UNMEASURED : "$" + claude.costUsd.toFixed(4);
  return [part(claude.calls, "回"), part(claude.turns, "ターン"), cost].join("/");
}

function renderRow(row) {
  const pr = row.prNumber !== null ? `[#${row.prNumber}](${row.link})` : row.link;
  let merged = UNMEASURED;
  if (row.prNumber === null) merged = "-";
  else if (row.merged === true) merged = "済";
  else if (row.merged === false) merged = "未";
  const ci = row.prNumber === null ? "-" : (CI_LABELS[row.ci] ?? UNMEASURED);
  const duration = row.durationMs === null ? UNMEASURED : `${(row.durationMs / 1000).toFixed(1)}秒`;
  return `| ${row.date} | #${row.issue} | ${orUnmeasured(row.kind)} | ${orUnmeasured(row.stage)} | ${row.outcome} | ${duration} | ${pr} | ${merged} | ${ci} | ${row.handoff ? "有" : "無"} | ${claudeCell(row.claude)} | ${orUnmeasured(row.refinementTokens)} | ${row.detail ?? "-"} | [実行](${row.run}) |`;
}

const meanDuration = (stats) => (stats.meanDurationMs === null ? UNMEASURED : (stats.meanDurationMs / 1000).toFixed(1) + "秒");

function renderLedger(rows, baseline = []) {
  const counts = new Map();
  for (const row of rows) counts.set(row.outcome, (counts.get(row.outcome) ?? 0) + 1);
  const summary = [...counts].map(([name, count]) => `${name} ${count}`).join(" / ") || "まだ、実行がありません";
  const stats = summarizeRows(rows, baseline);
  const samples = normalizeBaseline(baseline);
  return [
    MARKER,
    ...(samples.length ? [`<!-- local-llm-ledger-baseline:${JSON.stringify(samples)} -->`] : []),
    "## 軽量LLMの結果の台帳",
    "",
    `累計（直近${MAX_ROWS}件まで）: ${summary}`,
    "",
    "「PR作成」は、マージを意味しない。マージとCIは、台帳の更新のたびにPRの現在状態を読み直す。",
    "未測定の値は、0として集計しない。実測値と推定範囲は、分けて表示する。",
    "",
    "### 集計（実測）",
    "",
    `- 成功率（PR作成）: ${percent(stats.successRate)}（${stats.succeeded}/${stats.total}件）`,
    `- 引き継ぎ率: ${percent(stats.handoffRate)}（${stats.handoffs}/${stats.total}件）`,
    `- PRマージ率: ${percent(stats.prMergeRate)}（マージ済み${stats.prMerged}/判定済み${stats.prMergedKnown}件、未測定${stats.prMergedUnmeasured}件）`,
    "- 1件あたり所要時間: " + meanDuration(stats) + `（測定${stats.durationMeasured}件、未測定${stats.durationUnmeasured}件）`,
    `- 引き継ぎ先のClaude利用費（実測）: ${usd(stats.handoffCostUsd)}（測定${stats.handoffCostMeasured}件、未測定${stats.handoffCostUnmeasured}件）`,
    `- 精緻化トークン（実測）: ${orUnmeasured(stats.refinementTokens)}（測定${stats.refinementMeasured}件、未測定${stats.refinementUnmeasured}件）`,
    "",
    "### 集計（推定）",
    "",
    `- 回避できたClaude利用費の推定範囲: ${usdRange(stats.avoidedRangeUsd)}（同じ種別の実測分布の四分位範囲、推定できた成功${stats.estimable}/${stats.succeeded}件）`,
    `- 純削減量の推定範囲: ${usdRange(stats.netRangeUsd)}${stats.partialEstimate ? "（部分推定。推定できない成功件、または未測定の引き継ぎ費がある）" : ""}`,
    "",
    "| 日付（UTC） | イシュー | 種別 | 結果段階 | 結果 | 所要時間 | PR | マージ | CI | 引き継ぎ | Claude実測 | 精緻化トークン | 詳細（段階と理由） | 実行 |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map(renderRow),
    "",
    "（実行のたびに、このコメントを、自動で更新する）",
  ].join("\n");
}

function findLedgerComment({ repo, issue, run }) {
  const jq = `.[] | select(.body | contains("${MARKER}")) | {id: .id, body: .body}`;
  const out = run("gh", ["api", "--paginate", `repos/${repo}/issues/${issue}/comments?per_page=100`, "--jq", jq]);
  const first = String(out ?? "").split("\n").find((line) => line.trim().startsWith("{"));
  return first ? JSON.parse(first) : null;
}

// PRのマージ有無とCI結果を読み直す。読めなければ、前の値（未測定を含む）のままにする
function refreshPrStates(rows, { repo, run }) {
  const targets = rows.filter((row) => row.prNumber !== null && (row.merged !== true || row.ci === null || row.ci === "pending"));
  for (const row of targets.slice(-MAX_REFRESH)) {
    try {
      const pr = JSON.parse(run("gh", ["api", `repos/${repo}/pulls/${row.prNumber}`, "--jq", "{merged: .merged, sha: .head.sha}"]));
      if (typeof pr.merged === "boolean") row.merged = pr.merged;
      if (!pr.sha) continue;
      const checks = JSON.parse(
        run("gh", ["api", `repos/${repo}/commits/${pr.sha}/check-runs?per_page=100`, "--jq", "[.check_runs[] | {status, conclusion}]"]),
      );
      if (!Array.isArray(checks) || checks.length === 0) continue;
      if (checks.some((check) => ["failure", "cancelled", "timed_out", "action_required"].includes(check.conclusion))) row.ci = "failure";
      else if (checks.some((check) => check.status !== "completed")) row.ci = "pending";
      else row.ci = "success";
    } catch {
      // 読めないPRは、未測定のまま次回に回す
    }
  }
  return rows;
}

// 台帳のコメントを、作る・更新する。戻り値: 更新後の行数
// baseline を渡すと基準分布を差し替える。渡さなければ、コメントに残した分布を引き継ぐ
function upsertLedger({ repo, issue = LEDGER_ISSUE, outcomes, runUrl, run, now = new Date(), baseline = null }) {
  if (outcomes.length === 0 || !runUrl) return 0;
  const existing = findLedgerComment({ repo, issue, run });
  const rows = refreshPrStates(mergeRows(parseRows(existing?.body), outcomes, { runUrl, date: now.toISOString().slice(0, 10) }), { repo, run });
  const body = renderLedger(rows, baseline === null ? parseBaseline(existing?.body) : baseline);
  if (existing) run("gh", ["api", "-X", "PATCH", `repos/${repo}/issues/comments/${existing.id}`, "-f", `body=${body}`]);
  else run("gh", ["api", "-X", "POST", `repos/${repo}/issues/${issue}/comments`, "-f", `body=${body}`]);
  return rows.length;
}

module.exports = {
  LEDGER_ISSUE,
  MARKER,
  UNMEASURED,
  detailFor,
  mergeRows,
  normalizeBaseline,
  parseBaseline,
  parseRows,
  refreshPrStates,
  renderLedger,
  summarizeRows,
  upsertLedger,
};
