// 手動multi-context構成（各テストがbrowser.newContext()でページを自分で作る）向けの
// CSP違反監視（karuta frontend/e2e/cspGuard.jsを一般化。dev-standards#1832候補13）。
// 自動fixture（cspFixture.js）はfixtureのpageしか監視できないため、ページごとに
// startCspWatch(page)を呼び、beforeEach/afterEachでresetと判定をする。
// cspWatcher.jsも合わせてsymlinkすること。
//
// 使い方:
//   import { startCspWatch, resetCspWatch, assertNoCspViolations } from './cspGuard.js'; // symlink
//   test.beforeEach(() => resetCspWatch());
//   test.afterEach(() => assertNoCspViolations());
//   // ページ作成直後・gotoの前: await startCspWatch(page);
import { formatCspViolations, watchCspViolations } from './cspWatcher.js';

/** 監視状態を分離したい場合（並行実行等）は、こちらでガードを個別に作る */
export function createCspGuard() {
  const watched = [];
  return {
    async start(page, options) {
      watched.push(await watchCspViolations(page, options));
    },
    reset() {
      watched.length = 0;
    },
    assertNone() {
      const message = formatCspViolations(watched.flat());
      if (message) throw new Error(message);
    },
  };
}

const defaultGuard = createCspGuard();
export const startCspWatch = (page, options) => defaultGuard.start(page, options);
export const resetCspWatch = () => defaultGuard.reset();
export const assertNoCspViolations = () => defaultGuard.assertNone();
