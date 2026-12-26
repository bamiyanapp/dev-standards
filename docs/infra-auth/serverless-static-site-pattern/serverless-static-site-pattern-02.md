# S3 + CloudFront + Cognito(Google) + Lambda@Edgeによる認証付き静的サイト配信パターン（2 / 4）

## なぜ2つのスタックに分けるか（循環依存の解消）

CloudFrontのドメイン名（`*.cloudfront.net`）はディストリビューション作成後は不変だが、作成前には分からない。一方Cognito User Pool ClientのCallback URL / Logout URLには実際のCloudFrontドメインを含める必要がある。一致しないとCognitoが認可リクエストを拒否する。この循環依存は1回のデプロイでは解消できない。デプロイスクリプト（例: `cd.yml`）側で以下の順序を取る。

1. 既存の`site-stack`があれば、そのCloudFrontドメインを取得する（無ければプレースホルダー）
2. その値で`auth-stack`をデプロイし、Cognitoの各種IDとシークレットを取得する
3. 取得した値からLambda@Edge用の設定ファイル（gitには含めない）を生成する
4. `site-stack`をデプロイし、実際のCloudFrontドメインを取得する
5. 手順1で使ったドメインと実際のドメインが異なる場合（＝初回ブートストラップ時のみ）、実ドメインで`auth-stack`をもう一度デプロイし、Callback URL / Logout URLを確定させる

2回目以降の通常デプロイでは手順1で既に正しいドメインが取れているため、手順5は実行されない（差分が無く即座に完了する）。

<details>
<summary>2スタック循環依存解消のデプロイ手順（mermaid図）</summary>

```mermaid
sequenceDiagram
    participant CD as デプロイスクリプト
    participant Auth as auth-stack<br/>Cognito
    participant Site as site-stack<br/>CloudFront

    CD->>Site: 1. 既存site-stackの<br/>CloudFrontドメインを取得
    alt 既存site-stackが無い
        Site-->>CD: プレースホルダー
    else 既存site-stackがある
        Site-->>CD: 実際のドメイン
    end
    CD->>Auth: 2. 取得した値でauth-stackをデプロイ
    Auth-->>CD: Cognito各種ID・シークレット
    CD->>CD: 3. Lambda@Edge用設定ファイルを生成
    CD->>Site: 4. site-stackをデプロイ
    Site-->>CD: 実際のCloudFrontドメイン
    CD->>CD: 手順1のドメインと実ドメインを比較
    alt 初回ブートストラップ時のみ（差分あり）
        CD->>Auth: 5. 実ドメインでauth-stackを再デプロイ<br/>Callback/Logout URLを確定
    else 2回目以降（差分なし）
        Note over CD: 手順5は実行されない
    end
```

</details>

![2スタック循環依存解消のデプロイ手順 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/serverless-static-site-pattern-02-1.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


## 認証フロー（Lambda@Edge、`viewer-request`イベント）

CloudFrontの`viewer-request`イベント（キャッシュヒット時も含め全リクエストで実行される）で動作するLambda@Edge関数が、静的サイトへの全アクセスをゲートする。

1. リクエストに有効な`id_token`Cookieが無い/検証に失敗した場合、元のパスを`state`パラメータに乗せてCognito Hosted UIのログイン画面へリダイレクトする
2. Googleでログインすると、Cognitoが認可コード付きでコールバックパス（例: `/_callback`）へリダイレクトしてくる。Lambdaが認可コードをトークン（`id_token`・`refresh_token`）に交換する。HttpOnly・Secure・SameSite=LaxのCookieとして保存した上で、元のパスへリダイレクトする
3. 以降のリクエストは`id_token`Cookieの署名（Cognito JWKS）・有効期限・audience/issuerを検証する。さらに`email`クレームが許可リスト（DynamoDB）に登録されているかを確認する。登録されていればS3オリジンへ通す
4. ログアウト用パスへアクセスすると、Cookieを失効させた上でCognito自体のセッションも切ってトップページへ戻す

<details>
<summary>認証フロー（mermaid図）</summary>

```mermaid
sequenceDiagram
    participant Browser as ブラウザ
    participant Edge as CloudFront<br/>Lambda@Edge
    participant Cognito
    participant S3

    Browser->>Edge: リクエスト
    alt id_token Cookieが無い/検証失敗
        Edge->>Browser: Cognito Hosted UIへ<br/>リダイレクト（stateに元パス）
        Browser->>Cognito: Googleでログイン
        Cognito->>Browser: 認可コード付きで<br/>コールバックパスへリダイレクト
        Browser->>Edge: コールバック（認可コード）
        Edge->>Cognito: 認可コードをトークンに交換
        Cognito-->>Edge: id_token・refresh_token
        Edge->>Browser: HttpOnly/Secure Cookieを保存し<br/>元のパスへリダイレクト
    else id_token Cookieが有効
        Edge->>Edge: 署名・有効期限・audience/issuerを検証
        Edge->>Edge: emailクレームが許可リストにあるか確認
        Edge->>S3: 許可されていればS3オリジンへ通す
        S3-->>Browser: レスポンス
    end

    Browser->>Edge: ログアウトパスへアクセス
    Edge->>Cognito: Cookie失効・セッションを切る
    Edge->>Browser: トップページへ戻す
```

</details>

![認証フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/serverless-static-site-pattern-02-2.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

このフローに付随する個別の設計判断は、それぞれ独立したドキュメントに切り出してある。新規に実装する場合は必ず参照すること。

- **ログインCSRF対策**: `state`のnonce検証をCookieに依存させると問題が起きる。Service Worker等のバックグラウンドリクエストによる上書きやITP（Safari）によるCookie破棄で「invalid state」が再発する。nonce自体をDynamoDBでサーバー側管理する（[`oauth-csrf-nonce-pattern.md`](../oauth-csrf-nonce-pattern.md)）
- **セッションの自動延長**: `id_token`失効後も`refresh_token`Cookieが有効な間はセッションを継続する。Googleへの完全な再ログインを経ずに、`grant_type=refresh_token`でトークンを再発行する
- **許可メールアドレスの管理**: GitHub Secrets等の静的な設定ではなく、DynamoDBテーブル（パーティションキー: `email`）で管理する。既に許可されたユーザー自身がサイト上のUIから追加・削除できるようにする。Lambda@Edgeの実行環境はエッジロケーションごとに独立しているため、許可判定を短時間（例: 60秒）キャッシュする設計にすると全世界への反映に若干のタイムラグが生じる点を織り込む
