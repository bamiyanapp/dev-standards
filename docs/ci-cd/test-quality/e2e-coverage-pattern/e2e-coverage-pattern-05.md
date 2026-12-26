# E2Eテストのカバレッジ収集パターン（monocart-reporter）（5 / 5）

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
