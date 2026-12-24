import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCspGuard } from './cspGuard.js';
import { startCoverage, stopCoverage, closeContext } from './manualCoverage.js';
import { watchPageErrors, formatPageErrors, assertNoPageErrors } from './pageErrorWatcher.js';
import { runAxeCheck, newViolations } from './axeCheck.js';

function fakePage() {
  const handlers = {};
  return {
    handlers,
    exposeFunction: async (name, fn) => { handlers[name] = fn; },
    addInitScript: async () => {},
    on: (event, fn) => {
      handlers[event] ??= [];
      handlers[event].push(fn);
    },
    emit: (event, arg) => (handlers[event] ?? []).forEach((fn) => fn(arg)),
    isClosed: () => false,
    coverage: {
      startJSCoverage: async () => {}, stopJSCoverage: async () => [{ url: 'a.js' }],
      startCSSCoverage: async () => {}, stopCSSCoverage: async () => [{ url: 'a.css' }],
    },
  };
}

test('cspGuard: 手動ページごとの違反を集め、resetで消える', async () => {
  const guard = createCspGuard();
  const page = fakePage();
  await guard.start(page);
  guard.assertNone();
  page.handlers.__reportCspViolation({ directive: 'script-src', blocked: 'https://evil.example/x.js', disposition: 'enforce' });
  assert.throws(() => guard.assertNone(), /CSP違反が1件/);
  guard.reset();
  guard.assertNone();
});

test('manualCoverage: start/stopがaddCoverageReportへ渡し、閉じたページ・失敗では二次エラーを出さない', async () => {
  const page = fakePage();
  await startCoverage(page, { css: true });
  const got = [];
  await stopCoverage(page, { title: 't' }, { css: true, addCoverageReport: async (cov, info) => got.push([cov, info]) });
  assert.deepEqual(got[0][0], [{ url: 'a.js' }, { url: 'a.css' }]);

  const warnings = [];
  const logger = { warn: (m) => warnings.push(m) };
  await stopCoverage({ ...fakePage(), isClosed: () => true }, {}, { addCoverageReport: async () => { throw new Error('must not call'); }, logger });
  const broken = fakePage();
  broken.coverage.stopJSCoverage = async () => { throw new Error('target closed'); };
  await stopCoverage(broken, {}, { addCoverageReport: async () => {}, logger });
  assert.match(warnings.join('\n'), /target closed/);
  await assert.rejects(stopCoverage(page, {}, {}), /addCoverageReport/);

  await closeContext({ close: async () => { throw new Error('already closed'); } }, { logger });
  assert.match(warnings.join('\n'), /already closed/);
});

test('pageErrorWatcher: pageerrorとconsole.errorを集め、allowで狭く許せる', () => {
  const page = fakePage();
  const errors = watchPageErrors(page, { allow: ['ResizeObserver loop', /known-\d+/] });
  page.emit('pageerror', new Error('boom'));
  page.emit('console', { type: () => 'error', text: () => 'ResizeObserver loop limit exceeded' });
  page.emit('console', { type: () => 'error', text: () => 'known-42 warning' });
  page.emit('console', { type: () => 'log', text: () => 'ignore me' });
  assert.deepEqual(errors, ['pageerror: boom']);
  assert.match(formatPageErrors(errors), /エラーが1件/);
  assert.throws(() => assertNoPageErrors(errors), /boom/);
  assert.equal(formatPageErrors([]), '');
});

test('axeCheck: 既知違反は通し、新規違反だけ失敗させ、JSONと添付を残す', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'axe-'));
  const violations = [
    { id: 'color-contrast', impact: 'serious', help: 'contrast', nodes: [{}] },
    { id: 'image-alt', impact: 'critical', help: 'alt', nodes: [{}, {}] },
  ];
  class FakeAxeBuilder { async analyze() { return { violations }; } }
  const attached = [];
  const testInfo = { attach: async (name, body) => attached.push([name, body]) };
  assert.deepEqual(newViolations(violations, ['color-contrast']).map((v) => v.id), ['image-alt']);
  await assert.rejects(
    runAxeCheck({}, testInfo, 'home-view', { AxeBuilder: FakeAxeBuilder, knownViolationIds: ['color-contrast'], resultsDir: dir }),
    /image-alt/,
  );
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'home-view.json'), 'utf8')).length, 2);
  assert.equal(attached[0][0], 'axe-home-view');
  const ok = await runAxeCheck({}, testInfo, 'home-view', {
    AxeBuilder: FakeAxeBuilder, knownViolationIds: ['color-contrast', 'image-alt'], resultsDir: dir,
  });
  assert.equal(ok.length, 2);
  await assert.rejects(runAxeCheck({}, testInfo, '../escape', { AxeBuilder: FakeAxeBuilder, resultsDir: dir }), /ASCII/);
  await assert.rejects(runAxeCheck({}, testInfo, 'x', { resultsDir: dir }), /AxeBuilder/);
});
