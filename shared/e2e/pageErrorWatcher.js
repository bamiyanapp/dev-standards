// ページの未捕捉例外（pageerror）とconsole.errorを集める部品
// （shock-lab frontend/e2e/fixtures.tsを一般化。dev-standards#1832候補13）。
// 画面が壊れたのに表示確認だけ通ってしまうのを防ぐ。@playwright/testに依存しない
// （単体テストできるようにするため）。自動fixture版はpageErrorFixture.js。
//
// allow: 許すエラーの判定。文字列（部分一致）・RegExp・関数の配列。
// 既知で無害なものだけを、理由をコメントして登録する（全体を無効化するより狭く許す）

function isAllowed(message, allow) {
  return allow.some((rule) => {
    if (typeof rule === 'string') return message.includes(rule);
    if (rule instanceof RegExp) return rule.test(message);
    if (typeof rule === 'function') return rule(message);
    throw new Error('allowの要素は、文字列・RegExp・関数のいずれかで指定してください。');
  });
}

/** pageへ監視を仕込む。戻り値のerrorsへ、許されていないエラーが溜まる。gotoの前に呼ぶこと */
export function watchPageErrors(page, { allow = [], consoleError = true } = {}) {
  const errors = [];
  const push = (message) => {
    if (!isAllowed(message, allow)) errors.push(message);
  };
  page.on('pageerror', (error) => push(`pageerror: ${error.message}`));
  if (consoleError) {
    page.on('console', (message) => {
      if (message.type() === 'error') push(`console.error: ${message.text()}`);
    });
  }
  return errors;
}

/** エラー一覧を、テストの失敗メッセージ用の文字列にする。無ければ空文字 */
export function formatPageErrors(errors) {
  if (errors.length === 0) return '';
  return [`ページでエラーが${errors.length}件発生しました。`, ...errors.map((e) => `- ${e}`)].join('\n');
}

export function assertNoPageErrors(errors) {
  const message = formatPageErrors(errors);
  if (message) throw new Error(message);
}
