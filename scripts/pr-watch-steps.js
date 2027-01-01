#!/usr/bin/env node
"use strict";

// 自動着手のPRのCIが失敗したとき、直しの前後にすること（#2137）。reusable-claude-pr-watch.yml が使う。
//   target:  見届ける対象のPRかを確かめる（Renovate・目印の無い人のPRは、対象にしない）
//   giveup:  直す回数を使い切った。人の判断（needs-human）に回す
//   prepare: 直しの直前に、状態を読み直す。直さないもの（インフラ起因・ブレーカーが開いている）を分け、直すなら、目印を付けてログを渡す
//   finish:  作業中の印を外す。直しが push されていなければ、人の判断に回す。待機中のイシューの拾い直しを起動する
//            Claudeの基盤の失敗（EVENT=infra）のときは、人の判断に回さず、直す回数にも数えない（サーキットブレーカー・#2223）
// 全チェックの判定は pr-watch-judge.js。承認・マージ・クローズは、しない。

const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const { createBreaker } = require("./claude-breaker.js");
const { FAILED, judge, marker } = require("./pr-watch-judge.js");
const { candidateFiles, candidateSection, packLogs } = require("./pr-watch-log.js");

// 自動着手のPRの作成者（claude-code-actionのアプリ）
const BATCH_AUTHOR = "claude[bot]";
const RUNNING_LABEL = "auto-running";
const LOG_LINES = 200;
// ログは、環境変数でactionへ渡る。1つの環境変数の上限（128KB）を超えないようにする
const LOG_MAX_BYTES = 60_000;
// 失敗の原因は、ログの終わりに出る。途中の再試行の記録を拾わないよう、終わりだけを見る
const INFRA_LINES = 50;

// 権限・ネットワーク・実行環境の失敗。コードを直しても、通らない。
// ECONNREFUSEDは、テスト対象のサーバーが起動しない失敗（コードの問題）でも出るため、含めない
const INFRA_PATTERNS = [
  /\b(ETIMEDOUT|ECONNRESET|EAI_AGAIN|ENETUNREACH)\b/,
  /Could not resolve host|Temporary failure in name resolution|TLS handshake timeout/i,
  /\b(502 Bad Gateway|503 Service Unavailable|504 Gateway Time-?out)\b/i,
  /runner has received a shutdown signal|lost communication with the server|hosted runner encountered an error/i,
  /No space left on device/i,
  /Resource not accessible by (integration|personal access token)|\bBad credentials\b/i,
  /API rate limit exceeded|secondary rate limit/i,
];

const lastLines = (log, count) => log.trimEnd().split("\n").slice(-count).join("\n");
const isInfraFailure = (log) => INFRA_PATTERNS.some((pattern) => pattern.test(lastLines(log, INFRA_LINES)));

