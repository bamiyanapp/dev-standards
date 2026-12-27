"use strict";

// 質問への回答で、自動着手を再開する判定（dev-standards#2215）。
// スマホから、イシューのコメントで答えるだけで再開できるようにする。
//
// 決まり:
// - 質問は、番号付きの選択肢で出す（「質問」見出しの下）。
// - 再開は、コメントの先頭が「回答」か「再開」のときだけである。
// - 答えられるのは、管理者か、イシューの作成者だけである。
// - Botのコメントでは、再開しない。
// - needs-humanが付いているイシューだけを、対象にする。

const COMMANDS = ["回答", "再開"];

// コメント本文から、再開の合図と答えを取り出す
function parseResumeCommand(body) {
  const text = String(body || "").trim();
  for (const command of COMMANDS) {
    if (text === command || text.startsWith(`${command} `) || text.startsWith(`${command}\n`) || text.startsWith(`${command}:`) || text.startsWith(`${command}：`)) {
      return { command, answer: text.slice(command.length).replace(/^[:：\s]+/, "").trim() };
    }
  }
  return null;
}

// 再開してよいコメントかを判定する
function isAuthorized({ author, issueAuthor, permission, isBot, labels }) {
  if (isBot) return false;
  if (!(labels || []).includes("needs-human")) return false;
  return permission === "admin" || author === issueAuthor;
}

// 質問コメントから、質問と選択肢を取り出す
function extractQuestion(body) {
  const text = String(body || "");
  const heading = /^#{1,3}\s*質問\s*$/m.exec(text);
  if (!heading) return null;
  const rest = text.slice(heading.index + heading[0].length);
  const choices = [...rest.matchAll(/^\s*(\d+)[.．、]\s*(.+)$/gm)].map((match) => ({
    number: Number(match[1]),
    text: match[2].trim(),
  }));
  const question = rest
    .split("\n")
    .filter((line) => line.trim() && !/^\s*\d+[.．、]/.test(line))
    .join("\n")
    .trim();
  return { question, choices };
}

module.exports = { COMMANDS, parseResumeCommand, isAuthorized, extractQuestion };
