"use strict";

const fs = require("node:fs");

// issue #982。`lhci autorun`の標準出力はそのままだと英語の生ログであり、
// ヘルスチェック・ビルドログ・Lighthouse実行結果・assertion結果が混在するため、
// どこが成功・失敗でどこが単なる警告かをスマートフォンのPR画面で一目で把握しづらい。
// 標準出力のテキスト解析のみで（スコア数値自体は対象外、検討事項として将来拡張）
// 日本語の要約を組み立てる。lhciのバージョン依存でフォーマットが変わり得るため、
// 想定した行が見つからない場合はその項目を「不明」として扱い、パース全体を
// 失敗させない（安全側）

// ログ全体から全体の成否を判定する。`Assertion failed`があれば失敗、
// 無く`Done running autorun.`があれば成功、どちらも無ければ不明（null）とする
function detectOverallSuccess(log) {
  if (/Assertion failed/.test(log)) return false;
  if (/Done running autorun\.?/.test(log)) return true;
  return null;
}

// ヘルスチェック（`✅`/`⚠️`/`✘`で始まる行）を集計する
function parseHealthcheck(log) {
  const lines = log.split("\n").filter((l) => /^(✅|⚠️|✘)/.test(l.trim()));
  if (lines.length === 0) return null;
  const failed = lines.filter((l) => l.trim().startsWith("✘"));
  const warned = lines.filter((l) => l.trim().startsWith("⚠️"));
  return { total: lines.length, failed: failed.length, warned: warned.length };
}

// サーバー起動を検知する。`lhci autorun`は、起動待機がタイムアウトせず
// 成功した場合、診断用の「Server Output:」ブロック自体を標準出力へ
// ダンプしない（タイムアウト発生時のみ出力される仕様）。そのため
// タイムアウトしなかった正常系では`Local`という文字列自体がログに
// 一切現れず、`Local`の有無だけでは判定できない（dev-standards#1022）。
// タイムアウト警告が無く`Running Lighthouse`まで到達していれば、
// その事実自体が起動成功の証拠である
//
// タイムアウト警告が出た場合でも、その後に実際の`Local:`行
// （vite preview等のURL表示）が見つかれば起動成功とみなす。Viteの
// カラー出力では「Local」と「:」の間にANSIエスケープシーケンスが
// 挟まり、"Local:"が連続した文字列として出力中に一度も現れないため、
// `:`を挟まず行内で後続のhttpへ到達するかどうかで判定する（karuta#1723/#1724で
// 実際に踏んだ落とし穴。dev-standards#1017参照）
function detectServerStarted(log) {
  const timedOut = /Timed out waiting for the server to start listening/.test(log);

  if (!timedOut) {
    // タイムアウトしていなければ、Running Lighthouseへ到達していること自体が
    // 起動成功の証拠になる（Server Outputブロックがダンプされないため、
    // Local文字列はそもそも出力に現れない）
    if (/Running Lighthouse \d+ time\(s\)/.test(log)) {
      return { started: true, timedOutWarningOnly: false };
    }
    return { started: null, timedOutWarningOnly: false };
  }

  const started = /Local[^\n]*?http/.test(log);
  if (started) return { started: true, timedOutWarningOnly: true };
  return { started: false, timedOutWarningOnly: false };
}

// `Running Lighthouse N time(s) on <URL>`を抽出する
function parseRunCount(log) {
  const match = log.match(/Running Lighthouse (\d+) time\(s\) on (\S+)/);
  if (!match) return null;
  return { count: Number(match[1]), url: match[2] };
}

// assertion失敗行（`✘`で始まる行のうち、ヘルスチェック行を除いたもの）を集める。
// ヘルスチェック自体の失敗と区別するため、`Checking assertions`以降のみを対象にする
function parseAssertionFailures(log) {
  const idx = log.indexOf("Checking assertions");
  if (idx === -1) return [];
  const assertionSection = log.slice(idx);
  return assertionSection
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("✘"));
}

function describeOverall(overallSuccess) {
  if (overallSuccess === true) return "✅ Lighthouse CIは正常に完了しました。";
  if (overallSuccess === false) return "❌ Lighthouse CIでassertion（スコアしきい値等）の失敗を検知しました。";
  return "⚠️ Lighthouse CIの実行結果を判定できませんでした（想定外の出力形式）。";
}

function describeHealthcheck(healthcheck) {
  if (!healthcheck) return "- ヘルスチェック: 不明（結果を読み取れませんでした）";
  if (healthcheck.failed > 0) return `- ヘルスチェック: ${healthcheck.failed}件失敗（実行環境の設定を確認してください）`;
  if (healthcheck.warned > 0) return `- ヘルスチェック: 通過（${healthcheck.warned}件の警告あり）`;
  return "- ヘルスチェック: 通過";
}

