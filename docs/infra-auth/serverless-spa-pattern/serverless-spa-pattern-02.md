# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン（2 / 4）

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

```yaml
  QuizRoomConnectionsTable:
    Type: AWS::DynamoDB::Table
    Properties:
      TableName: my-app-connections
      AttributeDefinitions:
        - AttributeName: connectionId
          AttributeType: S
        - AttributeName: roomId
          AttributeType: S
      KeySchema:
        - AttributeName: connectionId
          KeyType: HASH
      GlobalSecondaryIndexes: # ルーム内の全接続を逆引きするために必要
        - IndexName: roomId-index
          KeySchema:
            - AttributeName: roomId
              KeyType: HASH
          Projection:
            ProjectionType: ALL
      BillingMode: PAY_PER_REQUEST
      TimeToLiveSpecification:
        AttributeName: ttl
        Enabled: true
  ```
- **リアルタイム双方向通信が必要な機能はAPI Gateway WebSocket**を使う（`$connect`/`$disconnect`ルート＋業務ルート）。接続ごとの状態（役割・所属ルーム等）はDynamoDBで管理し、ブロードキャストは接続一覧をQuery（GSI）した上で`ApiGatewayManagementApi`へ個別送信する。この接続管理・ブロードキャスト部分には共通ロジックがある。内容は、接続取得、GSIによるルーム内接続一覧Queryである。加えて、`GoneException`（410）時の接続レコード自動掃除を含む個別送信、複数接続への一括配信、役割ガード＋catch共通化のラッパーでもある。これは`shared/lambda/webSocketBroadcast.js`としてsymlink共有できる。[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)と同様の索引は無いため、本ファイルから直接参照する。業務メッセージの内容自体（`type`ごとのディスパッチ処理等）はこの共通化の対象外である。フロントエンド側の設計知見は[`websocket-client-reconnect-pattern.md`](../websocket-client-reconnect-pattern.md)を参照
- **IAMは`provider.iam.role.statements`に必要最小限のアクションのみ列挙する**。例えば`dynamodb:Scan/Query/GetItem/PutItem/UpdateItem`を用途ごとに区別する。他の関数を非同期起動する（`lambda:InvokeFunction`）等、循環参照が起きる権限は関数専用のIAMロールへ分離する
- ハンドラーはフラット配置（`src/`を必ずしも作らない）でよい。REST用（`handler.js`）・WebSocket用（`xxxHandler.js`）・共通レスポンス生成程度の粒度に分ける。REST（HTTPプロキシ統合）ハンドラ向けの共通CORSレスポンス生成関数がある（`jsonResponse`/`badRequest`/`notFound`/`serverError`）。これらは`shared/lambda/httpResponse.js`としてsymlink共有できる。API Gateway側でCORSを設定する構成（[`serverless-api-dynamodb-pattern.md`](../serverless-api-dynamodb-pattern/README.md)）ではなく、Lambda側でCORSヘッダーを付与する構成向け。CORSヘッダーが不要な内部API向けには、別名の`plainJsonResponse(statusCode, body)`がある。認証まわりの共通部品も用意している。`shared/lambda/bearerToken.js`の`extractBearerToken`は、Authorizationヘッダーからトークンを取り出す。`shared/lambda/sharedSecret.js`の`isSameSecret`は、共有シークレットを定数時間で比較する。ここで`===`は使わない。デプロイ時にシークレットをJSONへ書き出す処理は、汎用の`scripts/generate-config-from-env.js`を使う。`--out`と`キー=環境変数名`を渡す。テスト用のダミー生成は`--ensure-test`を付ける
- 単体テストは**vitest + `aws-sdk-client-mock`**。

  ```js
  import { mockClient } from 'aws-sdk-client-mock';
  import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';

  const ddbMock = mockClient(DynamoDBDocumentClient);

  beforeEach(() => { ddbMock.reset(); });

  it('...', async () => {
    ddbMock.on(ScanCommand).resolves({ Items: [...] });
    // ...
  });
  ```

  実AWSリソースへは接続せず、コマンド単位でモックする。テストファイルはハンドラーと同じディレクトリに併置する
