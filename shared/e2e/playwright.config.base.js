// Playwrightの設定の土台。monocart-reporterの設定は、coverageFixture.jsと対で正しく動くものであり、
// 片方だけを配布して片方を書き写させると、書き写しの過程で条件が緩くなる事故が起きる
// （entryFilterが緩くなり、他アプリのコードがカバレッジへ混入した。dev-standards#1360・examination#687）。
// そのため、設定そのものを配布する。docs/ci-cd/test-quality/e2e-coverage-pattern/README.mdを参照。
//
// 使い方（参照側のplaywright.config.js）:
//   import { defineConfig, devices } from '@playwright/test';
//   import { buildPlaywrightConfig } from './playwright.config.base.js'; // symlink
//   export default buildPlaywrightConfig({ defineConfig, devices, reportName: 'アプリ名 E2E Report', basePath: '/sub/' });
//
// defineConfig・devicesは、参照側のnode_modulesから解決させるため、引数で受け取る
// （symlink経由では、この配布物から@playwright/testをimportできない）。

/** basePathが「/で始まり/で終わる」形であることを確かめる。そうでなければ例外を投げる（黙って既定値を使わない） */
export function validateBasePath(basePath) {
  if (typeof basePath !== 'string' || !basePath.startsWith('/') || !basePath.endsWith('/')) {
    throw new Error(`basePathは必須で、'/'で始まり'/'で終わる形（例: '/' や '/sub/'）で指定してください。vite.config.jsのbaseと同じ値です。受け取った値: ${JSON.stringify(basePath)}`);
  }
  return basePath;
}

/**
 * カバレッジの対象にするエントリの判定。自アプリのアセット（`<basePath>assets/`配下）だけを通す。
 * includes()ではなく、pathnameの先頭一致を使う。basePathが'/'のとき、includes('/assets/')では
 * 同一オリジン上の別アプリ（/other/assets/x.js）にも一致してしまう。
 * 別オリジンのURLや、data:・blob:等の特殊なURLでも、例外を投げずにfalseを返す
 */
export function makeEntryFilter(basePath) {
  const prefix = `${validateBasePath(basePath)}assets/`;
  return (entry) => {
    try {
      const url = new URL(entry.url);
      return (url.protocol === 'http:' || url.protocol === 'https:') && url.pathname.startsWith(prefix);
    } catch {
      return false;
    }
  };
}

/** blockHosts（ホスト名パターンの配列）をChromiumのhost-resolver-rules引数へ変換する。
 * モックE2Eで、モックし損ねた呼び出しが本番APIへ届く事故をDNS解決の段階で遮断する
 * （uchi-stock#779: E2Eが本番test-userデータを読み書きしていた）。
 * 例: blockHosts: ['*.execute-api.ap-northeast-1.amazonaws.com']
 * パターンに空白・カンマ・'~'等が混ざるとルール全体が壊れるため、検証して例外を投げる */
