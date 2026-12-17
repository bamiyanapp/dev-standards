// 手動multi-context構成向けのJS/CSSカバレッジ収集（karuta frontend/e2e/coverage.jsを
// 一般化。dev-standards#1832候補13）。自動fixture（coverageFixture.js）が使えない、
// 各テストがbrowser.newContext()でページを自分で作る構成で使う。Chromium限定
// （page.coverageはCDP API）。
//
// monocart-reporterはsymlink経由では参照側のnode_modulesを解決できないことがあるため、
// addCoverageReportは呼び出し側から渡す（coverageFixture.jsのNODE_OPTIONS注意も参照）。
//
// 使い方:
//   import { addCoverageReport } from 'monocart-reporter';
//   import { startCoverage, stopCoverage, closeContext } from './manualCoverage.js'; // symlink
//   await startCoverage(page); // ページ作成直後・最初のgotoより前
//   ...テスト本体...
//   await stopCoverage(page, testInfo, { addCoverageReport });
//   await closeContext(context); // finally節の後始末

/** ページ作成直後・最初のgotoより前に呼ぶ。resetOnNavigation:falseで遷移をまたいで蓄積する */
export async function startCoverage(page, { css = false } = {}) {
  const starts = [page.coverage.startJSCoverage({ resetOnNavigation: false })];
  if (css) starts.push(page.coverage.startCSSCoverage({ resetOnNavigation: false }));
  await Promise.all(starts);
}

/**
 * 収集結果をmonocart-reporterへ渡す。テストタイムアウト等でページが既に閉じている場合や
 * 収集自体が失敗した場合は、二次エラーで本来のテスト失敗原因を隠さないよう、ログだけ出して戻る
 * （カバレッジは補助的な計測であり、失敗の主因にしてはいけない）
 */
export async function stopCoverage(page, testInfo, { addCoverageReport, css = false, logger = console } = {}) {
  if (typeof addCoverageReport !== 'function') {
    throw new Error('stopCoverageには、参照側でimportしたmonocart-reporterのaddCoverageReportを渡してください。');
  }
  if (page.isClosed()) return;
  try {
    const stops = [page.coverage.stopJSCoverage()];
    if (css) stops.push(page.coverage.stopCSSCoverage());
    const coverage = (await Promise.all(stops)).flat();
    await addCoverageReport(coverage, testInfo);
  } catch (error) {
    logger.warn(`Failed to collect JS coverage: ${error.message}`);
  }
}

/**
 * finally節での後始末用。タイムアウト等でPlaywrightが既に閉じたcontextを閉じ直すと、
 * 無関係な二次エラーで本来の失敗原因を上書きしてしまうため、例外はログだけにする
 */
export async function closeContext(context, { logger = console } = {}) {
  try {
    await context.close();
  } catch (error) {
    logger.warn(`Failed to close browser context: ${error.message}`);
  }
}
