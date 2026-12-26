# S3 + CloudFront + Cognito(Google) + Lambda@Edgeによる認証付き静的サイト配信パターン（3 / 4）

## 動的エンドポイントはキャッシュ対象から除外する

CloudFrontの`DefaultCacheBehavior`（`Managed-CachingOptimized`等）はキャッシュキーにcrawlクエリ文字列・Cookieを含まない。URLパスのみで判定するのが一般的である。ログインコールバックや管理API等「リクエストのたびに結果が変わる」動的パスにそのまま適用すると事故が起きる。あるリクエストへの応答（リダイレクト・一時的なエラー）が別のリクエストにそのまま返ってしまう（例: ログイン後に「invalid state」が誰がログインしてもTTLが切れるまで表示され続ける）。

Lambda@Edgeが処理する動的パス（コールバック・ログアウト・管理API等）がある。これらには個別に`CachingDisabled`（AWSマネージドポリシー）の`CacheBehaviors`を追加する。Lambda@Edge関数もそれぞれのパスへ関連付ける。1つのLambda関数を複数のキャッシュビヘイビアへ関連付ける場合がある。その際は`@silvermine/serverless-plugin-cloudfront-lambda-edge`（`lambdaAtEdge`を配列で指定）が使える。


## キャッシュヘッダー戦略

[`static-hosting-pattern.md`](../static-hosting-pattern.md)「キャッシュヘッダー戦略」と同じ（ログイン要否に関わらずS3 + CloudFrontのキャッシュ戦略は共通のため、重複記載しない）。


## 別オリジンのバックエンドAPIが必要な場合

音声対話・チャットボット連携等、重い処理やサードパーティAPI（LINE・Gemini等）との連携が必要な機能がある。これらは`site-stack`とは別のServerless serviceとして切り出す。API Gateway（HTTP API）+ Lambda + DynamoDBで構築する。

- **Lambda Function URLではなくAPI Gateway（HTTP API）を使う**: 理由は制約があるためである。匿名アクセス（`AuthType: NONE`）のLambda Function URLには制約がある。AWSアカウント側の制約で`403 Forbidden`を返すことがある。原因不明で、設定はすべて正しい状態でも解消しないケースがある。実績のあるAPI Gateway経由の公開エンドポイントの方が信頼できる。HTTP APIのペイロード形式（payload format 2.0）はFunction URLと同一のため、ハンドラー側の実装に違いは無い
- **クロススタックでのDynamoDBアクセス**: 別Serverless serviceが所有するテーブルへのアクセスを考える。CloudFormationの`Exports`が使えない（同一スタックではないため）。そのためARNを`Fn::Sub`で直接組み立てて最小権限を付与する。

  ```yaml
  iam:
    role:
      statements:
        - Effect: Allow
          Action:
            - dynamodb:GetItem
          Resource: !Sub "arn:aws:dynamodb:${AWS::Region}:${AWS::AccountId}:table/my-app-allowed-emails"
  ```

- **リージョンの統一**: `site-stack`のLambda@Edgeは`us-east-1`デプロイが必須（CloudFrontの制約）。バックエンドAPI側にリージョン制約は無いが、クロススタックでテーブルを参照する場合はクロスリージョンアクセスを避けるため同じ`us-east-1`に統一する方がシンプル
- **静的サイトのログインセッションとの接続**: ブラウザから別オリジンのバックエンドAPIへ直接fetchする場合を考える。`site-stack`のHttpOnly Cookie（`id_token`）はクロスオリジンでは自動送信されない。CognitoのJWTをそのまま渡すのではない。専用の短命Bearerトークンを`site-stack`側で発行する設計にする（[`short-lived-bearer-token-pattern.md`](../short-lived-bearer-token-pattern.md)）
- 課金・レート制限のある外部API呼び出しやトークン発行回数の上限管理が必要になる場合がある。その際は[`daily-rate-limit-pattern.md`](../../backend/ops-integration/daily-rate-limit-pattern.md)（`shared/lambda/dailyRateLimit.js`）を使う


## 必要なGitHub Secrets / Variablesの例

| 名前 | 用途 |
|---|---|
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | GitHub ActionsからAWSリソースを操作するIAMユーザーの認証情報（Organizationで設定済み。参照側での個別登録は不要。[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」参照） |
| `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` | Google Cloud ConsoleでCognito連携用に作成したOAuthクライアント |

S3バケット名・Cognitoドメインprefixは全AWSアカウント間・リージョン内でそれぞれグローバルに一意である必要があるため、既定値の重複時に上書きできるVariableとして用意しておく。
