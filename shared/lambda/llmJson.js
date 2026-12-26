"use strict";

// LLMの緩いJSON出力を救済してパースする共有コード（dev-standards#1832候補19）。
// 元実装: machiasobi bot/llm-json.js、examination infra/bot-stack/functions/geminiConversation.js。
// 設計判断の背景はdocs/backend/api-data/llm-dual-format-response-pattern.md（パターン2）。
// 同文書は当初「コードの共有ではなく設計判断の共有」としていたが、2実装になったため共有化する。

const CONTROL = { "\n": "\\n", "\r": "\\r", "\t": "\\t" };

/** 文字列リテラルの中の生の改行・タブだけをエスケープする。構造上の区切りは変更しない */
function escapeControlCharsInJsonStrings(raw) {
  let result = "";
  let inString = false;
  let escapedNext = false;
  for (const ch of raw) {
    if (!inString) {
      if (ch === '"') inString = true;
      result += ch;
      continue;
    }
    if (escapedNext) {
      escapedNext = false;
      result += ch;
      continue;
    }
    if (ch === "\\") escapedNext = true;
    else if (ch === '"') inString = false;
    result += CONTROL[ch] ?? ch;
  }
  return result;
}

/**
 * 前後に説明文が付くことがあるため、最初の{（または[）から対応する最後の}（または]）までを
 * 取り出してからパースする。どうしてもパースできないときはnullを返す（呼び出し側が安全側に倒す。
 * 例: 生テキストを両フィールドへ入れる、既定値を使う）。
 * ログには本文を出さない（LLM応答に利用者入力が含まれ得るため）。loggerで差し替え可能
 */
function parseLlmJson(rawText, { logger = console } = {}) {
  try {
    const text = String(rawText);
    const firstObject = text.indexOf("{");
    const firstArray = text.indexOf("[");
    const candidates = [
      { first: firstObject, last: text.lastIndexOf("}") },
      { first: firstArray, last: text.lastIndexOf("]") },
    ].filter((c) => c.first >= 0 && c.last > c.first);
    candidates.sort((a, b) => a.first - b.first);
    // 説明文の中の括弧（例: "[注意] {\"a\":1}"）をJSONの開始と誤認しても、
    // 次の候補（オブジェクト側）で救済できるよう、候補を順に試す
    const slices = candidates.length > 0
      ? candidates.map((c) => text.slice(c.first, c.last + 1))
      : [text];
    let lastError;
    for (const slice of slices) {
      try {
        return JSON.parse(escapeControlCharsInJsonStrings(slice));
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  } catch (error) {
    logger.error("llm json parse failed", error && error.name);
    return null;
  }
}

module.exports = { parseLlmJson, escapeControlCharsInJsonStrings };
