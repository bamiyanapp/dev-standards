#!/usr/bin/env node
"use strict";

// dev-standards#1959。GitHub Actionsの実行ログに、秘密情報・識別子の形の値が出ていないかを点検する。
// APIの応答で返ってきた値は、::add-mask::で登録されないため、そのままログに残る。コードを読むだけでは
// 気づけないため、実際のログを調べる。
//
// ワークフローごとに、直近N本の成功した実行のジョブログを読み、一致の件数と位置（ワークフロー・ジョブ・行番号）
// だけを出す。このスクリプトの出力先も公開ページのため、一致した値と、ログの行そのものは、出さない。
//
// 使い方: GITHUB_TOKEN=... node scripts/actions-log-scan.js <owner/repo> [ワークフローごとの本数（既定1）]
// 一致があっても、終了コードは0にする（誤検知がありうるため）。1件も読めなかったときは、1にする
// （「一致なし」と「確認できなかった」を、区別するため）。

const fs = require("node:fs");
const { SECRET_VALUE_PATTERNS, countSecretValues, maskSecretValues } = require("./secret-value-patterns.js");

// GITHUB_TOKENのAPIの上限（1リポジトリ・1時間に1000回）に収めるための上限
const MAX_RUNS = 5;
const MAX_LINES_SHOWN = 10;
// 色付けの制御文字。直後の値と単語の境界がつながり、検索から漏れるため、先に取り除く
const ANSI_ESCAPE = new RegExp(String.raw`\u001b\[[0-9;?]*[A-Za-z]`, "g");

function parseRunCount(value) {
  const text = String(value ?? "").trim() || "1";
  const count = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!(count >= 1 && count <= MAX_RUNS)) throw new Error(`本数は、1〜${MAX_RUNS}の整数で指定してください`);
  return count;
}

// ログを調べ、値の形ごとの件数と行番号を返す
function scanLog(text) {
  const found = new Map();
  text.split("\n").forEach((line, index) => {
    for (const [id, count] of Object.entries(countSecretValues(line.replace(ANSI_ESCAPE, "")))) {
      const entry = found.get(id) ?? { id, count: 0, lines: [] };
      entry.count += count;
      entry.lines.push(index + 1);
      found.set(id, entry);
    }
  });
  return [...found.values()];
}

