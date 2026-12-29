'use strict';

// reusable-claude-repick.yml の並べ替え（jq）を、固定のデータで確かめる（#2539）。
// 順序: 重要度（high → medium → low → なし）、同じなら更新日時が新しい順、同じ時刻なら番号の小さい順。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const WORKFLOW = path.join(__dirname, '..', '.github', 'workflows', 'reusable-claude-repick.yml');
const hasJq = spawnSync('jq', ['--version']).status === 0;

function extractFilter() {
  const text = fs.readFileSync(WORKFLOW, 'utf8');
  const start = text.indexOf("jq -r --arg me \"$ME\" '");
  assert.notEqual(start, -1, '並べ替えの jq が見つからない');
  const from = text.indexOf("'", start) + 1;
  const to = text.indexOf("')", from);
  return text.slice(from, to);
}

function order(issues) {
  const out = execFileSync('jq', ['-r', '--arg', 'me', 'me', extractFilter()], {
    input: JSON.stringify(issues),
    encoding: 'utf8',
  });
  return out.split('\n').filter(Boolean).map(Number);
}

const issue = (number, priority, updatedAt, extra = {}) => ({
  number,
  user: { login: 'me' },
  updated_at: updatedAt,
  labels: [...(priority ? [{ name: `priority: ${priority}` }] : []), ...(extra.labels || [])],
  ...(extra.raw || {}),
});

test('重要度の高い順に並ぶ', { skip: !hasJq }, () => {
  const got = order([
    issue(1, 'low', '2026-12-20T00:00:00Z'),
    issue(2, null, '2026-12-20T00:00:00Z'),
    issue(3, 'high', '2026-12-01T00:00:00Z'),
    issue(4, 'medium', '2026-12-20T00:00:00Z'),
  ]);
  assert.deepEqual(got, [3, 4, 1, 2]);
});

test('同じ重要度では、更新日時が新しい順に並ぶ', { skip: !hasJq }, () => {
  const got = order([
    issue(5, 'medium', '2026-12-01T00:00:00Z'),
    issue(3, 'medium', '2026-12-10T00:00:00Z'),
    issue(9, 'high', '2026-12-02T00:00:00Z'),
  ]);
  assert.deepEqual(got, [9, 3, 5]);
});

test('重要度も更新日時も同じなら、番号の小さい順に並ぶ', { skip: !hasJq }, () => {
  const got = order([
    issue(7, 'medium', '2026-12-10T00:00:00Z'),
    issue(3, 'medium', '2026-12-10T00:00:00Z'),
  ]);
  assert.deepEqual(got, [3, 7]);
});

test('PR・要判断・作業中・他人の投稿は、除く', { skip: !hasJq }, () => {
  const got = order([
    issue(1, 'high', '2026-12-10T00:00:00Z', { labels: [{ name: 'needs-human' }] }),
    issue(2, 'high', '2026-12-10T00:00:00Z', { labels: [{ name: 'auto-running' }] }),
    issue(3, 'high', '2026-12-10T00:00:00Z', { raw: { pull_request: {} } }),
    issue(4, 'high', '2026-12-10T00:00:00Z', { raw: { user: { login: 'other' } } }),
    issue(5, 'low', '2026-12-10T00:00:00Z'),
  ]);
  assert.deepEqual(got, [5]);
});
