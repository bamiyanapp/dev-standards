#!/usr/bin/env node
"use strict";

// 自動着手・自動修正の、サーキットブレーカー（#2223）。基盤（利用枠・認証・障害）の失敗が続いたら、翌月まで止める。
// reusable-claude-pickup.yml・reusable-claude-repick.yml・reusable-claude-pr-watch.yml が使う。
//   classify: Claudeの実行の結果を、ok・infra・unknown に分ける（EXECUTION_FILE・OUTCOME）
//   check:    ブレーカーが開いているかを、JSONで出す。再開の時刻を過ぎた記録は、閉じる
//   record:   結果（EVENT=ok|infra|unknown）を記録する。連続THRESHOLD回で開き、翌月1日0時（日本時間）まで止める
//
// 状態は、1つのイシュー（ラベル auto-breaker）の本文に持つ。開いているイシューがある間だけ、失敗の記録がある。
// - 失敗を記録中（まだ止めていない）: イシューは開いている。resumeAt は無い
// - 止めている:                       イシューは開いている。resumeAt が、未来の時刻
// - 正常 / 再開:                      イシューが無い（成功で閉じる。人が閉じても、再開する）
// 承認・マージは、しない。

const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");

const LABEL = "auto-breaker";
const TITLE = "自動処理が止まっています（基盤の失敗が続きました）";
const DEFAULT_THRESHOLD = 3;
const STATE_PATTERN = /<!-- claude-breaker:(\{[^\n]*\}) -->/;
const JST_MS = 9 * 3600_000;

const emptyState = () => ({ fails: 0, resumeAt: null, hold: false, firstFailAt: null, lastFailAt: null });

// ---- 結果の分類 ----

// 基盤の失敗の特徴: エラーで終わり、1ターン以下・費用0・モデルの利用が空（APIの呼び出しが、1回も通っていない）。
// 値が欠けているときは、基盤の失敗と言い切れないため、数えない（翌月まで止める判定を、誤らせない）
function isInfraSignature(result) {
  if (!result || typeof result !== "object" || result.is_error !== true) return false;
  if (typeof result.num_turns !== "number" || typeof result.total_cost_usd !== "number") return false;
  const usage = result.modelUsage;
  if (!usage || typeof usage !== "object" || Array.isArray(usage)) return false;
  return result.num_turns <= 1 && result.total_cost_usd === 0 && Object.keys(usage).length === 0;
}

const hasCounters = (result) =>
  typeof result.num_turns === "number" &&
  typeof result.total_cost_usd === "number" &&
  Boolean(result.modelUsage) &&
  typeof result.modelUsage === "object" &&
  !Array.isArray(result.modelUsage);

// outcome: claude-code-action の steps.<id>.outcome。entries: 実行の記録（JSONの配列）
// 戻り値: ok（APIは通った。作業の成否は問わない）／ infra（基盤の失敗）／ unknown（判断できない。数えない）
function classifyResult({ outcome, entries }) {
  if (outcome === "success") return "ok";
  if (outcome !== "failure") return "unknown";
  const results = Array.isArray(entries) ? entries.filter((entry) => entry && entry.type === "result") : [];
  const last = results.at(-1);
  if (!last) return "unknown";
  if (isInfraSignature(last)) return "infra";
  // 数字がそろっていて、基盤の失敗の特徴に当たらないなら、APIは通っている（作業の失敗）。数字が欠けているなら、判断しない
  return hasCounters(last) ? "ok" : "unknown";
}

// ---- 状態の遷移 ----

// hold（手動停止）が真なら、時刻によらず止め続け、記録のイシューを閉じるまで再開しない（#2397）
const isOpen = (state, now) => state.hold === true || (Boolean(state.resumeAt) && now < new Date(state.resumeAt));
const isExpired = (state, now) => state.hold !== true && Boolean(state.resumeAt) && now >= new Date(state.resumeAt);

// 翌月1日0時（日本時間）
function nextMonthStartJst(now) {
  const jst = new Date(now.getTime() + JST_MS);
  return new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth() + 1, 1) - JST_MS);
}

function formatJst(date) {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return "不明";
  const jst = new Date(time + JST_MS).toISOString();
  return `${jst.slice(0, 10)} ${jst.slice(11, 16)}`;
}

