// fetch直接使用の警告（no-restricted-globals）が、ESLintで実際にどう働くかを確かめる（dev-standards#2248）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ESLint } from 'eslint';
import { createSharedRules } from './eslint.shared-rules.js';

const RULE = 'no-restricted-globals';
const REASON = '外部のCDNから、静的ファイルを取得するため';

const lint = async (code, { options, overrides = [], filePath = 'src/views/sample.js' } = {}) => {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: [createSharedRules(options), ...overrides] });
  const [result] = await eslint.lintText(code, { filePath });
  return {
    reported: result.messages.filter((m) => m.ruleId === RULE),
    suppressed: result.suppressedMessages.filter((m) => m.ruleId === RULE),
  };
};

test('fetchの直接呼び出しを、警告する。文言で、共通クライアントと例外の書き方を示す', async () => {
  const { reported } = await lint("export const load = () => fetch('/items');\n");
  assert.equal(reported.length, 1);
  assert.equal(reported[0].severity, 1);
  assert.match(reported[0].message, /shared\/api\/apiClient\.js/);
  assert.match(reported[0].message, /eslint-disable-next-line no-restricted-globals -- 理由/);
});

test("levelを'error'にすると、エラーにする", async () => {
  const { reported } = await lint("export const load = () => fetch('/items');\n", { options: { level: 'error' } });
  assert.equal(reported[0].severity, 2);
});

test('理由つきの行コメントで許可でき、理由が記録に残る', async () => {
  const code = `// eslint-disable-next-line ${RULE} -- ${REASON}\nexport const load = () => fetch('/data.json');\n`;
  const { reported, suppressed } = await lint(code);
  assert.deepEqual(reported, []);
  assert.equal(suppressed.length, 1);
  assert.equal(suppressed[0].suppressions[0].justification, REASON);
});

test('行コメントの許可は、次の1行だけに効く', async () => {
  const code = [
    `// eslint-disable-next-line ${RULE} -- ${REASON}`,
    "export const a = () => fetch('/a.json');",
    "export const b = () => fetch('/b.json');",
    '',
  ].join('\n');
  const { reported } = await lint(code);
  assert.deepEqual(reported.map((m) => m.line), [3]);
});

test('ファイル単位の例外は、後ろに書いた設定で、対象のファイルだけoffにする', async () => {
  const overrides = [{ files: ['src/api/**'], rules: { [RULE]: 'off' } }];
  const code = "export const load = () => fetch('/items');\n";
  assert.deepEqual((await lint(code, { overrides, filePath: 'src/api/client.js' })).reported, []);
  assert.equal((await lint(code, { overrides })).reported.length, 1);
});

test('window.fetchなど、グローバルオブジェクト経由の参照は、対象外である', async () => {
  const code = "export const a = () => window.fetch('/a');\nexport const b = globalThis.fetch;\n";
  assert.deepEqual((await lint(code)).reported, []);
});

test('共通クライアント（apiClient.js）自身は、警告されない', async () => {
  const code = await readFile(new URL('../api/apiClient.js', import.meta.url), 'utf8');
  assert.deepEqual((await lint(code, { filePath: 'src/shared/apiClient.js' })).reported, []);
});
