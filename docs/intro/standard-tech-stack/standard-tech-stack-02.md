# 標準技術スタック（新規プロジェクトのクイックスタート）（2 / 5）

## 2. ログイン（認証）: 必要な場合のみ採用

ログイン不要なプロダクトは本節を採用しない。必要な場合も、フロントエンド自体は誰でも閲覧できる状態を保ち（トップページ等での案内が必要なため）、API呼び出し単位で認証する。

| 標準構成 | 詳細ドキュメント |
|---|---|
| Firebase Authentication（Google SSO）+ API Gateway + Lambda（OSLS）+ DynamoDB | [`lambda-api-firebase-auth-pattern.md`](../../infra-auth/lambda-api-firebase-auth-pattern/README.md) |
| Google OAuthのIDトークンをバックエンドで直接検証 + API Gateway + Lambda（OSLS）+ DynamoDB（「3. バックエンドAPI」の標準構成と組み合わせる） | 認証ロジックは[`serverless-api-dynamodb-pattern.md`](../../infra-auth/serverless-api-dynamodb-pattern/README.md)「認証パターン（Cognitoを使わない）」を参照（同ドキュメントの実装例自体はAWS SAMだが、認証ロジック自体はデプロイツールと独立している） |
| LINEログイン（LIFF）+ API Gateway + Lambda（OSLS）+ DynamoDB（利用者の経路がLINEの場合） | [`line-login-liff-pattern.md`](../../backend/ops-integration/line-login-liff-pattern.md) |

サイトの閲覧自体（トップページ含め）を非公開にしたい場合は標準構成の対象外。[`serverless-static-site-pattern.md`](../../infra-auth/serverless-static-site-pattern/README.md)（Cognito + Lambda@Edgeによる全リクエスト認証ゲート）を個別に検討する。

<details>
<summary>ログインの選択肢ごとの流れ（mermaid図）</summary>

```mermaid
graph TD
    subgraph C["C. 標準外: サイト全体を非公開にする"]
        direction TB
        C1[ブラウザ] --> C2[CloudFront]
        C2 --> C3["Lambda@Edge<br/>Cognitoで全リクエストを認証"]
        C3 --> C4[S3]
    end
    subgraph B["B. Google IDトークンの直接検証（標準）"]
        direction TB
        B1[ブラウザ<br/>Googleでログイン] -->|"初回のみ: IDトークン"| B2[Lambda<br/>検証し、セッショントークンを発行]
        B2 --> B3[(DynamoDB)]
    end
    subgraph A["A. Firebase Authentication（標準）"]
        direction TB
        A1[ブラウザ<br/>Firebase SDKでログイン] -->|"毎回: ID Token"| A2[API Gateway + Lambda<br/>firebase-adminで検証]
        A2 --> A3[(DynamoDB)]
    end
```

</details>

![ログインの選択肢ごとの流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-02.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)
