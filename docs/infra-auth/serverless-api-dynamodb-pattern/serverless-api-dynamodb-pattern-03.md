# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）（3 / 6）

### ログインできるアカウントを限定する（`OWNER_EMAILS`）

Googleログインは、Googleアカウントを持つ誰でも通れる。管理画面など、特定の人だけに限る用途では、許可するメールアドレスの一覧（許可リスト）を使う。環境変数は`OWNER_EMAILS`（カンマ区切り）とする。

- `POST /auth/session`でGoogleのIDトークンを検証したあと、メールアドレスが許可リストにあるかを確かめる。ない場合は403（例: `not_owner`）を返し、セッショントークンを渡さない。比較は大文字小文字を区別しない
- セッショントークンの中身（クレーム）には、`sub`に加えて`email`を入れる
- 各リクエストでも、セッションの`email`が許可リストにあるかを確かめる。期限内でも、リストから外したアカウントのセッションは、その場で使えなくなる
- メールアドレスは、署名を検証したIDトークン（`email_verified`が`true`のもの）からだけ取り出す。リクエストの本文や、クライアントが送る値は使わない
- 許可リストの値は人間にしか分からないため、人間が一度だけGitHub Actionsに登録する（SecretでもVariableでもよい）


## DynamoDBアクセスパターン

- `repositories/*.js`はDynamoDB Document Client（`@aws-sdk/lib-dynamodb`）の薄いラッパーである。`get`/`put`/`list`/`delete`に加え、属性単位の更新（`updateAttributes`）とキー条件による取得（`listByXxx`）を持つ。全体を`put`し直す更新や、全件`list`への依存は、同時更新での上書きと利用者数に比例した遅延を生む（[`serverless-api-integrity-checklist/README.md`](../../backend/api-data/serverless-api-integrity-checklist/README.md)参照）
- `services/*.js`はrepositoryのインターフェースにのみ依存し、AWS SDKを直接importしない。これにより単体テストでは`test/helpers/inMemoryRepositories.js`（`Map`ベースの同じインターフェース実装）に差し替える。実DynamoDBへ一切アクセスせずにビジネスロジックを検証できる
- SAMテンプレート側は`DynamoDBCrudPolicy`（AWS SAM組み込みポリシーテンプレート）でLambda実行ロールへ必要最小限のCRUD権限のみを付与する
