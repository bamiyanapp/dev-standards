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

### 失敗の概要（Job Summary・PRコメント）

スマホオンリー環境では、HTMLレポート（zip）を閲覧できない。`reusable-ci.yml`の`frontend-e2e-test` jobは、失敗したテストの題名・エラーメッセージ・該当行を、Job SummaryとPRコメントへ出す（issue #1365）。

- `buildPlaywrightConfig()`は、jsonレポーター（`outputFile: 'playwright-report/results.json'`）を含む。自前の設定を使う場合は、同じレポーターを足す
- reporterは、設定ファイルの`reporter`配列へ足す。CLIの`--reporter`で足してはいけない。`--reporter`は設定ファイルの配列を丸ごと置き換えるため、`monocart-reporter`が外れて、E2Eカバレッジが出なくなる
- `results.json`が無いときは、警告を出してスキップする。失敗にはしない
- 再試行で成功したテスト（flaky）は、失敗とは別の見出しで、題名・ファイル・最初に失敗した試行のエラーを出す。失敗が0件でも出す（再試行でカバレッジが欠け、閾値で落ちたとき、原因のテストを特定するため。issue #1699）
- flakyだけのときは、Job Summaryにだけ出し、PRコメントはしない
- エラーメッセージのANSIエスケープシーケンスは除去する。`E2E_SECRETS_JSON`の値がメッセージに含まれていたら、伏せ字にする

### 計測対象の急変と、想定外のパスの検知

`check-coverage-threshold`複合actionは、率（%）に加えて、計測対象を確認する（issue #1366）。率だけを見ると、計測対象が意図せず広がっても、率が下がった回だけが閾値割れとして現れる。examinationでは、`entryFilter`の穴で他アプリのコードが混入し、`Branches`の分母が約123から8177へ跳ね上がった。原因の特定に約1週間かかった。

- **ファイル別の内訳**: 集計対象のファイルを、分母（statements）の大きい順に上位20件、Job Summaryへ表で出す。残りは件数で示す
- **想定外のパスの警告**: `node_modules`を含むパスと、`allowed-path-prefixes`（既定: `src/`）以外で始まるパスが1件でもあれば、警告する
- **分母の急変**: `baseline-total-file`にbaseブランチの`total`のJSONを渡すと、各指標の分母を比較する。2倍超または半分未満で警告し、5倍超または5分の1未満で失敗する（`total-warn-ratio`・`total-fail-ratio`で変更できる）。ベースラインが無ければ、比較をスキップする
- テスト対象のソースを大きく増減させたPRでは、正当な変化である。その場合は、PRにその旨を書く。mainへマージすれば、ベースラインが更新される

ベースラインの保存と取得（baseブランチへのpush時に専用ブランチへ保存し、PR時に取得して`baseline-total-file`へ渡す）は、`reusable-ci.yml`へまだ組み込んでいない。

## 3. `vite.config.js`にソースマップを追加

```js
export default defineConfig({
  build: {
    sourcemap: true,
  },
  // ...
});
```

ソースマップが無い場合、monocart-reporterはカバレッジをビルド後のバンドルファイル（`assets/index-xxxxx.js`等）単位でしか集計できない。ソースマップがあれば、実際の`src/App.jsx`等のソースファイル単位まで正しく遡って集計される（`coverage_check_per_file`によるファイル単位ゲートが機能するために必須）。

## 4. E2Eスペックファイルでカバレッジ収集fixtureを使う

`sync-manifest.local.json`へ追加してsymlinkする。

```json
{ "source": "shared/e2e/coverageFixture.js", "target": "frontend/e2e/coverageFixture.js" }
```

各スペックファイルのimportを`@playwright/test`から`./coverageFixture.js`へ差し替える。

```js
// 変更前
// import { test, expect } from '@playwright/test';

// 変更後
import { test, expect } from './coverageFixture.js'; // symlink
```

`coverageFixture.js`が自動fixtureとして各テストの前後で呼び出す。具体的には`page.coverage.startJSCoverage()`/`startCSSCoverage()`を呼ぶ。`stopJSCoverage()`/`stopCSSCoverage()`も呼ぶ。収集結果は`monocart-reporter`の`addCoverageReport()`でグローバルレポートへ追加する。Chromiumプロジェクト（`playwright.config.js`の`projects[].name`が`'chromium'`）を考える。それ以外では、`page.coverage`のChrome DevTools Protocol APIが使えない。そのため自動的に収集をスキップする（既存の`test`/`expect`と完全互換のため、既存のテストコード自体の変更は不要）。

### `NODE_OPTIONS=--preserve-symlinks`が必要

