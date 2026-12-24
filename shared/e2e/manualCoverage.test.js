import test from 'node:test';
import assert from 'node:assert/strict';
import { startCoverage, stopCoverage, closeContext } from './manualCoverage.js';

// 手動multi-context構成向けカバレッジ収集（dev-standards#1832候補13）の回帰テスト。
// 収集失敗や二重closeで本来のテスト失敗原因を隠さないことが要点のため、
// 偽のpage/contextでその振る舞いを固定する。
function fakePage({ closed = false, js = [{ url: 'a.js' }], css = [{ url: 'a.css' }], failStop = false } = {}) {
  const calls = [];
  return {
    calls,
    isClosed: () => closed,
    coverage: {
      async startJSCoverage(opts) { calls.push(['startJS', opts]); },
      async startCSSCoverage(opts) { calls.push(['startCSS', opts]); },
      async stopJSCoverage() {
        calls.push(['stopJS']);
        if (failStop) throw new Error('page closed');
        return js;
      },
      async stopCSSCoverage() { calls.push(['stopCSS']); return css; },
    },
  };
}

test('startCoverageは遷移をまたいで蓄積する設定でJSだけ開始し、css指定でCSSも開始する', async () => {
  const page = fakePage();
  await startCoverage(page);
  assert.deepEqual(page.calls, [['startJS', { resetOnNavigation: false }]]);
  const page2 = fakePage();
  await startCoverage(page2, { css: true });
  assert.deepEqual(page2.calls, [
    ['startJS', { resetOnNavigation: false }],
    ['startCSS', { resetOnNavigation: false }],
  ]);
});

test('stopCoverageはJSとCSSの結果をまとめてaddCoverageReportへ渡す', async () => {
  const page = fakePage();
  const received = [];
  const testInfo = { title: 't' };
  await stopCoverage(page, testInfo, {
    css: true,
    addCoverageReport: async (coverage, info) => received.push([coverage, info]),
  });
  assert.deepEqual(received, [[[{ url: 'a.js' }, { url: 'a.css' }], testInfo]]);
});

test('stopCoverageはaddCoverageReport未指定なら例外にする（参照側importの渡し忘れ検知）', async () => {
  await assert.rejects(() => stopCoverage(fakePage(), {}, {}), /addCoverageReport/);
});

test('stopCoverageは閉じたページでは何もしない', async () => {
  const page = fakePage({ closed: true });
  let called = false;
  await stopCoverage(page, {}, { addCoverageReport: async () => { called = true; } });
  assert.equal(called, false);
  assert.deepEqual(page.calls, []);
});

test('stopCoverageの収集失敗は例外にせずログだけにする（本来の失敗原因を隠さない）', async () => {
  const warnings = [];
  await stopCoverage(fakePage({ failStop: true }), {}, {
    addCoverageReport: async () => { throw new Error('must not be called'); },
    logger: { warn: (m) => warnings.push(m) },
  });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Failed to collect JS coverage: page closed/);
});

test('closeContextは閉じ直しの例外をログだけにする', async () => {
  const warnings = [];
  await closeContext(
    { async close() { throw new Error('already closed'); } },
    { logger: { warn: (m) => warnings.push(m) } },
  );
  assert.deepEqual(warnings, ['Failed to close browser context: already closed']);
  await closeContext({ async close() {} }, { logger: { warn: (m) => warnings.push(m) } });
  assert.equal(warnings.length, 1);
});