// 戻り値: { state, opened }。opened は、この呼び出しで、新しく止めたか
function reduce(state, event, now, threshold = DEFAULT_THRESHOLD) {
  // 手動停止中は、成功でも自動では解かない（記録のイシューを閉じるまで止める）
  if (state.hold === true) return { state: { ...emptyState(), ...state }, opened: false };
  if (event === "ok") return { state: emptyState(), opened: false };
  // 再開の時刻を過ぎたら、新しく数え直す
  const current = isExpired(state, now) ? emptyState() : { ...emptyState(), ...state };
  if (event !== "infra") return { state: current, opened: false };

  const next = {
    fails: current.fails + 1,
    resumeAt: current.resumeAt,
    hold: current.hold === true,
    firstFailAt: current.firstFailAt ?? now.toISOString(),
    lastFailAt: now.toISOString(),
  };
  const wasOpen = isOpen(current, now);
  if (!wasOpen && next.fails >= threshold) next.resumeAt = nextMonthStartJst(now).toISOString();
  return { state: next, opened: !wasOpen && Boolean(next.resumeAt) };
}

// ---- 原因（ping の結果）の整え方（#2662） ----

const CAUSE_MAX = 400;

// 記録は公開される。トークン・Bearerの値・メールアドレスを、単語単位で伏せ、400文字までにする。
// 本文のコードブロックを壊さないよう、バッククォートは、アポストロフィにする
// （claude-infra-cause.js の redact と同じ。workflowの sparse-checkout を増やさないよう、ここにも置く）
function sanitizeCause(text) {
  let afterBearer = false;
  const words = String(text ?? "")
    .split(/(\s+)/)
    .map((word) => {
      const secret = word.trim() !== "" && (afterBearer || word.includes("sk-ant-") || word.includes("@"));
      if (word.trim() !== "") afterBearer = word.toLowerCase() === "bearer";
      return secret ? "[伏せました]" : word;
    });
  return words.join("").replaceAll("`", "'").trim().slice(0, CAUSE_MAX);
}

// ---- イシューの本文 ----

function parseState(body) {
  const match = STATE_PATTERN.exec(String(body ?? ""));
  if (!match) return null;
  try {
    const value = JSON.parse(match[1]);
    const validTime = (time) => time == null || (typeof time === "string" && !Number.isNaN(new Date(time).getTime()));
    if (!Number.isInteger(value.fails) || value.fails < 0 || !validTime(value.resumeAt)) return null;
    if (value.hold !== undefined && typeof value.hold !== "boolean") return null;
    return { ...emptyState(), ...value };
  } catch {
    return null;
  }
}

function renderBody(state, now, threshold, { cause = "", hint = "" } = {}) {
  const lines = [];
  if (state.hold === true) {
    lines.push(
      "## 状態: 止まっています（手動停止）",
      "",
      "- 再開の予定: **ありません**。月を跨いでも、自動では再開しません",
      "- 理由: 手動で止めています。準備が完成するまで、自動の着手と、自動の修正は、動きません",
      "",
      "## 再開する方法（スマホでできます）",
      "",
      "**このイシューを閉じる**。閉じると、すぐに再開します。",
      "",
      "待機中のイシューは、再開すると、重要度の高い順に、自動で着手されます。",
    );
  } else if (isOpen(state, now)) {
    lines.push(
      "## 状態: 止まっています",
      "",
      `- 再開の予定: **${formatJst(state.resumeAt)}**（日本時間）。それまで、自動の着手と、自動の修正は、動きません`,
      `- 理由: 基盤（利用枠・認証・障害）の失敗が、連続 ${state.fails} 回、続きました。作業の中身は、1度も動いていません（ターン数1以下・費用0）`,
      `- 最初の失敗: ${formatJst(state.firstFailAt)} / 最後の失敗: ${formatJst(state.lastFailAt)}（日本時間）`,
      "",
      "## 再開する方法（スマホでできます）",
      "",
      "1. Claude の使用状況の画面で、利用枠が戻っているかを確かめる",
      "2. 戻っていれば、**このイシューを閉じる**。閉じると、すぐに再開する",
      "3. 閉じないときは、再開の予定の時刻に、自動で再開する",
      "",
      "待機中のイシューは、再開すると、重要度の高い順に、自動で着手されます。",
    );
  } else {
    lines.push(
      "## 状態: 失敗を記録中です（まだ止めていません）",
      "",
      `- 基盤の失敗が、連続 ${state.fails} 回です。${threshold} 回に達すると、翌月1日まで、自動の着手を止めます`,
      "- 成功すると、この記録は、自動で閉じます。人が閉じても、記録は消えます",
    );
  }
  if (cause && state.hold !== true) {
    lines.push("", "## 原因（同じ認証で ping を試した結果）", "", "```", cause, "```");
    if (hint) lines.push("", hint);
  }
  lines.push(
    "",
    "---",
    "_このイシューは、自動処理（サーキットブレーカー）が管理しています。本文の下の目印は、消さないでください。_",
    `<!-- claude-breaker:${JSON.stringify(state)} -->`,
  );
  return lines.join("\n");
}