`coverageFixture.js`はsymlink経由でdev-standards submodule配下から読み込まれる。しかしNode（ESM）は既定でシンボリックリンクの実体パス（`dev-standards/`配下）を起点に`node_modules`を探索する。このため、参照側リポジトリの`node_modules`に存在する`@playwright/test`・`monocart-reporter`の解決に失敗することがある。エラー例は`Error: Cannot find package '@playwright/test'`である。`package.json`の`test:e2e`スクリプトへ`--preserve-symlinks`を付与して回避する。`vite.config.js`の`resolve.preserveSymlinks`と同種の問題である（[`shared-ui-components.md`](shared-ui-components.md)参照）。

```json
{ "scripts": { "test:e2e": "NODE_OPTIONS=--preserve-symlinks playwright test" } }
```

## 5. 動作確認

```sh
npm run build   # ソースマップ付きビルド
npm run test:e2e
cat coverage/coverage-summary.json   # totalと各src/*.jsxファイルのpctが入っていることを確認
```

`node_modules/**`のエントリが混入している場合は`sourceFilter`の設定を見直す。ソースファイル単位のエントリ（`src/components/Foo.jsx`等）が出てこない場合を考える。ビルド後のバンドルファイル単位（`assets/index-xxxxx.js`）しか出てこない場合である。その場合はソースマップが有効になっているか確認する。

## 複数アプリ構成（1リポジトリに複数の独立したSPA）の場合

examinationのように、1リポジトリに複数の独立したVite SPAを持つ構成がある。全アプリが同一の本番ドメイン上で動く場合、`entryFilter`を「リポジトリ名」単位ではなく**アプリごとの`base`パス**単位で絞る必要がある。

`buildPlaywrightConfig()`は、`basePath`を必須にして、アプリごとの`base`パスで絞る。

各アプリの呼び出し側（`playwright.config.js`）で、自身の`vite.config.js`と同じ`base`値を渡す。

```js
export default buildPlaywrightConfig({
  defineConfig,
  devices,
  reportName: 'アプリ名 E2E Report',
  basePath: '/サブパス/', // vite.config.jsのbaseと同じ値
});
```

`basePath`を渡さず全アプリで同じ`entryFilter`（例: `/assets/`のみでの判定）を使うとどうなるか。あるアプリのE2Eテスト実行中に、別アプリのJSが何らかの理由（Service Workerの先読み、ブラウザコンテキストの再利用等）で実行された場合、そのカバレッジまで巻き込まれてしまう。この結果、カバレッジの集計対象（`Total`）が通常時の数十倍に跳ね上がる異常が実際に発生した。examinationで2回再現している（bamiyanapp/examination#687、dev-standards#1360）。

## モバイルviewportでの実行

検証端末がスマートフォンのプロダクトでは、デスクトップ向けのE2Eだけでは見えない不具合がある。実例は、縦持ちでの横スクロールと、回転表示したcanvasによるタップの奪い合いである（shock-lab#444・#452）。

`buildPlaywrightConfig()`へ`mobile: true`を渡すと、iPhone 13相当のproject（`mobile-iphone`）を足せる。

```js
export default buildPlaywrightConfig({ defineConfig, devices, reportName: 'アプリ名 E2E Report', basePath: '/', mobile: true });
```

- ブラウザはWebKitではなくchromiumにする。CIのブラウザインストールをchromiumだけにするためである。
- `mobile-iphone`ではカバレッジを収集しない。収集は従来どおり`chromium`だけで行う。
- 画面の確認は`captureScreenshot`で記録し、PRコメントで確認する。スクリーンショット名にはproject名を付ける。デスクトップとモバイルで同名のファイルが上書きされるためである。
- モバイル専用のspecは、`testIgnore`でデスクトップのprojectから外す。

## Claude Codeサンドボックスでのローカル実行

サンドボックスでは、`npx playwright install`が`cdn.playwright.dev`への403で失敗する。egressプロキシの許可リスト外のためである。このコマンドは実行しない。

ブラウザは`/opt/pw-browsers/chromium`へ事前に入っている。環境変数で実行パスを指定すると、参照側のコードを変えずに実行できる。

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium npx playwright test --trace off
```

- 環境変数は、全projectの`use.launchOptions.executablePath`へ反映される。
- 未設定または空文字なら、何も変わらない。CIには影響しない。
- サンドボックスのchromiumでは、`--no-sandbox`が必要になる場合がある。その場合は、参照側の一時的な設定ファイルで`launchOptions.args`を足す。コミットはしない。

## 認証済みの状態を作る（`shared/e2e/auth.js`）

Cognito + Lambda@Edgeの認証パターン（[`serverless-static-site-pattern.md`](serverless-static-site-pattern.md)）を採るプロダクトでは、`loginWithCookies()`で、対話的なログインを自動操作せずに、認証済みの状態を作れる。事前に取得したrefresh token等を、Cookieとして注入する。

```js
import { loginWithCookies } from './auth.js'; // symlink先