function tailLog(log, maxBytes = LOG_MAX_BYTES) {
  // 色の指定（ANSIエスケープ）を除く
  // eslint-disable-next-line no-control-regex -- ANSIエスケープは、制御文字（ESC）で始まるため
  const text = lastLines(log.replace(/\u001b\[[0-9;]*[A-Za-z]/g, ""), LOG_LINES);
  const bytes = Buffer.from(text);
  if (bytes.length <= maxBytes) return text;
  // 文字の途中で切れた先頭の1文字は、除く
  return bytes.subarray(bytes.length - maxBytes).toString("utf8").replace(/^�+/, "");
}

function selectTarget({ pr, branch, headSha, prefix, watchLabel }) {
  if (!pr) return { watch: false, reason: `開いているPRがありません（ブランチ: ${branch}）` };
  const batch = branch.startsWith(prefix) && pr.user?.login === BATCH_AUTHOR;
  const labeled = pr.labels.some((label) => label.name === watchLabel);
  if (!batch && !labeled) return { watch: false, reason: `見届ける対象ではありません（PR #${pr.number}）` };
  if (pr.head.sha !== headSha) {
    return { watch: false, reason: `PR #${pr.number} に、新しいコミットがあります。そのCIの完了を待ちます` };
  }
  const issue = branch.startsWith(prefix) ? (/^(\d+)-/.exec(branch.slice(prefix.length))?.[1] ?? "") : "";
  return { watch: true, number: pr.number, issue, reason: `PR #${pr.number} を見届けます` };
}

// 本日（日本時間）の開始の時刻
function startOfDayJst(now) {
  const day = new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  return new Date(`${day}T00:00:00+09:00`);
}

function defaultGh(args) {
  return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}

function createSteps(env, gh = defaultGh, now = new Date()) {
  const repo = `repos/${env.REPO}`;
  const get = (path) => JSON.parse(gh(["api", `${repo}/${path}`]));
  // ページごとのJSONが、続けて出る。--slurpで、1つの配列にまとめる
  const getPages = (path) => JSON.parse(gh(["api", `${repo}/${path}`, "--paginate", "--slurp"]));
  const post = (path, ...fields) => gh(["api", "-X", "POST", `${repo}/${path}`, "--silent", ...fields.flatMap((f) => ["-f", f])]);
  const comment = (number, body) => post(`issues/${number}/comments`, `body=${body}`);
  const addLabel = (number, label) => post(`issues/${number}/labels`, `labels[]=${label}`);
  // PRのブランチは、この時点では取得前のため、APIで、ファイルの有無を確かめる
  const hasFile = (path) => {
    try {
      const url = `${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${headSha}`;
      return gh(["api", url, "--jq", ".type"]).trim() === "file";
    } catch {
      return false;
    }
  };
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

  const { NUMBER: number, ISSUE: issue, HEAD_SHA: headSha, RUN_URL: runUrl } = env;
  const maxAttempts = Number(env.MAX_ATTEMPTS || 2);

  // PRと元のイシューの両方に、needs-humanと理由を付ける。done=falseは、CIを再実行すれば、再び直せる
  function handoff(reason, { done = true } = {}) {
    const body = `${reason} 実行: ${runUrl}`;
    // 理由の無いラベルだけの変更をしないため、コメントを先に書く。書けなければ、ラベルも付けない（#2609）
    comment(number, done ? `${body}\n${marker("giveup", headSha)}` : body);
    addLabel(number, "needs-human");
    if (issue && attempt(() => comment(issue, `PR #${number} について、人の判断が要ります。${body}`))) {
      attempt(() => addLabel(issue, "needs-human"));
    }
    summary(`needs-human を付けました。${reason}`);
  }

  function readState() {
    const checkRuns = getPages(`commits/${headSha}/check-runs?per_page=100`).flatMap((page) => page.check_runs);
    // 目印は、このworkflowが書いたコメントだけを信じる。他人が目印を書いて、回数を狂わせるのを防ぐ
    const comments = getPages(`issues/${number}/comments?per_page=100`)
      .flat()
      .filter((c) => c.user?.login === "github-actions[bot]");
    return judge({ checkRuns, comments, headSha, maxAttempts });
  }

  function failedRuns() {
    const { workflow_runs: runs } = get(`actions/runs?head_sha=${headSha}&per_page=100`);
    return runs.filter((run) => FAILED.has(run.conclusion)).map((run) => {
      let log = "";
      attempt(() => {
        log = gh(["run", "view", String(run.id), "--repo", env.REPO, "--log-failed"]);
      });
      return { id: run.id, name: run.name, log };
    });
  }

  // 着手（reusable-claude-pickup.yml）と同じ数え方。PRに付けた auto-running も、1件に数える
  function countStarted() {
    const start = startOfDayJst(now);
    let total = 0;
    for (let page = 1; page <= 10; page += 1) {
      const events = get(`issues/events?per_page=100&page=${page}`);
      total += events.filter(
        (e) => e.event === "labeled" && e.label?.name === RUNNING_LABEL && new Date(e.created_at) >= start,
      ).length;
      if (events.length === 0 || new Date(events.at(-1).created_at) < start) break;
    }
    return total;
  }

  function target() {
    const owner = env.REPO.split("/")[0];
    const head = encodeURIComponent(`${owner}:${env.HEAD_BRANCH}`);
    const [pr] = get(`pulls?state=open&head=${head}&per_page=5`);
    const result = selectTarget({
      pr,
      branch: env.HEAD_BRANCH,
      headSha,
      prefix: env.BRANCH_PREFIX,
      watchLabel: env.WATCH_LABEL,
    });
    summary(result.reason);
    output({ watch: result.watch, number: result.number ?? "", issue: result.issue ?? "" });
  }

  function giveup() {
    handoff(
      `CIが失敗したままです（失敗: ${env.FAILED}）。自動で直す回数（上限 ${maxAttempts}回）を使い切りました。PRの画面で、失敗の内容を確認してください。`,
    );
  }

  function prepare() {
    const stop = (reason) => {
      if (reason) summary(reason);
      output({ action: "none" });
    };
    // 順番を待つあいだに、状態が変わることがある。読み直してから決める
    const pr = get(`pulls/${number}`);
    if (pr.state !== "open" || pr.head.sha !== headSha) return stop("PRが閉じたか、新しいコミットがあるため、直しません");
    const { state, failed, attempts, rerun } = readState();
    if (state !== "fix") return stop(`直す状態ではないため、何もしません（判定: ${state}）`);

    const names = failed.join(", ");
    const runs = failedRuns();
    if (runs.length > 0 && runs.every((run) => isInfraFailure(run.log))) {
      const cause = `CIが、権限・ネットワークなど、コード以外の原因で失敗しました（失敗: ${names}）。`;
      if (rerun) {
        handoff(`${cause}1回再実行しても、直りませんでした。`);
        return stop();
      }
      comment(number, `${cause}1回だけ、再実行します。実行: ${runUrl}\n${marker("rerun", headSha)}`);
      const started = runs.map((run) => attempt(() => post(`actions/runs/${run.id}/rerun-failed-jobs`)));
      if (started.includes(false)) {
        handoff(`${cause}再実行を始められませんでした（呼び出し側の権限に actions: write が要ります）。`);
        return stop();
      }
      return stop("インフラ起因の失敗のため、再実行しました");
    }

    // 基盤（利用枠・認証・障害）の失敗が続き、止めている間は、直さない。needs-human は付けない（再開後に、CIを再実行すると、見届ける）
    const breaker = createBreaker(env, gh, now).status();
    if (breaker.open) {
      const mark = `<!-- claude-breaker-wait:${headSha} -->`;
      const waiting = getPages(`issues/${number}/comments?per_page=100`)
        .flat()
        .some((c) => c.user?.login === "github-actions[bot]" && c.body?.includes(mark));
      if (!waiting) {
        comment(
          number,
          `CIが失敗しました（失敗: ${names}）。基盤（利用枠・認証・障害）の失敗が続いたため、${breaker.resumeJst}（日本時間）まで、自動の修正を止めています。早く再開するには、記録のイシュー（#${breaker.issue}）を閉じてください。再開したあと、失敗したCIを再実行すると、再び見届けます。\n${mark}`,
        );
      }
      return stop(`サーキットブレーカーが開いているため、直しません（${breaker.resumeJst} まで）`);
    }

    if (env.HAS_AUTH !== "true") {
      handoff(
        `CIが失敗しました（失敗: ${names}）。Claudeの認証情報（ANTHROPIC_API_KEY・CLAUDE_CODE_OAUTH_TOKEN）が未登録のため、自動で直せません。`,
      );
      return stop();
    }
    const limit = Number(env.DAILY_LIMIT);
    if (countStarted() >= limit) {
      handoff(
        `CIが失敗しました（失敗: ${names}）。本日（日本時間）の自動の作業が、上限（${limit}件）に達したため、直しません。明日以降に、失敗したCIの「Re-run failed jobs」を押すと、失敗が続いていれば、自動で直します。`,
        { done: false },
      );
      return stop();
    }

    comment(
      number,
      `CIが失敗しました（失敗: ${names}）。自動で直します（${attempts + 1}回目 / 上限 ${maxAttempts}回）。実行: ${runUrl}\n${marker("attempt", headSha)}`,
    );
    addLabel(number, RUNNING_LABEL);
    // 失敗の要点（テスト名・エラーの行と前後・末尾）だけを渡す。絞れないときは、従来の末尾200行（#2532）
    const { log, before, after } = packLogs(runs, LOG_MAX_BYTES, tailLog);
    // ログに出たパスから、関係しそうなファイルの候補を挙げて、Claudeが探す往復を減らす（#2553）
    const files = candidateFiles(runs.map((run) => run.log).join("\n"), { exists: hasFile });
    output({ action: "fix", failed: names, conflict: pr.mergeable_state === "dirty", log: log + candidateSection(files) });
    summary(`直します（${attempts + 1}回目 / 上限 ${maxAttempts}回）。ログ: 元 ${before} バイト → 渡した ${after} バイト`);
    if (files.length > 0) summary(`関係しそうなファイルの候補: ${files.length}件`);
  }

  // 基盤の失敗で、直しが動かなかったときは、直す回数に数えない。目印のコメントを消すと、CIの再実行で、再び見届ける
  function refundAttempt() {
    const mark = marker("attempt", headSha);
    const mine = getPages(`issues/${number}/comments?per_page=100`)
      .flat()
      .filter((c) => c.user?.login === "github-actions[bot]" && c.body?.includes(mark));
    mine.forEach((c) => attempt(() => gh(["api", "-X", "DELETE", `${repo}/issues/comments/${c.id}`, "--silent"])));
    summary("基盤の失敗のため、直せませんでした。直す回数には、数えません（記録と知らせは、サーキットブレーカーが行います）");
  }

  function finish() {
    if (env.ACTION === "none") return;
    attempt(() => gh(["api", "-X", "DELETE", `${repo}/issues/${number}/labels/${RUNNING_LABEL}`, "--silent"]));
    const pr = get(`pulls/${number}`);
    if (pr.head.sha !== headSha) {
      summary(`直しが push されました（${pr.head.sha.slice(0, 7)}）。そのCIの完了を、次の起動で見届けます`);
    } else if (pr.state === "open" && env.EVENT === "infra") {
      refundAttempt();
    } else if (pr.state === "open") {
      handoff(
        `CIの失敗を自動で直そうとしましたが、直しが push されませんでした（失敗: ${env.FAILED}。作業の結果: ${env.OUTCOME || "不明"}）。直せない理由が、PRのコメントにあれば、それを確認してください。`,
      );
    }
    // 直しのあいだに待機したイシューへ、進む（着手の後片付けと同じ連鎖）
    if (env.REPICK_WORKFLOW) {
      const branch = JSON.parse(gh(["api", repo])).default_branch;
      const started = attempt(() => post(`actions/workflows/${env.REPICK_WORKFLOW}/dispatches`, `ref=${branch}`));
      summary(started ? "拾い直しを起動しました" : "拾い直しを起動できませんでした（workflowが無い、または actions: write が無い）");
    }
  }

  return { target, giveup, prepare, finish };
}

if (require.main === module) {
  const steps = createSteps(process.env);
  const name = process.argv[2];
  if (!Object.hasOwn(steps, name)) {
    console.error(`使い方: pr-watch-steps.js <${Object.keys(steps).join("|")}>`);
    process.exit(1);
  }
  steps[name]();
}

module.exports = { createSteps, isInfraFailure, selectTarget, startOfDayJst, tailLog };
