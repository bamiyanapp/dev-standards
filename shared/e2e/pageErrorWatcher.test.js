import test from 'node:test';
import assert from 'node:assert/strict';
import { assertNoPageErrors, formatPageErrors, watchPageErrors } from './pageErrorWatcher.js';

// page.onを模した偽のpage。emitでpageerror・consoleイベントを再現する
function fakePage() {
  const handlers = {};
  return {
    on(event, fn) { handlers[event] = fn; },
    emitPageError(message) { handlers.pageerror(new Error(message)); },
    emitConsole(type, text) { handlers.console?.({ type: () => type, text: () => text }); },
    hasConsoleHandler() { return typeof handlers.console === 'function'; },
  };
}

test('pageerrorとconsole.errorがerrorsへ溜まり、他のconsoleは拾わない', () => {
  const page = fakePage();
  const errors = watchPageErrors(page);
  page.emitPageError('boom');
  page.emitConsole('error', 'failed to load');
  page.emitConsole('warning', 'just a warning');
  page.emitConsole('log', 'hello');
  assert.deepEqual(errors, ['pageerror: boom', 'console.error: failed to load']);
});

test('consoleError: falseではconsoleを購読しない', () => {
  const page = fakePage();
  const errors = watchPageErrors(page, { consoleError: false });
  assert.equal(page.hasConsoleHandler(), false);
  page.emitPageError('boom');
  assert.deepEqual(errors, ['pageerror: boom']);
});

test('allowの文字列（部分一致）・RegExp・関数で既知エラーを許せる', () => {
  const page = fakePage();
  const errors = watchPageErrors(page, {
    allow: ['ResizeObserver loop', /favicon.*404/, (m) => m.includes('既知の無害な警告')],
  });
  page.emitConsole('error', 'ResizeObserver loop limit exceeded');
  page.emitConsole('error', 'GET /favicon.ico 404');
  page.emitPageError('既知の無害な警告です');
  page.emitPageError('本物の例外');
  assert.deepEqual(errors, ['pageerror: 本物の例外']);
});

test('allowの要素が文字列・RegExp・関数以外なら例外になる（黙って全許可にしない）', () => {
  const page = fakePage();
  watchPageErrors(page, { allow: [42] });
  assert.throws(() => page.emitPageError('boom'), /文字列・RegExp・関数/);
});

test('formatPageErrorsは空なら空文字、あれば件数と一覧を返す', () => {
  assert.equal(formatPageErrors([]), '');
  assert.equal(
    formatPageErrors(['pageerror: a', 'console.error: b']),
    'ページでエラーが2件発生しました。\n- pageerror: a\n- console.error: b',
  );
});

test('assertNoPageErrorsはエラーがあるときだけ例外を投げる', () => {
  assert.doesNotThrow(() => assertNoPageErrors([]));
  assert.throws(() => assertNoPageErrors(['pageerror: a']), /ページでエラーが1件/);
});