// ---- GitHubとの入出力 ----

// 読めないファイルは、null（結果を判断できない）として扱う
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function defaultGh(args) {
  return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}

function createBreaker(env, gh = defaultGh, now = new Date()) {
  const repo = `repos/${env.REPO}`;
  const threshold = Number.isInteger(Number(env.THRESHOLD)) && Number(env.THRESHOLD) >= 1 ? Number(env.THRESHOLD) : DEFAULT_THRESHOLD;
  const get = (path) => JSON.parse(gh(["api", `${repo}/${path}`]));
  const send = (method, path, ...fields) =>
    gh(["api", "-X", method, `${repo}/${path}`, "--silent", ...fields.flatMap((field) => ["-f", field])]);
  const attempt = (action) => {
    try {
      action();
      return true;
    } catch (error) {
      console.log(`::warning::${String(error.stderr || error.message).trim().split("\n")[0]}`);
      return false;
    }
  };
  const output = (values) => {
    if (!env.GITHUB_OUTPUT) return;
    const text = Object.entries(values).map(([key, value]) => {
      const delimiter = `EOF_${randomUUID()}`;
      return `${key}<<${delimiter}\n${value}\n${delimiter}\n`;
    });
    fs.appendFileSync(env.GITHUB_OUTPUT, text.join(""));
  };
  const summary = (line) => {
    console.log(line);
    if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `${line}\n`);
  };
  const comment = (number, body) => send("POST", `issues/${number}/comments`, `body=${body}`);

  // 開いている記録のイシュー。複数あれば、いちばん古いものを使う
  function readIssue() {
    const issues = get(`issues?state=open&labels=${LABEL}&per_page=10`)
      .filter((issue) => !issue.pull_request)
      .sort((a, b) => a.number - b.number);
    const issue = issues[0] ?? null;
    return { issue, state: (issue && parseState(issue.body)) || emptyState() };
  }

  function status() {
    const { issue, state } = readIssue();
    const open = Boolean(issue) && isOpen(state, now);
    let resumeJst = "";
    if (state.hold === true) resumeJst = "手動停止（再開予定なし）";
    else if (open) resumeJst = formatJst(state.resumeAt);
    return {
      open,
      issue: issue?.number ?? null,
      fails: state.fails,
      resumeAt: open ? state.resumeAt : null,
      hold: state.hold === true,
      resumeJst,
      expired: Boolean(issue) && isExpired(state, now),
    };
  }

  function closeIssue(number, body) {
    comment(number, body);
    send("PATCH", `issues/${number}`, "state=closed", "state_reason=completed");
  }

  function check() {
    const result = status();
    // 再開の時刻を過ぎた記録は、閉じる。書き込みの権限が無い呼び出しでは、失敗しても、そのままにする
    if (result.expired) attempt(() => closeIssue(result.issue, "再開の時刻になったため、この記録を閉じました。自動の着手と、自動の修正を、再開します。"));
    console.log(JSON.stringify(result));
    output({ open: result.open, resume_jst: result.resumeJst, issue: result.issue ?? "" });
    return result;
  }

  // 失敗を記録した作業（イシューかPR）へ、状況を書く。投稿した人を、記録のイシューの担当にして、通知が届くようにする
  function notify(target, trackingNumber, state, opened) {
    const link = trackingNumber ? `#${trackingNumber}` : "記録のイシュー";
    const base = `基盤（利用枠・認証・障害）の失敗でした。作業の中身は、動いていません（実行: ${env.RUN_URL ?? "不明"}）。`;
    let body;
    if (isOpen(state, now)) {
      body = `${base}連続 ${state.fails} 回の失敗のため、**${formatJst(state.resumeAt)}（日本時間）まで、自動の着手と修正を止めました**。${opened ? "" : "（すでに止めています）"}早く再開するには、${link} を閉じてください。`;
    } else {
      body = `${base}連続 ${state.fails} 回目です（${threshold} 回で、翌月まで止めます）。人の判断は、要りません。まもなく、自動で、もう一度試します。`;
    }
    const { text, hint } = causeOf();
    if (text) body = [body, `\n原因: ${text.split("\n")[0]}`, hint].filter(Boolean).join("\n");
    if (target) attempt(() => comment(target, body));
  }

  // 呼び出し側が渡した原因（ping の結果）。基盤の失敗のときだけ使う。伏せ字と長さの制限をかける
  function causeOf() {
    if (env.EVENT !== "infra") return { text: "", hint: "" };
    return { text: sanitizeCause(env.CAUSE), hint: sanitizeCause(env.HINT) };
  }

  // 記録のイシューを、作る（無いとき）か、更新する（あるとき）。イシューの番号を返す
  function writeIssue(issue, next) {
    const cause = causeOf();
    const body = renderBody(next, now, threshold, { cause: cause.text, hint: cause.hint });
    if (issue) {
      send("PATCH", `issues/${issue.number}`, `body=${body}`);
      return issue.number;
    }
    attempt(() => send("POST", "labels", `name=${LABEL}`, "color=B60205", "description=基盤の失敗の記録。開いている間は、自動処理が止まっている（サーキットブレーカー）"));
    return JSON.parse(gh(["api", "-X", "POST", `${repo}/issues`, "-f", `title=${TITLE}`, "-f", `body=${body}`, "-f", `labels[]=${LABEL}`])).number;
  }

  // 止めたことを、記録のイシューに書き、失敗した作業の投稿者を、担当にする（通知が届く。ボットは、担当にできないため飛ばす）
  function announceStop(tracking, next) {
    attempt(() => comment(tracking, `基盤の失敗が、連続 ${next.fails} 回、続いたため、**${formatJst(next.resumeAt)}（日本時間）まで、自動の着手と修正を止めました**。\n\n早く再開するには、このイシューを閉じてください。実行: ${env.RUN_URL ?? "不明"}`));
    if (!env.TARGET) return;
    attempt(() => {
      const author = get(`issues/${env.TARGET}`).user?.login;
      if (author && !author.endsWith("[bot]")) send("POST", `issues/${tracking}/assignees`, `assignees[]=${author}`);
    });
  }

  function record() {
    const event = env.EVENT;
    if (!["ok", "infra", "unknown"].includes(event)) {
      throw new Error(`EVENT は ok・infra・unknown のどれかです（受け取った値: ${event ?? "未設定"}）`);
    }
    const { issue, state } = readIssue();
    const { state: next, opened } = reduce(state, event, now, threshold);

    if (next.fails === 0 && !next.resumeAt && next.hold !== true) {
      if (issue && event === "ok") {
        attempt(() => closeIssue(issue.number, "基盤の呼び出しが成功したため、失敗の記録を閉じました。"));
        summary(`失敗の記録（#${issue.number}）を閉じました`);
      }
      return { event, opened: false, state: next };
    }
    if (event === "unknown") {
      summary("結果を判断できなかったため、記録は、変えません");
      return { event, opened: false, state: next };
    }

    const tracking = writeIssue(issue, next);
    let summaryText = `基盤の失敗を記録しました（連続 ${next.fails} 回 / ${threshold} 回）`;
    if (next.hold === true) summaryText = "手動停止中です（記録のイシューを閉じるまで再開しません）";
    else if (isOpen(next, now)) summaryText = `サーキットブレーカーが開いています（${formatJst(next.resumeAt)} まで）`;
    summary(summaryText);
    if (opened) announceStop(tracking, next);
    if (event === "infra") notify(env.TARGET, tracking, next, opened);
    return { event, opened, state: next, tracking };
  }

  function classify() {
    const event = classifyResult({ outcome: env.OUTCOME, entries: readJson(env.EXECUTION_FILE) });
    output({ event });
    summary(`Claudeの実行の結果の分類: ${event}（outcome=${env.OUTCOME || "不明"}）`);
    return event;
  }

  return { check, record, classify, status };
}

if (require.main === module) {
  const breaker = createBreaker(process.env);
  const name = process.argv[2];
  if (!Object.hasOwn(breaker, name) || name === "status") {
    console.error("使い方: claude-breaker.js <check|record|classify>");
    process.exit(1);
  }
  breaker[name]();
}

module.exports = {
  LABEL,
  DEFAULT_THRESHOLD,
  classifyResult,
  createBreaker,
  formatJst,
  isInfraSignature,
  isOpen,
  nextMonthStartJst,
  parseState,
  reduce,
  renderBody,
};