export function buildBlockHostsArgs(blockHosts) {
  if (blockHosts === undefined) return [];
  if (!Array.isArray(blockHosts) || blockHosts.length === 0) {
    throw new Error('blockHostsは、遮断するホスト名パターンの空でない配列で指定してください（例: ["*.execute-api.ap-northeast-1.amazonaws.com"]）。');
  }
  for (const host of blockHosts) {
    if (typeof host !== 'string' || !/^(\*\.)?[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/.test(host)) {
      throw new Error(`blockHostsの要素はホスト名パターン（例: "*.execute-api.ap-northeast-1.amazonaws.com"）で指定してください。受け取った値: ${JSON.stringify(host)}`);
    }
  }
  const rules = blockHosts.map((host) => 'MAP ' + host + ' ~NOTFOUND').join(',');
  return [`--host-resolver-rules=${rules}`];
}

/**
 * options:
 *   defineConfig, devices: @playwright/testのもの（注入する）
 *   reportName: monocart-reporterのレポート名
 *   basePath: 必須。vite.config.jsのbaseと同じ値（'/'で始まり'/'で終わる）
 *   webServer: 任意。ローカルのpreviewサーバーに対して実行する構成用（{ command, url, ... }）。
 *     baseURLはwebServer.url。無ければ、環境変数E2E_BASE_URL（本番環境に対して実行する構成）
 *   blockHosts: 任意。DNS解決を遮断するホスト名パターンの配列（モックE2Eの本番誤接続防止。
 *     buildBlockHostsArgs参照）。Chromium系projectのlaunchOptions.argsへ入る
 *   mobile: 任意（既定false）。trueなら、iPhone 13相当のproject（mobile-iphone）を足す。
 *     ブラウザはdevices定義のWebKitではなくchromiumにする（CIのブラウザインストールをchromiumだけにするため）。
 *     名前はchromiumと別にする。カバレッジは、従来どおりchromiumだけで収集する
 *   overrides: 任意。retries等の上書き（トップレベルを浅く上書きする。useやreporterを渡すと置き換わる）
 *
 * 環境変数PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH（任意）: 空でなければ、全projectの
 * use.launchOptions.executablePathへ反映する。ブラウザをダウンロードできない環境（Claude Codeの
 * サンドボックス等）で、参照側のコードを変えずに、事前インストール済みのchromiumで実行するための手段
 */
export function buildPlaywrightConfig({ defineConfig, devices, reportName, basePath, webServer, blockHosts, mobile = false, overrides = {} }) {
  validateBasePath(basePath);
  if (typeof defineConfig !== 'function' || !devices) {
    throw new Error('defineConfigとdevicesは、参照側の@playwright/testのものを渡してください。');
  }
  const config = {
    testDir: './e2e',
    retries: process.env.CI ? 1 : 0,
    reporter: [
      ['html'],
      // 失敗したテストの理由を、Job SummaryとPRコメントへ出すために必要（reusable-ci.ymlの失敗の概要）
      ['json', { outputFile: 'playwright-report/results.json' }],
      ['monocart-reporter', {
        name: reportName,
        coverage: {
          // package-testと同じパスに出力する（check-coverage-threshold複合actionの既定）
          outputDir: './coverage',
          reports: [['json-summary'], ['console-summary']],
          entryFilter: makeEntryFilter(basePath),
          // node_modulesを除外し、自プロダクトのsrc/配下のみを対象にする
          sourceFilter: { '**/node_modules/**': false, 'src/**': true },
        },
      }],
    ],
    use: { baseURL: webServer ? webServer.url : process.env.E2E_BASE_URL },
    // coverageFixture.jsは、projectNameが'chromium'のときだけカバレッジを収集する
    projects: [
      { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
      ...(mobile ? [{ name: 'mobile-iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } }] : []),
    ],
    ...(webServer ? { webServer: { reuseExistingServer: !process.env.CI, ...webServer } } : {}),
    ...overrides,
  };
  return defineConfig(applyExecutablePath(applyBlockHosts(config, blockHosts)));
}

/** 環境変数PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATHが空でなければ、全projectのlaunchOptions.executablePathへ反映する */
function applyExecutablePath(config) {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (!executablePath || !Array.isArray(config.projects)) return config;
  return {
    ...config,
    projects: config.projects.map((project) => ({
      ...project,
      use: { ...project.use, launchOptions: { ...project.use?.launchOptions, executablePath } },
    })),
  };
}

/** blockHostsを全projectのlaunchOptions.argsへ足す。overridesで渡したprojects・argsも壊さない */
function applyBlockHosts(config, blockHosts) {
  const args = buildBlockHostsArgs(blockHosts);
  if (args.length === 0 || !Array.isArray(config.projects)) return config;
  return {
    ...config,
    projects: config.projects.map((project) => ({
      ...project,
      use: {
        ...project.use,
        launchOptions: { ...project.use?.launchOptions, args: [...(project.use?.launchOptions?.args ?? []), ...args] },
      },
    })),
  };
}