function createClient({ fetchImpl, token }) {
  const request = (path) =>
    fetchImpl(`https://api.github.com${path}`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  const getJson = async (path) => {
    const res = await request(path);
    if (!res.ok) throw new Error(`GET ${path} -> HTTP ${res.status}`);
    return res.json();
  };
  return {
    getJson,
    async getAll(path, key) {
      const items = [];
      for (let page = 1; ; page++) {
        const batch = (await getJson(`${path}?per_page=100&page=${page}`))[key] ?? [];
        items.push(...batch);
        if (batch.length < 100) return items;
      }
    },
    // ログは、署名つきURLへ転送される。例外の文言にURLが入りうるため、理由は固定の文にする
    async getLog(path) {
      try {
        const res = await request(path);
        return res.ok ? { text: await res.text() } : { unreadable: `HTTP ${res.status}` };
      } catch {
        return { unreadable: "通信エラー" };
      }
    },
  };
}

// 1つのジョブのログを調べ、結果をresultへ足す
async function scanJob(client, base, { job, where }, result) {
  const log = await client.getLog(`${base}/jobs/${job.id}/logs`);
  if (log.unreadable) {
    result.unreadable.push({ ...where, reason: log.unreadable });
    return;
  }
  result.scannedJobs++;
  for (const found of scanLog(log.text)) result.findings.push({ ...where, ...found });
}

async function scanRepository(repo, { runCount, fetchImpl, token }) {
  const client = createClient({ fetchImpl, token });
  const base = `/repos/${repo}/actions`;
  const result = { repo, runCount, workflows: 0, scannedJobs: 0, findings: [], unreadable: [] };
  for (const workflow of await client.getAll(`${base}/workflows`, "workflows")) {
    const { workflow_runs: runs = [] } = await client.getJson(`${base}/workflows/${workflow.id}/runs?status=success&per_page=${runCount}`);
    if (runs.length > 0) result.workflows++;
    for (const run of runs) {
      for (const job of await client.getAll(`${base}/runs/${run.id}/jobs`, "jobs")) {
        if (job.conclusion === "skipped") continue; // 動いていないジョブに、ログは無い
        const where = { workflow: workflow.name, job: job.name, url: `https://github.com/${repo}/actions/runs/${run.id}/job/${job.id}` };
        await scanJob(client, base, { job, where }, result);
      }
    }
  }
  return result;
}

// ジョブ名には、matrixの値が入る。値の形に当たる部分を伏せ、表とリンクを壊す文字を無害にする
function cell(text) {
  return maskSecretValues(String(text))
    .replace(/[\r\n]+/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/[\\|[\]`*_]/g, "\\$&");
}

function formatLines(lines) {
  const shown = lines.slice(0, MAX_LINES_SHOWN).join(", ");
  return lines.length > MAX_LINES_SHOWN ? `${shown} ほか${lines.length - MAX_LINES_SHOWN}行` : shown;
}

function totalCount(result) {
  return result.findings.reduce((sum, f) => sum + f.count, 0);
}

function render(result) {
  const labels = Object.fromEntries(SECRET_VALUE_PATTERNS.map((p) => [p.id, p.label]));
  const lines = [
    "## 実行ログの点検（秘密情報・識別子の形）",
    "",
    `- 対象: ${result.repo}の、ワークフローごとに直近${result.runCount}本の成功した実行（${result.workflows}ワークフロー・${result.scannedJobs}ジョブ）`,
    `- 一致: ${totalCount(result)}件`,
    `- 読めなかったジョブ: ${result.unreadable.length}件`,
    "",
  ];
  if (result.scannedJobs === 0) lines.push("⚠ ログを1件も読めなかった。「一致なし」ではなく、確認できていない。");
  else if (result.findings.length === 0) lines.push("✅ 読めたログに、一致は無かった。");
  else {
    lines.push("| ワークフロー | ジョブ | 値の形 | 件数 | 行番号 |", "|---|---|---|---|---|");
    for (const f of result.findings) {
      lines.push(`| ${cell(f.workflow)} | [${cell(f.job)}](${f.url}) | ${labels[f.id]} | ${f.count} | ${formatLines(f.lines)} |`);
    }
    lines.push(
      "",
      "一致した値は、ここには出さない。行番号は、ジョブの画面の「View raw logs」で開くログの行である。",
      "形だけの検索のため、誤検知がある。本物の秘密情報であれば、先に失効・再発行し、そのあとで出力を直す。",
    );
  }
  if (result.unreadable.length > 0) {
    lines.push("", "### 読めなかったジョブ", "", "| ワークフロー | ジョブ | 理由 |", "|---|---|---|");
    for (const u of result.unreadable) lines.push(`| ${cell(u.workflow)} | [${cell(u.job)}](${u.url}) | ${u.reason} |`);
  }
  return `${lines.join("\n")}\n`;
}

async function main([repo, runs]) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "")) throw new Error("対象のリポジトリを、owner/repoの形で指定してください");
  const result = await scanRepository(repo, { runCount: parseRunCount(runs), fetchImpl: fetch, token: process.env.GITHUB_TOKEN });
  const markdown = render(result);
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  if (result.findings.length > 0) console.log(`::warning::実行ログに、秘密情報・識別子の形の値が${totalCount(result)}件あります。Job Summaryで位置を確認してください`);
  if (result.unreadable.length > 0) console.log(`::warning::${result.unreadable.length}件のジョブのログを読めませんでした`);
  if (result.scannedJobs === 0) process.exitCode = 1;
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`::error::${error.message}`);
    process.exit(1);
  });
}

module.exports = { parseRunCount, scanLog, scanRepository, render };
