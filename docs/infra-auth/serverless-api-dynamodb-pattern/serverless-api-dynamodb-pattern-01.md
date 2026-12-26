# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）

**デプロイツール（AWS SAM）自体は標準索引（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)）からは外れた構成**。標準ではバックエンドAPIのデプロイツールをOSLSに統一しており（「3. バックエンドAPI」参照）、本ドキュメントはAWS SAMによる実装例として残している。一方、**「認証パターン（Cognitoを使わない）」節の自社発行セッショントークン方式自体はデプロイツールと独立**している。OSLSベースのバックエンドと組み合わせて使う場合も標準構成として引き続き有効である（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)「2. ログイン」参照）。

Cognitoを使わず、初回ログイン時のみGoogle OAuthのIDトークンをバックエンドで検証する。以降はバックエンドが自社発行する長期セッショントークンで認証する、より小規模なプロダクト向けの構成である。


## アーキテクチャ

1つのAWS SAMテンプレート（`infra/template.yaml`）で、API・データストア・フロントエンド配信をまとめて管理する。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    Browser[Browser<br/>React/Vite SPA]
    Browser -->|"初回ログイン時のみ:<br/>POST /auth/session<br/>Bearer &lt;Google IDトークン&gt;"| APIGW
    Browser -->|"以降の全リクエスト:<br/>Bearer &lt;セッショントークン&gt;<br/>バックエンド発行、HS256 JWT"| APIGW[API Gateway<br/>HTTP API, ANY /proxy+]
    APIGW --> Lambda[Lambda<br/>単一関数、内部ルーティング]
    Lambda --> DynamoDB[DynamoDB<br/>テーブルはドメインごとに複数]

    Browser --> CloudFront[CloudFront]
    CloudFront --> S3[S3<br/>フロントエンドビルド成果物]
```

（mermaid記法のソースは畳み込んで維持する。理由・運用は[文書形式の規約](../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![アーキテクチャ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/serverless-api-dynamodb-pattern-01.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

- API・フロントエンド配信を同一SAMスタックにまとめることで、`sam deploy`一発でバックエンド・フロントエンドホスティングの整合性（CORSのAllowOrigin等）を保てる
- DynamoDBテーブルは`PAY_PER_REQUEST`課金にし、小規模プロダクトでの容量プランニングを不要にする


## バックエンドのコード構成

```
backend/src/
  handler.js              # Lambdaエントリポイント。DynamoDBクライアント・repository・
                           # service・authServiceの組み立てをここに閉じ込め、
                           # 他はAWS SDKに依存させない
  router.js                # パスパターンマッチ＋認証の一元化＋エラー→HTTPステータス変換
  lib/googleAuth.js        # Google IDトークンの検証のみ（verifyGoogleIdToken、DI可能）。
                           # ヘッダー解析は含まない純粋な検証関数
  lib/sessionToken.js      # セッショントークン（HS256 JWT）のsign/verify・
                           # authenticate(headers)実装（createSessionAuthenticator）
  services/authService.js  # Google IDトークンを検証し、セッショントークンを発行する
                           # （createAuthService().issueSessionFromGoogleIdToken）
  routes/index.js          # method+pathとhandlerの対応表。POST /auth/sessionのみ
                           # route.skipAuth: trueで認証前に呼ばれる
  services/*.js            # ビジネスロジック（AWS SDKに依存しない、単体テストしやすい）
  repositories/*.js        # DynamoDBアクセスの薄いラッパー（実装をテストでは差し替え可能にする）
```

- `handler.js`は`event`（API Gateway HTTP API, payload format 2.0）を受け取り`router.js`へ委譲する純粋な変換層。`router.handleRequest({ method, path, headers, body, query })`が実処理を行う
- `router.js`は、マッチしたルートの`handler`を呼ぶ前に必ず`authenticate(headers)`（セッショントークン検証）を実行する。失敗時は401を返す（認証をルーティングより手前で一元化）。`route.skipAuth: true`のルート（`POST /auth/session`のみ）はこれをスキップし、ハンドラへ生の`headers`を渡す。`services/*`が投げるエラーには`ValidationError`/`NotFoundError`/`UnauthorizedError`/`ForbiddenError`がある。これらはいずれも`statusCode`プロパティを持つ。これを、ここでHTTPレスポンスへ変換する。想定外の例外は、ログへ出力し、応答には固定文言を返す（`message`を応答へ載せない）
- `services/*`・`repositories/*`はコンストラクタ関数（`createXxxService(repository)`）でDIする設計にする。単体テストでは`repositories`をin-memory実装に差し替える（下記「テストパターン」参照）

### CORSとOPTIONSプリフライト

CORSはAPI Gateway（HTTP API）の`CorsConfiguration`側で処理し、Lambda側のレスポンスに`Access-Control-Allow-Origin`等は含めない。ただし`ANY /{proxy+}`ルートは`OPTIONS`メソッドにも一致してしまう。HTTP APIのCORS自動プリフライト応答（Lambda統合を経由しない仕組み）が働かず、プリフライトリクエストがLambdaまで転送される。`router.js`にOPTIONS用のルートは用意しないため、`handler.js`側で`method === "OPTIONS"`を最初に判定し204を返す。
