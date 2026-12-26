# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）（6 / 6）

## テストパターン

- **単体テスト**: `test/helpers/inMemoryRepositories.js`のin-memory repositoryへ差し替える。実DynamoDB・実Google認証を使わずにservices層を検証する
- **E2Eテスト**: `backend/e2e/testServer.js`がある。本番`handler.js`と同じ`createRouter`/`buildRoutes`/serviceファクトリ関数を再利用する。`http.createServer`による最小限のラッパーである。in-memory repositoryと「実通信せず、JWTペイロードをbase64url decodeするだけ（署名検証なし）」のfake authenticatorに差し替えている。このfake authenticatorはGoogle IDトークン・セッショントークンのいずれの形状も区別せず信頼する。そのため、本番側の認証方式の切り替え（IDトークン直接検証→セッショントークン）に追随するコード変更は不要だった。Playwrightの`webServer`設定からこのテストサーバーを起動する。フロントエンドの`context.addCookies()`でE2E用のfakeセッショントークンをあらかじめセットする。これにより、実際のGoogle OAuthログインフロー・`POST /auth/session`交換を経由せずにE2Eテストを実行できる
- 上記のfake authenticator・fakeセッショントークン組み立ては、このパターンを採用するプロダクト間で共通化できる（Camp-Stock固有のロジックを含まない）。そのため、バックエンド側を`shared/e2e/fakeAuthenticator.js`（`createFakeAuthenticator()`）として切り出した。フロントエンド側は`shared/e2e/fakeSessionToken.js`（`createFakeSessionToken`/`loginAsE2EUser`）として切り出した。`shared/e2e/screenshot.js`と同様にsymlinkで提供する（[bamiyanapp/dev-standards#404](https://github.com/bamiyanapp/dev-standards/issues/404)）。参照側リポジトリの`sync-manifest.local.json`へ以下を追加する。

  ```json
  {
    "symlinks": [
      { "source": "shared/e2e/fakeAuthenticator.js", "target": "backend/e2e/fakeAuthenticator.js" },
      { "source": "shared/e2e/fakeSessionToken.js", "target": "frontend/e2e/fakeSessionToken.js" }
    ]
  }
  ```

  `backend/e2e/testServer.js`は`createFakeAuthenticator()`をこのファイルからimportする。`frontend/e2e/auth.js`側のログイン用ヘルパーは`loginAsE2EUser`をそのままre-exportするか薄くラップする。実際にセッショントークン（またはGoogle IDトークン）を保持しているCookie名（プロダクトごとに異なる）を`cookieName`引数で渡す。
- 詳細な呼び出し規約（スクリーンショット報告等）は[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「CIワークフロー」を参照
- **`OWNER_EMAILS`の用意**: ログインできるアカウントを限定する場合に、デプロイへ渡す。値は人間にしか分からないため、人間が一度だけGitHub Actionsへ登録する（SecretでもVariableでもよい）。デプロイジョブの最初で、未登録なら、足りない名前だけを出して止める（値は出さない）
- **`SESSION_SECRET`を登録せずに済ませる方式（任意）**: AWSのシークレットキーからHMAC-SHA256で導出できる
  - 長所: 登録が要らない。同じキーからは同じ値になるので、デプロイのたびにセッションが切れない
  - 注意点: AWSのキーを入れ替えると値が変わる。発行済みのセッションは使えなくなり、ログインし直しになる
  - 値は`::add-mask::`でログに出さない。`SESSION_SECRET`が登録されていれば、そちらを優先する
  - AWS側の自動生成（Secrets Manager）と異なり、追加のIAM権限は要らない

導出の例を次に示す（64文字の値になる）。

```sh
printf 'app-session-secret' | openssl dgst -sha256 -hmac "$AWS_SECRET_ACCESS_KEY" -r | cut -d' ' -f1
```


## 参考実装

具体的なコードは[bamiyanapp/Camp-Stock](https://github.com/bamiyanapp/Camp-Stock)の`backend/`・`infra/template.yaml`を参照。

Googleログインの許可リスト（`OWNER_EMAILS`）とOSLSでのデプロイの実装例は、[uchi-stock/opinion-map](https://github.com/uchi-stock/opinion-map)を参照。

- `backend/src/lib/googleAuth.ts`: GoogleのIDトークンの検証
- `backend/src/lib/jwt.ts`: セッショントークンの署名と検証
- `backend/serverless.yml`: OSLSのデプロイ定義
- `.github/workflows/deploy.yml`: 設定の確認、`SESSION_SECRET`の導出、デプロイ後の動作確認