test.beforeEach(async ({ context }) => {
  await loginWithCookies(context, { baseURL: process.env.E2E_BASE_URL, cookies: { refresh_token: process.env.E2E_REFRESH_TOKEN } });
});
```

- Cookie名は引数である。値を環境変数から直接読まない。どのSecretを使うかは、参照側が決める
- 値が空のCookieは注入しない。すべて空なら、例外を投げる。Secretが未設定であることに気づける

## 変更に関係するアプリだけE2Eを実行する（`enable_e2e_path_selection`）

E2Eが本番APIを叩く構成では、無関係なPRでも全アプリを回すと、日次上限（AI呼び出し等）を使い切る（#1705）。

`enable_e2e_path_selection: true`（`self_ref`も必要）を指定すると、PRの変更ファイルに関係する`e2e_packages`の要素だけを実行する。

- 要素に`paths`（globの配列）を足す。例: `{"dir":"app/voice-practice","paths":["shared/**","infra/bot-stack/functions/ai*.js"]}`
- 次のどれかに当てはまる要素を実行する: 自身のdir配下の変更、`paths`に一致する変更、`paths`を持たない要素
- `.github/workflows/`・ルートの`package.json`・`package-lock.json`の変更や、変更ファイルの取得失敗では、全要素を実行する
- 選択結果は、`E2E 対象の選択`ジョブのJob Summaryで確認できる
- 実行しなかった要素は、ジョブ自体がmatrixに現れない。pushイベント（main）では選択せず、全要素を実行する

## モックE2Eの本番への誤接続遮断（`blockHosts`）

APIをモックするE2Eでは、モックし損ねた呼び出しが本番APIへ届き、本番データを読み書きする事故が起き得る（uchi-stock#779）。`buildPlaywrightConfig()`の`blockHosts`へ本番APIのホスト名パターンを渡すと、Chromiumの`--host-resolver-rules`でDNS解決自体を遮断する。モック漏れは接続失敗としてテストで見つかる。

```js
export default buildPlaywrightConfig({
  defineConfig, devices, reportName: 'アプリ名 E2E Report', basePath: '/',
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/' },
  blockHosts: ['*.execute-api.ap-northeast-1.amazonaws.com'],
});
```

- 本番直結E2E（`E2E_BASE_URL`で実環境を叩く構成）では使わない。遮断対象は「モック構成で絶対に届いてはいけない先」だけにする
- Chromium系project専用である（host-resolver-rulesはChromiumの起動引数）

## 手動multi-context構成向けの補助（CSP・coverage・pageerror）

各テストが`browser.newContext()`でページを自分で作る構成では、自動fixture（`cspFixture.js`・`coverageFixture.js`）の監視対象にならない。次の部品をsymlinkして、ページごとに明示的に使う（dev-standards#1832候補13、karuta・shock-labの実装を一般化）。

- `shared/e2e/cspGuard.js`（`cspWatcher.js`も合わせてsymlinkする）: ページ作成直後に`startCspWatch(page)`を呼ぶ。`beforeEach`で`resetCspWatch()`、`afterEach`で`assertNoCspViolations()`を呼ぶ
- `shared/e2e/manualCoverage.js`: `startCoverage(page)`を最初の`goto`より前に呼ぶ。`stopCoverage(page, testInfo, { addCoverageReport })`を後始末で呼ぶ。`addCoverageReport`は参照側でimportして渡す。タイムアウトでページが閉じていても二次エラーを出さない。`finally`節の`closeContext(context)`も同じ理由で使う
- `shared/e2e/pageErrorFixture.js`（`pageErrorWatcher.js`も合わせてsymlinkする）: 自動fixture版。`pageerror`・`console.error`が1件でもあれば失敗させる。既知で無害なものは`test.use({ allowPageErrors: ['...'] })`で理由をコメントして狭く許し、全体の無効化（`allowAllPageErrors`）は最後の手段にする。手動構成では`watchPageErrors(page)`・`assertNoPageErrors(errors)`を直接使う

## axeによる動的アクセシビリティ検査（`shared/e2e/axeCheck.js`）

静的検査（jsx-a11y）やLighthouseのスコアでは、表示状態に依存する違反を拾えない。`@axe-core/playwright`を参照側のdevDependencyへ追加する。`runAxeCheck(page, testInfo, 'home-view', { AxeBuilder, knownViolationIds })`を呼ぶ。dev-standards#1832候補14で、karutaの実装を一般化した。

- 結果JSONを`e2e-axe-results/<name>.json`へ書き出し、Playwrightレポートへも添付する
- 既知違反IDリストに無い新規違反だけを失敗させる（ラチェット運用）。リストに残す違反は解消方針・残課題をissueで管理し、解消したらリストから外す。リストを増やす変更は、理由なしに通さない
- CI（Job Summary・PRコメント）への可視化は未実装である。結果JSONの置き場所を揃えてあるため、reusable-ci側で読む対応は別途行える

## 実例

uchi-stock（`bamiyanapp/uchi-stock`、issue #412・PR #413）が単一アプリ構成の実装例。examination（`bamiyanapp/examination`、issue #687）が複数アプリ構成の実装例。
