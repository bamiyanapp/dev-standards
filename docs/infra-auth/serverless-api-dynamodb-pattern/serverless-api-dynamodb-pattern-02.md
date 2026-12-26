# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）（2 / 6）

## 認証パターン（Cognitoを使わない）

**自社発行セッショントークンが標準**。Googleが発行するIDトークンは有効期限が約1時間で、Google側の管理下にあり延長できない。これをそのまま長期間（例: 30日）Cookieへ保持しても、失効後は毎回強制ログアウトになる（Camp-Stock issue #201で顕在化）。Google IDトークンの検証は初回ログイン時のみに限定し、以降のAPIリクエストはバックエンドが発行する長期セッショントークンで認証する。

- フロントエンド: `@react-oauth/google`でGoogleのIDトークンを取得する。まず`POST /auth/session`（`Authorization: Bearer <Google IDトークン>`）でバックエンド発行のセッショントークンへ交換する。この交換には`frontend/src/api/client.js`の`exchangeGoogleIdTokenForSession`を使う。それ以降の`fetch`は`Authorization: Bearer <セッショントークン>`を使う。ログイン処理（`AuthContext.jsx`の`login()`）はこの交換を待つため非同期になる
- バックエンド（初回ログイン、`POST /auth/session`のみ）: `google-auth-library`を使う。`OAuth2Client.verifyIdToken({ idToken, audience: clientId })`でこれを行う。これでGoogle IDトークンを検証する。この検証には`backend/src/lib/googleAuth.js`の`verifyGoogleIdToken`を使う。`audience`にGoogle Cloud ConsoleのクライアントIDを指定することで、他のGoogleサービス向けに発行されたIDトークンを弾く。検証後、`backend/src/services/authService.js`がセッショントークン（HS256 JWT、`sub`にGoogleアカウントのユーザーIDを設定）を発行する。有効期限は`AuthContext.jsx`のCookie保持期間と一致させて返す
- バックエンド（それ以外の全リクエスト）: `backend/src/lib/sessionToken.js`の`createSessionAuthenticator({ secret })`を使う。これがセッショントークンを検証する。署名鍵`SESSION_SECRET`が一致しない・期限切れの場合は401を返す。Google APIへの通信は発生しない

この認証コード自体は `shared/lambda/googleSessionAuth.js` へ共通化済みである（#1832 候補21）。`verifyGoogleIdToken` と `createSessionTokens`（`signSessionToken`・`verifySessionToken`・`authenticate`）を提供する。symlink共有時に呼び出し側の `node_modules` を解決できない。そのため、`google-auth-library` の `OAuth2Client` と `jsonwebtoken` は呼び出し側でrequireして注入する。クライアントIDと署名鍵は環境変数等から渡し、共有コードには含めない。

<!-- jscpd:ignore-start -->
<details>
<summary>トークン交換フロー（mermaid図）</summary>

```mermaid
sequenceDiagram
    participant Frontend as フロントエンド
    participant Backend as バックエンド<br/>authService
    participant Google as Google

    Note over Frontend,Google: 初回ログイン
    Frontend->>Google: Google IDトークンを取得
    Frontend->>Backend: POST /auth/session<br/>Bearer（Google IDトークン）
    Backend->>Google: verifyIdToken（audience検証）
    Google-->>Backend: 検証結果
    Backend->>Backend: セッショントークン（HS256 JWT）を発行
    Backend-->>Frontend: セッショントークンを返す

    Note over Frontend,Backend: 2回目以降の全リクエスト
    Frontend->>Backend: 各APIリクエスト<br/>Bearer（セッショントークン）
    Backend->>Backend: createSessionAuthenticatorで検証<br/>（Google APIへの通信は発生しない）
    Backend-->>Frontend: レスポンス
```

</details>
<!-- jscpd:ignore-end -->

![トークン交換フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/serverless-api-dynamodb-pattern-02.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

- `verifyGoogleIdToken`は`oAuth2Client`を、`createSessionAuthenticator`は`secret`をそれぞれDI可能にしている。テストでは実際にGoogle APIへ通信しないfakeや固定secretへ差し替える
- **署名鍵（`SESSION_SECRET`）の用意**: 自動生成を検討した。AWS Secrets Managerの`AWS::SecretsManager::Secret`＋`GenerateSecretString`による方式である。しかしデプロイを実行するIAMユーザー（プロダクトごとに個別管理）が`secretsmanager:GetRandomPassword`権限を持っているとは限らない。権限が無い場合はスタック更新そのものが失敗する（Camp-Stock issue #212で実際に発生し、マージ済みのコードが本番へ反映されない状態が続いた）。下記「SAMテンプレートの要点」の通り、`GOOGLE_OAUTH_CLIENT_ID`と同じくGitHub Actions Secretsとして人間が一度だけ登録する運用に統一する。これによりAWS側のIAM権限追加を不要にする
- Cookie自体（保持期間・Secure属性の付け方等）の設計は変わらない。**Cookieに保存する値がGoogle IDトークンからセッショントークンへ変わる点のみが変更点**である。双方ともJWT形状（`header.payload.signature`）のため、E2Eテストのfake authenticator（下記「テストパターン」）はどちらの値が来ても区別せず動作する
