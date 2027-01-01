#!/usr/bin/env node
"use strict";

// 基盤（利用枠・認証・障害）の失敗の原因を、同じ認証の最小の依頼（ping）で調べ、短く整える（#2662）。
// 着手・CI失敗の自動修正は、基盤の失敗では、「Claude encountered an error after 1s」としか残らない。
// actionは、セキュリティのため、エラーの文面を隠すためである。
// 失敗したときだけ呼ぶ（成功した実行では、ping の費用を増やさない）。
//
// 使い方（workflowから）:
//   node claude-infra-cause.js    claudeコマンドで ping を送り、結果を出力 cause（先頭400文字）・hint（案内1行）へ書く
// トークンは、どこにも出さない。出力は、伏せ字にしてから書く。失敗しても、終了コードは 0 にする（原因の調査で、workflowを止めない）。

const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const { spawnSync } = require("node:child_process");

const MAX_LENGTH = 400;
const MASK = "[伏せました]";

// トークン・Bearerの値・メールアドレスを、伏せる。公開リポジトリの記録に、書くためである。
// 単語（空白で区切った部分）単位で、伏せる。正規表現の後戻り（super-linear）を避けるため
function redact(text) {
  let afterBearer = false;
  return String(text ?? "")
    .split(/(\s+)/)
    .map((word) => {
      if (word.trim() === "") return word;
      const secret = afterBearer || word.includes("sk-ant-") || word.includes("@");
      afterBearer = word.toLowerCase() === "bearer";
      return secret ? MASK : word;
    })
    .join("");
}

// claude の JSON 出力（配列か、1つのオブジェクト）から、結果の文面を取り出す。読めなければ、そのまま使う
function summarizePing({ stdout, stderr }) {
  const raw = String(stdout ?? "").slice(0, 20000);
  const err = String(stderr ?? "").trim();
  let body = raw.trim();
  try {
    const parsed = JSON.parse(raw);
    const last = Array.isArray(parsed) ? parsed[parsed.length - 1] : parsed;
    body = `result: ${last?.result} / subtype: ${last?.subtype} / is_error: ${last?.is_error}`;
  } catch {
    // JSON でない出力は、そのまま使う
  }
  let text = redact(body).slice(0, MAX_LENGTH);
  if (err) text += `\n[stderr] ${redact(err).slice(0, 300)}`;
  return text.trim() === "" ? "出力がありません（claude が、何も返しませんでした）" : text;
}

// 原因の文面から、次にすることを1行で返す。分からないときは、空文字（案内を出さない）
function describeCause(cause) {
  const text = String(cause ?? "");
  if (/spend limit|usage limit|hit your .*limit|rate limit/i.test(text)) {
    return "個人の利用上限に達しています。Claude の管理画面（claude.ai/admin-settings/usage）で上限を上げるか、月の切り替えを待ってください。";
  }
  if (/invalid bearer|invalid api key|authentication|not logged in|\/login|expired|unauthorized|401/i.test(text)) {
    return "認証が無効です。トークン（CLAUDE_CODE_OAUTH_TOKEN）を、登録し直してください。";
  }
  return "";
}

// claude コマンドで ping を送る。claudeが見つからない・実行できないときも、例外にせず、原因を文面にする
function runPing({ bin, exec = spawnSync, env = process.env } = {}) {
  if (!bin) return { cause: "claudeコマンドが見つかりません", hint: "" };
  const result = exec(bin, ["-p", "ping", "--max-turns", "1", "--output-format", "json"], {
    env,
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 1024 * 1024,
  });
  if (result.error) {
    const reason = /ETIMEDOUT/.test(String(result.error.message)) ? "時間切れ（60秒）" : String(result.error.message);
    return { cause: redact(`claudeの実行に失敗しました: ${reason}`).slice(0, MAX_LENGTH), hint: "" };
  }
  const cause = summarizePing({ stdout: result.stdout, stderr: result.stderr });
  return { cause, hint: describeCause(cause) };
}

function findClaude(env = process.env) {
  const home = env.HOME ? `${env.HOME}/.local/bin/claude` : "";
  if (home && fs.existsSync(home)) return home;
  const found = spawnSync("sh", ["-c", "command -v claude"], { encoding: "utf8" });
  return found.status === 0 ? found.stdout.trim() : "";
}

function writeOutput(values, env = process.env) {
  if (!env.GITHUB_OUTPUT) return;
  const text = Object.entries(values).map(([key, value]) => {
    const delimiter = `EOF_${randomUUID()}`;
    return `${key}<<${delimiter}\n${value}\n${delimiter}\n`;
  });
  fs.appendFileSync(env.GITHUB_OUTPUT, text.join(""));
}

function main(env = process.env) {
  const { cause, hint } = runPing({ bin: findClaude(env), env });
  // Job Summary は API から読めない。同じ内容を、注釈（annotation）とログにも出す
  const oneLine = cause.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  console.log(`::warning title=基盤の失敗の原因（ping の結果）::${oneLine}`);
  console.log(cause);
  if (hint) console.log(hint);
  if (env.GITHUB_STEP_SUMMARY) {
    const lines = ["## 基盤の失敗の原因", "", "同じ認証で、最小の依頼（ping）を試した結果（先頭400文字）:", "", "```", cause, "```"];
    if (hint) lines.push("", hint);
    fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
  }
  writeOutput({ cause, hint }, env);
}

if (require.main === module) main();

module.exports = { MAX_LENGTH, describeCause, findClaude, redact, runPing, summarizePing };
