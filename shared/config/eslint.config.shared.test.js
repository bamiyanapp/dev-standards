import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ESLint } from 'eslint';
import js from '@eslint/js';
import sonarjs from 'eslint-plugin-sonarjs';
import { createRecommendedConfig } from './eslint.config.shared.js';

const lint = async (code, options) => {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: [createRecommendedConfig({ js, sonarjs, ...options })] });
  const [result] = await eslint.lintText(code, { filePath: 'sample.jsx' });
  return result.messages.map((m) => m.ruleId);
};

test('@eslint/jsとsonarjsの推奨設定・必須ルールの違反を見つける', async () => {
  assert.deepEqual(await lint('const unused = 1;\n'), ['no-unused-vars']);
  assert.deepEqual(await lint('export const f = (a) => (a ? 1 : a === 0 ? 2 : 3);\n'), ['sonarjs/no-nested-conditional']);
});

test('JSXを読める。上限は、引数で上書きできる', async () => {
  assert.deepEqual(await lint('export const App = () => <p>a</p>;\n'), []);
  assert.deepEqual(await lint('export const a = 1;\nexport const b = 2;\n', { maxLines: 1 }), ['max-lines']);
  assert.deepEqual(await lint('export const f = (a) => (a ? 1 : 2);\n', { complexity: 1 }), ['complexity']);
});

test('プラグインを渡し忘れたら、渡し方を示して失敗する', () => {
  assert.throws(() => createRecommendedConfig({ js }), /sonarjs/);
  assert.throws(() => createRecommendedConfig(), /@eslint\/js/);
});

test('symlinkで読み込めるよう、外部モジュールをimportしない', async () => {
  const src = await readFile(new URL('./eslint.config.shared.js', import.meta.url), 'utf8');
  assert.equal(/^[ \t]*import\s/m.test(src), false);
});
