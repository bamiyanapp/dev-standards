import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { formatAxeViolations, newViolations, runAxeCheck } from './axeCheck.js';

const violation = (id, impact = 'serious') => ({
  id,
  impact,
  help: `${id}の説明`,
  nodes: [{}, {}],
});

test('newViolationsは既知リストに無い違反だけを返す（ラチェット判定）', () => {
  const violations = [violation('color-contrast'), violation('label')];
  assert.deepEqual(newViolations(violations, ['color-contrast']), [violation('label')]);
  assert.deepEqual(newViolations(violations), violations);
  assert.deepEqual(newViolations([], ['label']), []);
});

test('formatAxeViolationsは影響度・ID・説明・件数を一覧にする', () => {
  const text = formatAxeViolations([violation('label', 'critical')], 'home-view');
  assert.match(text, /home-view/);
  assert.match(text, /- \[critical\] label: labelの説明 \(2件\)/);
});

test('runAxeCheckはAxeBuilder未指定・不正なnameを例外にする', async () => {
  await assert.rejects(() => runAxeCheck({}, {}, 'home'), /AxeBuilder/);
  await assert.rejects(
    () => runAxeCheck({}, {}, '../escape', { AxeBuilder: class {} }),
    /ASCII安全な識別子/,
  );
});

test('runAxeCheckは結果JSONを書き出して添付し、既知違反だけなら通る', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'axe-check-'));
  const attached = [];
  class FakeAxeBuilder {
    constructor({ page }) { this.page = page; }
    async analyze() { return { violations: [violation('color-contrast')] }; }
  }
  try {
    const violations = await runAxeCheck(
      { fake: 'page' },
      { attach: async (name, body) => attached.push({ name, body }) },
      'home-view',
      { AxeBuilder: FakeAxeBuilder, knownViolationIds: ['color-contrast'], resultsDir: dir },
    );
    assert.equal(violations.length, 1);
    const written = JSON.parse(fs.readFileSync(path.join(dir, 'home-view.json'), 'utf-8'));
    assert.equal(written[0].id, 'color-contrast');
    assert.equal(attached[0].name, 'axe-home-view');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('runAxeCheckは新規違反があると失敗し、結果JSONは残る', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'axe-check-'));
  class FakeAxeBuilder {
    async analyze() { return { violations: [violation('label')] }; }
  }
  try {
    await assert.rejects(
      () => runAxeCheck({}, { attach: async () => {} }, 'form-view', {
        AxeBuilder: FakeAxeBuilder,
        resultsDir: dir,
      }),
      /既知のリストにない違反/,
    );
    assert.equal(fs.existsSync(path.join(dir, 'form-view.json')), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
