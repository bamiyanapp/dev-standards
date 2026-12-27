#!/usr/bin/env node
"use strict";

// シャドーモードの、モデルと推論エンジンの取得先とSHA256を、設定ファイルから読む（#2402）。
// 秘密ではない値なので、リポジトリ変数ではなく、リポジトリ内の設定ファイルに置く。
// 変更がPRで見え、履歴と差し戻しができ、形式をテストで検査できるためである。
//
//   node scripts/local-llm-config.js export [設定ファイル]
//     検証して、`名前=値` の行を標準出力へ書く（>> "$GITHUB_OUTPUT" 用）。未設定・不正なら、1で終わる

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_FILE = path.join(__dirname, "local-llm-shadow.config.json");
const PARTS = ["model", "engine"];
// httpsで、空白・引用符・シェルの記号を含まないものだけを許す
const URL_PATTERN = /^https:\/\/[^\s"'`$\\;|&<>()]+$/;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

// 1か所（model または engine）を調べる。入っている値の数と、不正な理由を返す
function checkPart(part, entry) {
  if (!entry || typeof entry !== "object") return { reasons: [`${part} の設定が無い`], filled: 0, url: "", sha256: "" };
  const url = typeof entry.url === "string" ? entry.url : "";
  const sha256 = typeof entry.sha256 === "string" ? entry.sha256 : "";
  const reasons = [];
  if (url !== "" && !URL_PATTERN.test(url)) reasons.push(`${part}.url は https の URL で、空白や記号を含めない`);
  if (sha256 !== "" && !SHA256_PATTERN.test(sha256)) reasons.push(`${part}.sha256 は小文字の16進64桁にする`);
  return { reasons, filled: Number(url !== "") + Number(sha256 !== ""), url, sha256 };
}

// 戻り値: { ok, unset, reasons, values }。値が全て空なら「未設定」、一部だけなら「不正」
function validateConfig(config) {
  const reasons = [];
  const values = {};
  let filled = 0;
  for (const part of PARTS) {
    const checked = checkPart(part, config && typeof config === "object" ? config[part] : undefined);
    reasons.push(...checked.reasons);
    filled += checked.filled;
    values[`${part}_url`] = checked.url;
    values[`${part}_sha256`] = checked.sha256;
  }
  const unset = filled === 0;
  if (!unset && filled !== PARTS.length * 2) reasons.push("url と sha256 を、全て入れるか、全て空にする");
  return { ok: reasons.length === 0 && !unset, unset, reasons, values };
}

function main(argv) {
  const [command, file = DEFAULT_FILE] = argv;
  if (command !== "export") {
    console.error("使い方: local-llm-config.js export [設定ファイル]");
    return 1;
  }
  const verdict = validateConfig(JSON.parse(fs.readFileSync(file, "utf8")));
  if (verdict.unset) {
    console.error(`::error::${path.basename(file)} の取得先とSHA256が未設定です。版とハッシュを固定してから実行してください`);
    return 1;
  }
  if (!verdict.ok) {
    console.error(`::error::${path.basename(file)} が不正です: ${verdict.reasons.join(" / ")}`);
    return 1;
  }
  for (const [name, value] of Object.entries(verdict.values)) console.log(`${name}=${value}`);
  return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = { DEFAULT_FILE, main, validateConfig };
