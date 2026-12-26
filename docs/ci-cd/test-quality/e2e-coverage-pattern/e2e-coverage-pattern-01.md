# E2Eテストのカバレッジ収集パターン（`monocart-reporter`）

`reusable-ci.yml`の`frontend-e2e-test`ジョブは「Show E2E coverage」ステップを持つ。このステップは`<frontend_dir>/coverage/coverage-summary.json`を読む。これは`package-test`のユニットテストカバレッジと同じ形式・パスである。読み取った値を使い、Job Summaryへの表示・`e2e_coverage_threshold`によるゲートを行う（README.md「入力パラメータ」参照）。

この仕組みは「Playwright側でその形式のファイルを実際に出力する」構成が各プロダクトで組まれていることが前提である。単に`enable_e2e_test: true`にしただけでは何も出力されない。「coverage/coverage-summary.json が見つからないため、カバレッジ表示をスキップします」というメッセージだけがJob Summaryに残る。この状態ではE2Eカバレッジが恒常的に算出できない（複数プロダクトで同じ症状が確認されている）。本ドキュメントは、この出力を実際に行うための具体的な設定手順を示す。


## 全体像

1. Playwrightの`reporter`に`monocart-reporter`を追加し、`coverage`オプションで出力先・レポート種別を指定する
2. `shared/e2e/coverageFixture.js`（本ドキュメント）をsymlinkする。各E2Eスペックファイルの`test`/`expect`をこれ経由のものへ差し替える。これによりテスト実行中のJS/CSSカバレッジをChrome DevTools Protocol経由で収集する。monocart-reporterのグローバルレポートへ追加する
3. ビルド成果物にソースマップを含める（`vite.config.js`の`build.sourcemap: true`）。無いとカバレッジがビルド後のバンドルファイル単位でしか集計されず、`coverage_check_per_file`によるソースファイル単位のゲートが機能しない


## 1. 依存関係の追加

```sh
npm install --save-dev monocart-reporter
```


## 2. `playwright.config.js`

設定そのものを、`shared/e2e/playwright.config.base.js`の`buildPlaywrightConfig()`として配布している。`coverageFixture.js`と対で正しく動く設定を、書き写させないためである。書き写しの過程で`entryFilter`が緩くなり、他アプリのコードがカバレッジへ混入する不具合が起きた（[bamiyanapp/dev-standards#1360](https://github.com/bamiyanapp/dev-standards/issues/1360)）。

```js
import { defineConfig, devices } from '@playwright/test';
import { buildPlaywrightConfig } from './playwright.config.base.js'; // symlink先

export default buildPlaywrightConfig({
  defineConfig,
  devices,
  reportName: 'アプリ名 E2E Report',
  basePath: '/サブパス/', // vite.config.jsのbaseと同じ値（必須）
});
```

- `defineConfig`・`devices`は、参照側のnode_modulesから解決させるため、引数で渡す
- `basePath`は必須である。未指定や、`/`で始まり`/`で終わる形でない場合は、例外を投げる
- `entryFilter`は、`new URL(entry.url).pathname.startsWith(`${basePath}assets/`)`である。`includes()`は使わない。`basePath: '/'`のとき、`includes('/assets/')`では別アプリにも一致してしまう。例えば`/other/assets/x.js`である
- 別オリジンのURLや、`data:`・`blob:`でも、例外を投げずに対象外にする
- jsonレポーター（下記「失敗の概要」）を含む
- `monocart-reporter`の`coverage`設定も含む。`outputDir: './coverage'`・`json-summary`・`sourceFilter`である


### 実行形態

- 本番環境に対して実行する場合は、環境変数`E2E_BASE_URL`を`baseURL`にする
- ローカルの`vite preview`に対して実行する場合は、`webServer`を渡す。`baseURL`は`webServer.url`になる

```js
export default buildPlaywrightConfig({
  defineConfig, devices, reportName: 'アプリ名 E2E Report', basePath: '/',
  webServer: { command: 'npm run preview', url: 'http://localhost:4173' },
  overrides: { retries: 2 }, // 任意。トップレベルを浅く上書きする
});
```

`coverage.outputDir`は`check-coverage-threshold`複合actionの`working-directory`からの相対パスで解決される。この`working-directory`は`frontend_dir`である。そのため、`./coverage`のままでよい（`reusable-ci.yml`側の変更は不要）。
