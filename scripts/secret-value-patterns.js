"use strict";

// dev-standards#1959。秘密情報・識別子の「値の形」の一覧。実行ログの点検（actions-log-scan.js）が使う。
// 値の形を足す・直すときは、このファイルだけを変える。
//
// 並び順に意味がある。上から順に調べ、一致した部分は取り除いてから次を調べる（1つの値を、二重に数えない）。
// そのため、発行元が分かる形を先に、分からない形（opaque-token）を最後に置く。

const SECRET_VALUE_PATTERNS = [
  { id: "private-key", label: "秘密鍵のヘッダー", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { id: "aws-access-key-id", label: "AWSのアクセスキーID", regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: "github-token", label: "GitHubのトークン", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/g },
  { id: "google-api-key", label: "GoogleのAPIキー", regex: /\bAIza[0-9A-Za-z_-]{35}/g },
  { id: "slack-token", label: "Slackのトークン", regex: /\bxox[abeprs]-[A-Za-z0-9-]{10,}/g },
  { id: "sk-key", label: "sk-で始まるAPIキー", regex: /\bsk-[A-Za-z0-9_-]{20,}/g },
  { id: "jwt", label: "JWT", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]*)*/g },
  { id: "bearer", label: "Bearerの値", regex: /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi },
  { id: "basic-auth", label: "Basic認証の値", regex: /\bAuthorization["']?\s*[:=]\s*["']?Basic\s+[A-Za-z0-9+/=]{8,}/gi },
  { id: "line-id", label: "LINEのユーザー・グループ・ルームID", regex: /\b[UCR][0-9a-f]{32}\b/g },
  // 大文字・小文字・数字の3種を、すべて含むものに絞る。コミットSHA・ハッシュ・長い識別子の誤検知を避けるため。
  // 小文字と数字だけの値（16進のトークン等）は、この形では見つからない
  {
    id: "opaque-token",
    label: "トークン様の英数字（24文字以上）",
    regex: /(?<![A-Za-z0-9])(?=[A-Za-z0-9]*[a-z])(?=[A-Za-z0-9]*[A-Z])(?=[A-Za-z0-9]*[0-9])[A-Za-z0-9]{24,}/g,
  },
];

// 1行を調べ、値の形ごとの一致件数を返す（{ [id]: 件数 }）。一致した値は、返さない
function countSecretValues(line) {
  const counts = {};
  let rest = line;
  for (const { id, regex } of SECRET_VALUE_PATTERNS) {
    rest = rest.replace(regex, () => {
      counts[id] = (counts[id] ?? 0) + 1;
      return " ";
    });
  }
  return counts;
}

function maskSecretValues(text) {
  return SECRET_VALUE_PATTERNS.reduce((masked, { regex }) => masked.replace(regex, "***"), text);
}

module.exports = { SECRET_VALUE_PATTERNS, countSecretValues, maskSecretValues };
