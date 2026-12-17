import { test as base } from '@playwright/test';
import { assertNoPageErrors, watchPageErrors } from './pageErrorWatcher.js';

// 各テストの実行中に、pageerror・console.errorが1件でもあれば失敗させる自動fixture
// （shock-lab frontend/e2e/fixtures.tsを一般化。dev-standards#1832候補13）。
// cspFixture.jsと同型。pageErrorWatcher.jsも合わせてsymlinkすること。
//
// 使い方（e2eスペックファイル）:
//   import { test, expect } from './pageErrorFixture.js'; // symlink
// 既知で無害なエラーは、理由をコメントして狭く許す:
//   test.use({ allowPageErrors: ['ResizeObserver loop'] });
// 全体を無効にする正当な理由があるテストだけ、allowAllPageErrors: trueを使う
export const test = base.extend({
  allowPageErrors: [[], { option: true }],
  allowAllPageErrors: [false, { option: true }],
  autoPageErrorWatcher: [async ({ page, allowPageErrors, allowAllPageErrors }, use) => {
    const errors = watchPageErrors(page, { allow: allowPageErrors });
    await use('autoPageErrorWatcher');
    if (!allowAllPageErrors) assertNoPageErrors(errors);
  }, { scope: 'test', auto: true }],
});

export { expect } from '@playwright/test';
