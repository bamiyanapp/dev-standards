# E2Eテストのカバレッジ収集パターン（monocart-reporter）（3 / 5）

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

`coverageFixture.js`はsymlink経由でdev-standards submodule配下から読み込まれる。しかしNode（ESM）は既定でシンボリックリンクの実体パス（`dev-standards/`配下）を起点に`node_modules`を探索する。このため、参照側リポジトリの`node_modules`に存在する`@playwright/test`・`monocart-reporter`の解決に失敗することがある。エラー例は`Error: Cannot find package '@playwright/test'`である。`package.json`の`test:e2e`スクリプトへ`--preserve-symlinks`を付与して回避する。`vite.config.js`の`resolve.preserveSymlinks`と同種の問題である（[`shared-ui-components.md`](../../../frontend/shared-ui-components/README.md)参照）。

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