function describeServer(server) {
  if (server.started === false) return "- 計測対象サーバー: 起動失敗（タイムアウト）";
  if (server.started !== true) return "- 計測対象サーバー: 不明（起動ログを読み取れませんでした）";
  return server.timedOutWarningOnly
    ? "- 計測対象サーバー: 起動成功（起動完了の検知が一瞬遅れた警告が出ていますが、実害はありません）"
    : "- 計測対象サーバー: 起動成功";
}

function scoreMark(percent) {
  if (percent >= 90) return "🟢";
  return percent >= 50 ? "🟡" : "🔴";
}

// 以上の個別パース結果から、日本語の要約Markdownを組み立てる。
// いずれの項目も「取得できなかった場合は不明として明記する」方針とし、
// 解釈に失敗したことを隠さない
function summarizeLighthouseCiLog(log) {
  const overallSuccess = detectOverallSuccess(log);
  const healthcheck = parseHealthcheck(log);
  const server = detectServerStarted(log);
  const runCount = parseRunCount(log);
  const assertionFailures = parseAssertionFailures(log);

  const lines = [describeOverall(overallSuccess), "", describeHealthcheck(healthcheck), describeServer(server)];

  if (runCount) {
    lines.push(`- Lighthouse実行回数: ${runCount.count}回（対象: ${runCount.url}）`);
  } else {
    lines.push("- Lighthouse実行回数: 不明");
  }

  if (assertionFailures.length > 0) {
    lines.push(`- assertion失敗項目（${assertionFailures.length}件）:`);
    for (const failure of assertionFailures) {
      lines.push(`  - ${failure}`);
    }
  } else if (overallSuccess === true) {
    lines.push("- assertion: 全て通過");
  }

  return { overallSuccess, markdown: lines.join("\n") };
}

// カテゴリ名（manifest.jsonの`summary`キー）の日本語表示名。
// `pwa`はLighthouse 10以降のdefault-config.jsから撤廃されており、現行の
// `@lhci/cli`経由では計測自体ができないため対象に含めない（karuta#1758で確認）
const CATEGORY_LABELS = {
  performance: "Performance",
  accessibility: "Accessibility",
  "best-practices": "Best Practices",
  seo: "SEO",
};

// `lhci autorun`が`upload.target: "filesystem"`設定時に出力するmanifest.json
// （`[{ url, isRepresentativeRun, summary: { performance, accessibility, ... } }]`
// 形式、0〜1のスコア）から、カテゴリ別スコアのMarkdown表を組み立てる（issue #1047）。
// `upload.target`が未設定・`filesystem`以外の参照側リポジトリではmanifest.json
// 自体が生成されないため、その場合はnullを返し呼び出し側で「不明」表示に倒す
// カテゴリ数（最大5）に対してURLは通常1件のみのため、URL×カテゴリの横持ち
// （列数がURL数+カテゴリ数になる）だとスマートフォンのPR画面で横スクロールが
// 必要になり見づらい（issue #1053）。カテゴリを行、URLを列にした縦持ちにする
function summarizeLighthouseScores(manifestEntries) {
  if (!Array.isArray(manifestEntries) || manifestEntries.length === 0) return null;

  const urls = manifestEntries.map((entry) => entry?.url ?? "不明");
  const scoreCell = (summary, key) => {
    const score = summary?.[key];
    if (typeof score !== "number") return "―";
    const percent = Math.round(score * 100);
    return `${scoreMark(percent)} ${percent}`;
  };

  const lines = [];
  lines.push("| カテゴリ | " + urls.join(" | ") + " |");
  lines.push("|---|" + urls.map(() => "---").join("|") + "|");

  for (const [key, label] of Object.entries(CATEGORY_LABELS)) {
    const cells = manifestEntries.map((entry) => scoreCell(entry?.summary, key));
    lines.push(`| ${label} | ${cells.join(" | ")} |`);
  }

  return lines.join("\n");
}

function main() {
  const [, , logPath, manifestPath] = process.argv;
  if (!logPath) {
    console.error("Usage: node lighthouse-ci-summary.js <lhci-stdout.log> [manifest.json]");
    process.exitCode = 1;
    return;
  }
  const log = fs.readFileSync(logPath, "utf-8");
  const { markdown } = summarizeLighthouseCiLog(log);
  console.log(markdown);

  if (manifestPath && fs.existsSync(manifestPath)) {
    const manifestEntries = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const scoresMarkdown = summarizeLighthouseScores(manifestEntries);
    if (scoresMarkdown) {
      console.log("");
      console.log("### カテゴリ別スコア");
      console.log("");
      console.log(scoresMarkdown);
    }
  } else {
    console.log("");
    console.log(
      "### カテゴリ別スコア\n\n不明（`lighthouserc.json`の`upload.target`が`filesystem`に設定されていないため、スコアレポートが生成されませんでした）",
    );
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  summarizeLighthouseCiLog,
  detectOverallSuccess,
  parseHealthcheck,
  detectServerStarted,
  parseRunCount,
  parseAssertionFailures,
  summarizeLighthouseScores,
};
