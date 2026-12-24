"use strict";

// PRが、AIコーディングツールの設定ファイルを変更していないかを検知する（issue #1753）。
// 背景: AI Hulud（2026年12月報告）は、盗んだ認証情報でリポジトリへ不正な設定ファイルを追加する。
// 開発者がプロジェクトを開くと、AIツールが設定を読み込み、hooks等のコマンドを実行する。
//
// - 変更された設定ファイルの一覧を、常に警告として出す（終了コードは0）
// - 追加された行に、危険な内容（hooks・MCPサーバー・権限のバイパス・広すぎる許可・
//   外部から取得して実行する形・不可視文字）があれば、`fail`では失敗にする
// - 削除された行は、見ない（hooksを消す変更で、失敗にしないため）
//
// 使い方: node check-agent-config.js <warn|fail> <ベースのブランチ名>
//         （リポジトリのルートで、全履歴をチェックアウトした状態で実行する）

const { execFileSync } = require("node:child_process");

const TARGETS = [
  /^\.claude\//,
  /^\.cursor\//,
  /^\.gemini\//,
  /^\.vscode\//,
  /^\.mcp\.json$/,
  /(^|\/)(CLAUDE|AGENTS|GEMINI)\.md$/,
];

const isTarget = (file) => TARGETS.some((re) => re.test(file));
const isStructured = (file) => /\.(json|jsonc|toml|ya?ml)$/.test(file);

// 不可視文字: ゼロ幅・方向制御・タグ文字。指示を、人の目から隠すために使われる
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u{E0000}-\u{E007F}]/u;

// structured: 設定（JSON等）の行だけに適用する。all: すべての対象ファイルに適用する
const RULES = [
  { scope: "structured", re: /"hooks"\s*:/, label: "hooks（イベントで自動実行されるコマンド）の追加" },
  { scope: "structured", re: /enableAllProjectMcpServers/, label: "プロジェクトのMCPサーバーの一括許可" },
  { scope: "structured", re: /"mcpServers"\s*:/, label: "MCPサーバーの定義" },
  { scope: "structured", re: /bypassPermissions|dangerously-skip-permissions/, label: "権限確認のバイパス" },
  { scope: "structured", re: /"(Bash|Write|Edit)\(\*\)"/, label: "広すぎる許可（全コマンド・全ファイル）" },
  { scope: "structured", re: /"command"\s*:.*\b(curl|wget|ncat?|eval|base64\s+(-d|--decode))\b/, label: "外部通信・難読化の恐れがあるコマンド" },
  { scope: "all", re: /\b(curl|wget)\b[^|\n]*\|\s*(ba|z)?sh\b/, label: "取得したスクリプトを、そのまま実行する形" },
  { scope: "all", re: INVISIBLE, label: "不可視文字（指示を隠す手口）" },
];

// added: 追加された行の文字列の配列。戻り値: [{ label, line }]
function scanAdded(file, added) {
  const structured = isStructured(file);
  const findings = [];
  for (const line of added) {
    for (const rule of RULES) {
      if (rule.scope === "structured" && !structured) continue;
      if (rule.re.test(line)) findings.push({ label: rule.label, line: line.trim().slice(0, 120) });
    }
  }
  return findings;
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function changedFiles(base) {
  return git(["diff", "--name-only", "--diff-filter=ACMRT", `origin/${base}...HEAD`])
    .split("\n").filter(Boolean).filter(isTarget);
}

function addedLines(base, file) {
  const diff = git(["diff", "-U0", `origin/${base}...HEAD`, "--", file]);
  return diff.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1));
}

function run(mode, base) {
  const files = changedFiles(base);
  const out = [];
  let failures = 0;
  if (files.length === 0) {
    out.push("AIコーディングツールの設定ファイルの変更は、ありません。");
    return { out, status: 0 };
  }
  for (const file of files) {
    out.push(`::warning file=${file}::AIコーディングツールの設定ファイルが変更されています。内容を確認してください。`);
    out.push(`- 変更: \`${file}\``);
    for (const f of scanAdded(file, addedLines(base, file))) {
      failures += 1;
      const level = mode === "fail" ? "error" : "warning";
      out.push(`::${level} file=${file}::${f.label}: ${f.line}`);
      out.push(`  - 要確認（${f.label}）: \`${f.line.replace(/`/g, "'")}\``);
    }
  }
  out.push("");
  out.push(failures === 0
    ? "危険な内容の追加は、見つかりませんでした。変更は、人が確認してください。"
    : `危険な内容の追加が${failures}件あります。意図した変更か、確認してください。`);
  return { out, status: mode === "fail" && failures > 0 ? 1 : 0 };
}

module.exports = { scanAdded, isTarget, run };

if (require.main === module) {
  const [mode = "fail", base = "main"] = process.argv.slice(2);
  if (!["warn", "fail"].includes(mode)) {
    console.error("使い方: node check-agent-config.js <warn|fail> <ベースのブランチ名>");
    process.exit(2);
  }
  const { out, status } = run(mode, base);
  console.log(out.join("\n"));
  process.exit(status);
}
