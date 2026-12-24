# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）

**デプロイツール（AWS SAM）自体は標準索引（[`standard-tech-stack.md`](standard-tech-stack.md)）からは外れた構成**。標準ではバックエンドAPIのデプロイツールをOSLSに統一しており（「3. バックエンドAPI」参照）、本ドキュメントはAWS SAMによる実装例として残している。一方、**「認証パターン（Cognitoを使わない）」節の自社発行セッショントークン方式自体はデプロイツールと独立**している。OSLSベースのバックエンドと組み合わせて使う場合も標準構成として引き続き有効である（[`standard-tech-stack.md`](standard-tech-stack.md)「2. ログイン」参照）。

Cognitoを使わず、初回ログイン時のみGoogle OAuthのIDトークンをバックエンドで検証する。以降はバックエンドが自社発行する長期セッショントークンで認証する、より小規模なプロダクト向けの構成である。Camp-Stock（[bamiyanapp/Camp-Stock](https://github.com/bamiyanapp/Camp-Stock)）で検証済み。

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

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![アーキテクチャ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/serverless-api-dynamodb-pattern-1.png?beb71737bdbeb49528789ad5abe978120c826f13)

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

![トークン交換フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/serverless-api-dynamodb-pattern-2.png?beb71737bdbeb49528789ad5abe978120c826f13)

- `verifyGoogleIdToken`は`oAuth2Client`を、`createSessionAuthenticator`は`secret`をそれぞれDI可能にしている。テストでは実際にGoogle APIへ通信しないfakeや固定secretへ差し替える
- **署名鍵（`SESSION_SECRET`）の用意**: 自動生成を検討した。AWS Secrets Managerの`AWS::SecretsManager::Secret`＋`GenerateSecretString`による方式である。しかしデプロイを実行するIAMユーザー（プロダクトごとに個別管理）が`secretsmanager:GetRandomPassword`権限を持っているとは限らない。権限が無い場合はスタック更新そのものが失敗する（Camp-Stock issue #212で実際に発生し、マージ済みのコードが本番へ反映されない状態が続いた）。下記「SAMテンプレートの要点」の通り、`GOOGLE_OAUTH_CLIENT_ID`と同じくGitHub Actions Secretsとして人間が一度だけ登録する運用に統一する。これによりAWS側のIAM権限追加を不要にする
- Cookie自体（保持期間・Secure属性の付け方等）の設計は変わらない。**Cookieに保存する値がGoogle IDトークンからセッショントークンへ変わる点のみが変更点**である。双方ともJWT形状（`header.payload.signature`）のため、E2Eテストのfake authenticator（下記「テストパターン」）はどちらの値が来ても区別せず動作する

### ログインできるアカウントを限定する（`OWNER_EMAILS`）

Googleログインは、Googleアカウントを持つ誰でも通れる。管理画面など、特定の人だけに限る用途では、許可するメールアドレスの一覧（許可リスト）を使う。環境変数は`OWNER_EMAILS`（カンマ区切り）とする。

- `POST /auth/session`でGoogleのIDトークンを検証したあと、メールアドレスが許可リストにあるかを確かめる。ない場合は403（例: `not_owner`）を返し、セッショントークンを渡さない。比較は大文字小文字を区別しない
- セッショントークンの中身（クレーム）には、`sub`に加えて`email`を入れる
- 各リクエストでも、セッションの`email`が許可リストにあるかを確かめる。期限内でも、リストから外したアカウントのセッションは、その場で使えなくなる
- メールアドレスは、署名を検証したIDトークン（`email_verified`が`true`のもの）からだけ取り出す。リクエストの本文や、クライアントが送る値は使わない
- 許可リストの値は人間にしか分からないため、人間が一度だけGitHub Actionsに登録する（SecretでもVariableでもよい）

## DynamoDBアクセスパターン

- `repositories/*.js`はDynamoDB Document Client（`@aws-sdk/lib-dynamodb`）の薄いラッパーである。`get`/`put`/`list`/`delete`に加え、属性単位の更新（`updateAttributes`）とキー条件による取得（`listByXxx`）を持つ。全体を`put`し直す更新や、全件`list`への依存は、同時更新での上書きと利用者数に比例した遅延を生む（[`serverless-api-integrity-checklist.md`](serverless-api-integrity-checklist.md)参照）
- `services/*.js`はrepositoryのインターフェースにのみ依存し、AWS SDKを直接importしない。これにより単体テストでは`test/helpers/inMemoryRepositories.js`（`Map`ベースの同じインターフェース実装）に差し替える。実DynamoDBへ一切アクセスせずにビジネスロジックを検証できる
- SAMテンプレート側は`DynamoDBCrudPolicy`（AWS SAM組み込みポリシーテンプレート）でLambda実行ロールへ必要最小限のCRUD権限のみを付与する

## 個人に結びつく項目の保持期間

単一テーブルに複数の種別の項目を置くと、一部の種別だけ期限を付け忘れても気づきにくい。machiasobiでは、期限の無い種別が2系統見つかった（[#1958](https://github.com/bamiyanapp/dev-standards/issues/1958)）。

### 書き込みの時点で期限を付ける

- 個人に結びつく項目は、書き込みの時点で`expiresAt`（UNIX時刻の秒、数値型）を付ける。あとから、まとめて付けない
- テーブル側は、`TimeToLiveSpecification`でTTLを有効にし、TTL属性に`expiresAt`を指定する。片方だけでは、項目は消えない
- 回数の数え上げなど、`UpdateItem`で項目を新しく作る処理でも、同じ更新の中で`expiresAt`を付ける
- TTLによる削除は遅れることがある。期限切れの項目を使わせない場合は、読み取り側でも`expiresAt`を確かめる

### 接頭辞と保持期間を1か所に書く

項目の種別は、キーの接頭辞で分かれる。接頭辞の一覧と、それぞれの保持期間を、プロダクトのプライバシーの文書（`docs/privacy.md`）に、1か所で書く。ほかの文書には書き写さず、リンクする。

次は書き方の例である。接頭辞と期間は架空のものである。

| 接頭辞 | 内容 | 個人に結びつくか | 保持期間 |
|---|---|---|---|
| `XXX#` | 利用者の操作の履歴 | 結びつく | 書き込みから30日 |
| `YYY#` | 利用者ごとの回数の数え上げ | 結びつく | 書き込みから2日 |
| `ZZZ#` | 全員に同じ内容を見せる設定 | 結びつかない | 期限なし（理由: 運用中ずっと使うため） |

一覧への追記漏れは、CIで検知できる。その場合は、一覧を`docs/retention.json`に書き、`docs/privacy.md`からリンクする。
書き方は、[`dynamodb-key-retention-check.md`](dynamodb-key-retention-check.md)を参照する。

### 期限の付け忘れを棚卸しする

接頭辞ごとに、`expiresAt`の無い項目の件数を数える。項目の値もキーも、読み出して表示しない。出力は、接頭辞と件数だけにする。

- `Scan`に`Select: "COUNT"`を指定すると、項目の中身は返らず、件数だけが返る
- 絞り込みには、`begins_with(PK, :prefix) AND attribute_not_exists(expiresAt)`を使う（キーの属性名が`PK`の場合）
- 結果は1MBごとに分かれる。`LastEvaluatedKey`が無くなるまで繰り返し、`Count`を合計する
- 一覧のどの接頭辞にも当たらない項目の件数も数える。0件でなければ、一覧への追記が漏れている
- 個人に結びつく接頭辞で1件以上あれば、書き込みの処理を直す。そのあとで、残っている項目の扱いを決める

### 新しい接頭辞を足すときの確認項目

- [ ] 一覧（プライバシーの文書、または`docs/retention.json`）に、接頭辞・内容・保持期間を追記した
- [ ] 個人に結びつく場合、その接頭辞で書き込むすべての処理で、`expiresAt`を付けた
- [ ] 期限なしにする場合、その理由を一覧に書いた
- [ ] 棚卸しの対象に、その接頭辞を入れた

## SAMテンプレートの要点

- `Globals.Function.Environment.Variables`にテーブル名・`GOOGLE_CLIENT_ID`・`SESSION_SECRET`をまとめて定義する。各Lambda関数（本パターンでは単一）へ自動的に環境変数として渡す
- `SESSION_SECRET`は`Parameters`に`NoEcho: true`の文字列パラメータ（例: `SessionSecret`）として定義する。`GoogleClientId`と同様に`sam deploy --parameter-overrides`で値を注入する（値の生成・登録手順は下記「CI/CDのデプロイ固有事項」参照）。`AWS::SecretsManager::Secret`の`GenerateSecretString`による自動生成という方法もある。しかしデプロイ実行用IAMユーザーに`secretsmanager:GetRandomPassword`権限が無いと失敗する。そのため標準としては採用しない
- フロントエンド配信（S3 + CloudFront）も同一テンプレートに含める
  - S3バケットは`PublicAccessBlockConfiguration`で完全非公開にする。CloudFrontの**Origin Access Control**（OAC、Origin Access Identity の後継）経由でのみ読み取りを許可する
  - SPAのクライアントサイドルーティング（`react-router-dom`の`BrowserRouter`）向けの設定である。CloudFrontの`CustomErrorResponses`でS3の403/404を200の`index.html`へフォールバックさせる
- `sam deploy --resolve-s3`で、SAMのデプロイ管理用S3バケットを自動作成・再利用させる（手動でのバケット管理が不要）

## CI/CDのデプロイ固有事項

[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)の`reusable-cd.yml`（semantic-releaseによるバージョニング）に続ける。参照側リポジトリ自身の`cd.yml`でプロダクト固有のデプロイジョブを実行する。

- `sam build` → `sam deploy` → スタック出力（API・S3バケット名・CloudFront distribution ID等）取得、という順序で進める
- 続けてフロントエンドビルド（`VITE_API_BASE_URL`にAPI出力を注入） → S3同期 → CloudFront invalidation、という順序で行う
- **キャッシュ制御の分離が必須**: `index.html`・Service Worker関連ファイル（`sw.js`等）は`--cache-control "no-cache"`にする。コンテンツハッシュ付きの`assets/*`は`--cache-control "public, max-age=31536000, immutable"`にする。分けないと、ブラウザにキャッシュされた古い`index.html`が削除済みの古いハッシュ付きアセットを参照し続ける
- **submodule取得の見落としに注意**: `dev-standards/shared/`配下の実体へsymlinkしているコンポーネントを使っている場合に注意する。`ci.yml`側だけでなく、参照側リポジトリ自身の`cd.yml`の`Checkout`ステップにも個別に`submodules: true`が必要である。`reusable-ci.yml`内のjobとは独立したチェックアウトのため、片方を直しても他方には及ばない。実際にこの見落としで`npm run build`が失敗する障害が発生した
- **Secretsの値をAIが直接確認できない運用への対応**: `GOOGLE_OAUTH_CLIENT_ID`・`SESSION_SECRET`のようなSecretがある。これらはClaude Codeからは書き込み専用で値を読めない。デプロイジョブ内で形式チェック（`GOOGLE_OAUTH_CLIENT_ID`は正規表現、`SESSION_SECRET`は最小文字数）＋値のハッシュ（先頭数文字のみ）をJob Summaryへ出力する。「意図した値に更新されているか」をハッシュの一致・不一致で人間がスマートフォンから確認できるようにする（値そのものは露出させない）
- **`SESSION_SECRET`の用意はAWS側の自動生成に頼らない**: セッショントークンの署名鍵は、AWSコンソールでのIAMポリシー変更を必要としない運用にする。`GOOGLE_OAUTH_CLIENT_ID`と同じ運用（人間が一度だけGitHub Actions Secretsへ登録し、CIが`--parameter-overrides`で注入）にする。ランダムな値の生成自体はClaude Codeがサンドボックス内で行う（例: `openssl rand -hex 32`）。生成した値をチャットで人間へ渡して登録してもらう（値自体はGitHub Secretsにのみ保存され、リポジトリのコードやコミット履歴には残さない）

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
- 詳細な呼び出し規約（スクリーンショット報告等）は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)「CIワークフロー」を参照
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
