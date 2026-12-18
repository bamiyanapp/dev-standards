import test from 'node:test';
import assert from 'node:assert/strict';
import { createCspGuard } from './cspGuard.js';

// cspWatcherが使うexposeFunction・addInitScriptを模した偽のpage
function fakePage() {
  const exposed = {};
  return {
    async exposeFunction(name, fn) { exposed[name] = fn; },
    async addInitScript() {},
    emit(violation) { exposed.__reportCspViolation(violation); },
  };
}

test('監視した全ページの違反を集約してassertNoneが失敗する', async () => {
  const guard = createCspGuard();
  const a = fakePage();
  const b = fakePage();
  await guard.start(a);
  await guard.start(b);
  a.emit({ directive: 'script-src', blocked: 'https://evil.example/x.js', disposition: 'enforce' });
  assert.throws(() => guard.assertNone(), /script-src/);
});

test('違反が無ければassertNoneは通る', async () => {
  const guard = createCspGuard();
  await guard.start(fakePage());
  assert.doesNotThrow(() => guard.assertNone());
});

test('resetで前テストの違反を持ち越さない', async () => {
  const guard = createCspGuard();
  const page = fakePage();
  await guard.start(page);
  page.emit({ directive: 'img-src', blocked: 'data', disposition: 'enforce' });
  guard.reset();
  assert.doesNotThrow(() => guard.assertNone());
});

test('ガード同士は独立している（並行実行で混ざらない）', async () => {
  const guardA = createCspGuard();
  const guardB = createCspGuard();
  const page = fakePage();
  await guardA.start(page);
  page.emit({ directive: 'connect-src', blocked: 'https://api.other/', disposition: 'enforce' });
  assert.throws(() => guardA.assertNone(), /connect-src/);
  assert.doesNotThrow(() => guardB.assertNone());
});
