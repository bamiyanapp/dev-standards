# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン（2 / 5）

## フロントエンド（`frontend/`）

- **Vite + React 19**。UIフレームワークは**Bootstrap 5.3を`index.html`のCDN `<link>`で読み込む**。これは[`client-only-vite-spa-pattern.md`](../../frontend/client-only-vite-spa-pattern/README.md)の標準フロントエンド構成と同じCSSフレームワークである。共通フォント・ダークモード対応・ボタン押下フィードバック等がある。これらは`shared/ui/bootstrap-theme.css`（[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)）をsymlinkして`@import`する
- PWA化する場合は`vite-plugin-pwa`を使う。

  ```js
  VitePWA({
    registerType: 'prompt', // 自動更新ではなく、ユーザー操作を経て更新する
    injectRegister: 'auto',
    manifest: { name, short_name, start_url: './', scope: './', display: 'standalone', icons: [...] },
    workbox: { cleanupOutdatedCaches: true },
  })
  ```

  `registerType: 'prompt'`を選ぶ場合、更新通知UI（`useRegisterSW`）は自前実装が必要になる。「操作中は更新ボタンを出さない」等のガードが要る場合がある。`main.jsx`でアプリ本体の兄弟としてグローバルマウントされたコンポーネントへ状態を伝える。`useSyncExternalStore`ベースの最小限store（例: 「印刷中かどうか」「プレイ中かどうか」等）経由で行う。props経由で直接つなげないため
- `build.sourcemap: true`を指定する（後述のE2E JSカバレッジのソースマッピングに必須）
- ディレクトリ構成: `views/`＝画面単位のコンポーネント、`components/`＝画面内で再利用する部品、`hooks/`＝状態・副作用ロジック、`utils/`＝純関数。**テストは実装と同じディレクトリに`*.test.jsx`/`*.test.js`を併置**する
- テストはvitest（jsdom環境）+ Testing Library。`vite.config.js`の`test.exclude`にE2E用ディレクトリ（例: `./e2e/**`）を追加し、vitestの既定`*.spec.js`マッチと衝突しないようにする
- **E2Eテスト（Playwright）はモックを作らず、実際にデプロイ済みのバックエンドAPIへ直結して実行する**。ローカル確認用の`npm run preview`サーバーのみがローカル動作で、APIは常に実環境を使う。これにより「モックとの乖離」による見落としを避けられる。一方、外部要因（バックエンドのコールドスタート・依存する外部AI/合成API等のレイテンシ）に起因する既知のflakyが発生し得る前提を受け入れる必要がある（対応の実例は後述のCI/CD節参照）
- E2Eの実行結果はスクリーンショット付きでPRへ自動投稿される（[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「1. CIワークフロー」参照）。開発環境がCLIから離れている（スマートフォンのみ等）場合でも、実装した画面をその場で目視確認できる


## バックエンド（`backend/`）

**Serverless Framework v3系（`osls`、OSS版フォーク。Serverless Dashboardへのログイン不要）+ AWS SDK v3**で構成する。

```yaml
service: my-app
plugins:
  - serverless-esbuild
package:
  individually: true
provider:
  name: aws
  runtime: nodejs24.x
  region: ap-northeast-1
custom:
  esbuild:
    external: [] # 動的importするネイティブ依存（例: @sparticuz/chromium）等、バンドル対象から除外したいパッケージ
  allowedOrigins: # CORS許可オリジンを1箇所で管理し、全httpイベントのcors.originsから参照する
    - https://example.github.io
    - http://localhost:5173 # npm run dev
    - http://localhost:4173 # npm run preview
functions:
  getPhrase:
    handler: handler.getPhrase
    events:
      - http:
          path: get-phrase
          method: get
          cors:
            origins: ${self:custom.allowedOrigins}
```

- **`serverless-esbuild` + `package.individually: true`**: 関数ごとに実際に使うコードだけをesbuildでバンドルしてからzip化する。理由は速度だけではない。npm workspaces（`install-strategy=nested`）構成で関数数が増えると、`node_modules`をそのまま個別zip化する素朴な方式では問題が起きる。CIランナーのファイルディスクリプタ上限（既定1024）を超えることがある。`EMFILE: too many open files`でデプロイが失敗する（zipサイズ縮小・コールドスタート改善も副次効果）。ネイティブ依存や動的importのみのパッケージ（Chromiumバイナリ等）は`custom.esbuild.external`でバンドル対象から除外し、実体ファイルのまま含める
- **DynamoDBは`BillingMode: PAY_PER_REQUEST`を既定にする**（低トラフィックなプロダクトでキャパシティプランニングが不要）。一時的・自動失効させたいデータ（キャッシュ、無人ルーム等）は`TimeToLiveSpecification`でTTL属性を設定する。
