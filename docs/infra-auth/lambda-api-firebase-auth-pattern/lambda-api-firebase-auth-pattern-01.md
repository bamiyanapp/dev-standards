# Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDBによるバックエンドAPIパターン

GitHub Pages等の静的ホスティングで配信するSPAを対象とする。専用の認証プロキシ層（[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)のLambda@Edge構成）を持たない構成である。フロントエンドが直接IdP（Firebase Authentication）のID Tokenを取得し、バックエンドAPI側でその都度検証する。uchi-stock（[bamiyanapp/uchi-stock](https://github.com/bamiyanapp/uchi-stock)）がベースである。そこからプロダクト固有の業務ロジック（在庫管理等）を除いた。他プロダクトでも再利用できるバックエンドAPI・認証・CI/CDの構成部分を切り出したものである。

対象は、家族・チーム等の限定的な範囲で使う小規模なWebプロダクト（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)と同様）。**フロントエンドの配信方式・UIフレームワークは対象外**である。uchi-stockはGitHub Pages配信・Bootstrap構成だが、これらは他プロダクトのReact/Vite/daisyUI構成と独立に選択できる。ログインなしで使えるアプリの場合や、[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)のようにサイト全体をログイン必須にしたい場合を考える。そちらのCognito + Lambda@Edge構成を検討すること。本パターンは「フロントエンド自体は誰でも閲覧でき、API呼び出し単位で認証する」構成に向く。


## 全体構成

| コンポーネント | 役割 |
|---|---|
| フロントエンド | 静的ホスティング（GitHub Pages等）で配信するSPA。Firebase Authentication SDK（Google SSO等）でログインし、取得したID TokenをAPIリクエストの`Authorization: Bearer <token>`ヘッダーに載せる |
| バックエンドAPI | API Gateway（REST API）+ AWS Lambda（`osls`でデプロイ、詳細は後述）。各ハンドラーで`firebase-admin` SDKによりID Tokenを検証し、UIDを取得する |
| データストア | DynamoDB（`PAY_PER_REQUEST`、アクセスが無い間の実行コストがゼロに近い） |

専用の認証プロキシ・セッションCookie管理を持たないため、[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)のような2スタック分割・循環依存の解消手順は不要。バックエンドAPIは単一のServerless serviceとして構築できる。


## PWA（ホーム画面追加）でのセッション永続化（iOS Safari ITP対策）

Firebase Authenticationはセッション状態をIndexedDBへ永続化する。しかしホーム画面に追加したPWA（standalone表示）には注意点がある。iOS SafariのITP（Intelligent Tracking Prevention）により消去されることがある。一定期間操作が無いとIndexedDB・localStorage等のスクリプト書き込み可能なストレージが対象になる。これに巻き込まれ、ログインセッションが意図せず切れる（uchi-stock issue #326）。

フロントエンドの初期化時に以下の対策を組み合わせる。

- `setPersistence(auth, browserLocalPersistence)`を明示的に呼び、Firebase Authのセッション永続化方式を確実に`local`にする
- `navigator.storage.persist()`でブラウザに永続ストレージを要求し、上記の自動消去対象になりにくくする（Safari 15.2+でサポート）。未対応環境ではAPI自体が存在しないため、呼び出し前に`navigator.storage?.persist`の存在チェックを行うフィーチャー検出が必須。付与されるかはブラウザの裁量であり確実な保証ではない

いずれもiOS Safariの内部実装に依存する挙動である。そのためサンドボックス環境やデスクトップブラウザでは再現・検証できず、実機（ホーム画面に追加したPWA、日を跨いだ放置後の起動）での確認が必要になる。


## ユーザー識別ロジック（優先順位）

バックエンドの各ハンドラーは、以下の優先順位でユーザーIDを特定する。

1. **Firebase ID Token**: `Authorization: Bearer <token>`ヘッダーから取得。`firebase-admin` SDKでトークンを検証しUIDを取得する。本番運用ではこれが必須経路
2. **テストモード**: 固定ヘッダー（例: `x-user-id: test-user`）が指定されている場合、認証なしでのアクセスを許可する。ログイン未済のユーザーが機能を試用するデモモード等に使う
3. **開発用fallback**: `x-user-id`ヘッダーをそのまま信頼する経路。開発・ローカルテストの利便性のためのみに存在し、環境変数（例: `ALLOW_INSECURE_USER_ID=true`）で明示的に有効化しない限り無効にする

`FIREBASE_SERVICE_ACCOUNT`環境変数にサービスアカウントキーのJSON文字列を設定し、Lambda実行環境で`firebase-admin`を初期化する。

テストモード（`x-user-id: test-user`）は**読み取り専用にする**。書き込みまで許すと、URLを知る誰もが共有領域を書き換えられ、書き込み量にも上限が無くなる。書き込み系のハンドラーの先頭で、解決したユーザーIDがテストユーザーなら403を返す。ローカル開発（2・3の環境変数が有効な場合）は除く。
