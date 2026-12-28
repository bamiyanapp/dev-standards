"use strict";

// 軽量LLMの結果の台帳（#2501）。実行のたびに、1つのコメントを更新する。
// 新しいイシューやPRは、増やさない。件数は、コメントの表から数え直す（別の保存先は、持たない）。
// 「PR作成」は、マージを意味しない。マージされたかは、ラベル local-llm-pr のPR一覧で見る。

const MARKER = "<!-- local-llm-ledger -->";
const LEDGER_ISSUE = 2501;
const MAX_ROWS = 200;
const OUTCOME_LABELS = {
  pr: "PR作成",
  handoff: "引き継ぎ",
  blocked: "保留（needs-human）",
  "no-change": "変更なし",
  "no-data": "データなし",
  error: "失敗",
};
const ROW = /^\| (\d{4}-\d{2}-\d{2}) \| #(\d+) \| ([^|]+) \| ([^|]*) \| \[実行\]\(([^)]*)\) \|$/;

function parseRows(body) {
  return String(body ?? "")
    .split("\n")
    .map((line) => ROW.exec(line))
    .filter(Boolean)
    .map((m) => ({ date: m[1], issue: Number(m[2]), outcome: m[3].trim(), link: m[4].trim(), run: m[5] }));
}

// 同じ実行・同じイシューの行は、足さない（再実行・再送で、二重に数えない）
function mergeRows(rows, outcomes, { runUrl, date }) {
  const seen = new Set(rows.map((row) => `${row.run}#${row.issue}`));
  const added = outcomes
    .filter((item) => !seen.has(`${runUrl}#${item.number}`))
    .map((item) => ({
      date,
      issue: item.number,
      outcome: OUTCOME_LABELS[item.outcome] ?? item.outcome,
      link: item.url || "-",
      run: runUrl,
    }));
  return [...rows, ...added].slice(-MAX_ROWS);
}

function renderLedger(rows) {
  const counts = new Map();
  for (const row of rows) counts.set(row.outcome, (counts.get(row.outcome) ?? 0) + 1);
  const summary = [...counts].map(([name, count]) => `${name} ${count}`).join(" / ") || "まだ、実行がありません";
  return [
    MARKER,
    "## 軽量LLMの結果の台帳",
    "",
    `累計（直近${MAX_ROWS}件まで）: ${summary}`,
    "",
    "「PR作成」は、マージを意味しない。マージされたかは、ラベル `local-llm-pr` のPR一覧で見る。",
    "",
    "| 日付（UTC） | イシュー | 結果 | PR | 実行 |",
    "|---|---|---|---|---|",
    ...rows.map((row) => `| ${row.date} | #${row.issue} | ${row.outcome} | ${row.link} | [実行](${row.run}) |`),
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

// 台帳のコメントを、作る・更新する。戻り値: 更新後の行数
function upsertLedger({ repo, issue = LEDGER_ISSUE, outcomes, runUrl, run, now = new Date() }) {
  if (outcomes.length === 0 || !runUrl) return 0;
  const existing = findLedgerComment({ repo, issue, run });
  const rows = mergeRows(parseRows(existing?.body), outcomes, { runUrl, date: now.toISOString().slice(0, 10) });
  const body = renderLedger(rows);
  if (existing) run("gh", ["api", "-X", "PATCH", `repos/${repo}/issues/comments/${existing.id}`, "-f", `body=${body}`]);
  else run("gh", ["api", "-X", "POST", `repos/${repo}/issues/${issue}/comments`, "-f", `body=${body}`]);
  return rows.length;
}

module.exports = { LEDGER_ISSUE, MARKER, mergeRows, parseRows, renderLedger, upsertLedger };
