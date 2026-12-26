# 標準技術スタック（新規プロジェクトのクイックスタート）（3 / 5）

## 3. バックエンドAPI: 必要な場合のみ採用

バックエンドAPIが不要なプロダクトは本節を採用せず、フロントエンドのみで完結させる。標準構成はOSLS + Lambda + API Gateway + DynamoDBの1つ（ログインの有無・方式とは独立に使える。「2. ログイン」の各構成はどちらもこの基盤と組み合わせられる）。ホスティング（S3 + CloudFront、「4. ホスティング」）とは別スタックとしてデプロイする。

| 標準構成 | 詳細ドキュメント |
|---|---|
| OSLS + Lambda + API Gateway + DynamoDB（REST）。WebSocketによるリアルタイム双方向通信が必要な場合は、同じOSLSサービス内にAPI Gateway WebSocket APIを追加する | 基本構成: [`nextjs-static-lambda-pattern.md`](../../infra-auth/nextjs-static-lambda-pattern/README.md)「全体構成」のバックエンド部分。WebSocket追加: [`serverless-spa-pattern.md`](../../infra-auth/serverless-spa-pattern/README.md)「バックエンド」。Firebase Authenticationとの組み合わせ実装例: [`lambda-api-firebase-auth-pattern.md`](../../infra-auth/lambda-api-firebase-auth-pattern/README.md)。Google IDトークン直接検証との組み合わせ（認証ロジックのみ）: [`serverless-api-dynamodb-pattern.md`](../../infra-auth/serverless-api-dynamodb-pattern/README.md)「認証パターン（Cognitoを使わない）」 |

バックエンド実装上の個別パターン（採用した構成に応じて任意で組み合わせる）は以下のとおり。

- Node.js `https.request`のレスポンスボディ文字化け対策: [`https-response-buffer-encoding-pattern.md`](../../backend/api-data/https-response-buffer-encoding-pattern.md)
- LLM APIのdual-format JSON応答: [`llm-dual-format-response-pattern.md`](../../backend/api-data/llm-dual-format-response-pattern.md)
- 静的コンテンツのDynamoDB冪等同期: [`deterministic-seed-id-pattern.md`](../../backend/api-data/deterministic-seed-id-pattern.md)
- 実認証情報の無いサンドボックスからの本番データ調査・修正: [`sandboxed-agent-production-data-pattern.md`](../../ci-cd/test-quality/sandboxed-agent-production-data-pattern.md)
- 日次利用回数の上限: [`daily-rate-limit-pattern.md`](../../backend/ops-integration/daily-rate-limit-pattern.md)

<details>
<summary>バックエンドAPIの構成（RESTのみ・WebSocketを足す場合）（mermaid図）</summary>

```mermaid
graph TD
    subgraph OSLS[同じOSLSサービス]
        REST[API Gateway<br/>REST API] --> L1[Lambda<br/>業務ロジック]
        WS[API Gateway<br/>WebSocket API<br/>任意] --> L2[Lambda<br/>$connect・$disconnect・業務ルート]
    end
    Browser[ブラウザ] -->|HTTP| REST
    Browser <-->|"リアルタイム双方向<br/>（必要な場合のみ）"| WS
    L1 --> DDB[(DynamoDB)]
    L2 --> DDB
```

</details>

![バックエンドAPIの構成 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-03.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

### 検討済み: APIをCloudFront配下の同一オリジンで提供する構成は、標準にしない

`/api/*`のビヘイビアでAPIをCloudFront配下に置く案を検討し、標準には採らないと決めた（#1404、2026-11）。
同じ検討を繰り返さないため、理由を残す。

- 利点は、URLの埋め込み・CORS・プリフライトが要らなくなることである。
- 一方で、`/api/*`のキャッシュ設定を誤ると、他人の応答が返る事故になる。動的エンドポイントのキャッシュで、ログイン不能になった実例がある。
- 認証がCookieになるとCSRF対策が要り、短命Bearerトークンのパターンとの整理も要る。
- blue-green（stable/canary）では、フロントエンドとAPIの版の対応を、別に保つ仕組みが要る。
- WebSocketは対象外のままで、構成が二本立てになる。
- 現状の別オリジン構成は、CORSの許可オリジン制限と短命Bearerトークンで、支障なく運用できている。
- 参照側が個別に同一オリジンを選ぶのは妨げない。その場合の注意は、上の難所に従う。
