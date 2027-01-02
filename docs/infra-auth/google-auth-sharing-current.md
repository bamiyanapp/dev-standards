# GoogleのClient IDの共通化と現状の方式

[Googleログインの共通化の方針](google-auth-sharing-design.md)の根拠である。確認日は2027-01-02である。

## Client IDを共通化できるか

| 方式 | 共通化 | 条件と注意 |
|---|---|---|
| Google Identity Services（IDトークン） | できる | 1つのウェブ用クライアントに全オリジンを登録する。サーバーは、共通のIDを`aud`として検証する |
| Cognito経由（OAuth 2.0／OIDC） | できる | 共通クライアントに、CognitoのリダイレクトURIを足す。シークレットをCognitoに渡す |
| Firebase Authentication | 条件付き | 下の説明を参照する |
| OAuth 2.0のアクセストークン（追加の権限あり） | 技術的にはできる。推奨しない | 同意画面と審査が、プロジェクト単位のため。アプリを分ける |

Firebaseは、独自のクライアントIDを自分のプロジェクトに持つ。
共通のIDを使うには、GoogleのIDトークンを取得して`signInWithCredential`へ渡す形にする。
別プロジェクトのIDは、Googleプロバイダーの設定の、外部クライアントIDに追加する（[Identity Platformの公式](https://docs.cloud.google.com/identity-platform/docs/web/google)）。
Firebaseのコンソールでの操作は、未確認である。

共通化するときの条件は、次のとおりである。

1. **`aud`では、アプリを区別できなくなる。** あるアプリが受け取ったIDトークンは、別のアプリのAPIでも通る。
2. そのため、どれか1つのアプリが乗っ取られると、他のアプリにも影響する。管理者用の画面は、Client IDを分ける案がある。
3. サーバーが発行した`nonce`を確かめると、漏れたトークンの使い回しを防げる。アプリのコードの乗っ取りは、防げない。
4. 同意画面は、プロジェクトで共通になる。`openid`・`email`・`profile`以外の権限を求めるアプリは、別のプロジェクトにする。
5. 追加の権限があると、未確認アプリの警告や、新しい利用者100人の上限の対象になりうる（[公式](https://support.google.com/cloud/answer/15549945)）。
6. 利用者の識別には、`sub`を使う。Googleの`sub`はClient IDを変えても同じである（[公開設定](https://accounts.google.com/.well-known/openid-configuration)の`public`）。

生成元の登録数の上限は、公式の説明で確認できなかった（未確認）。

## 現状の方式

[`site/apps.json`](../../site/apps.json)の公開リポジトリを読んで確認した。全アプリのコードを読めた。
Google Cloud Consoleの設定（プロジェクト、クライアントの数、登録済みの生成元）は、**不明**である。
同じ名前のSecretが、同じ値かどうかも、不明である。

| アプリ | 方式 | Client IDの渡し方 | ログイン後の状態 |
|---|---|---|---|
| Camp-Stock | Identity Services（IDトークン）、自前のLambdaで検証 | Secret `GOOGLE_OAUTH_CLIENT_ID` | 独自トークン（30日）。画面が書くCookie（`Path=/`） |
| examination | Cognito Hosted UI（Google・LINE）、Lambda@Edge | 同名のSecret（シークレットも） | HttpOnlyのCookie |
| uchi-stock | Firebase Authentication（ポップアップ） | Firebaseの設定値 | Firebase SDKが保存する |
| youtube-radar | Identity Services（アクセストークン。YouTubeの読み取り権限） | 同名のSecret | アクセストークン。更新トークンは持たない |
| toio-Racing-Lab | Identity Services（IDトークン）、自前のLambdaで検証 | 同名のSecret | 独自トークン。`localStorage` |
| opinion-map（管理画面のみ） | Identity Services（IDトークン）、自前で検証 | 同名のSecret | 独自トークン。`localStorage` |
| bird-finder | Identity Services（IDトークン）、自前で検証 | コードの定数。**空のため無効** | 「ログイン中」の印だけを保存する |
| machiasobi | Googleログインなし（運営画面はLINE） | — | — |
| 上記以外の9件 | Googleログインのコードは見つからない | — | — |

- Google Cloud Identity Platformを直接使うアプリは、見つからない。
- IDトークンの検証は、アプリごとに実装がある。共通の部品へ寄せる余地がある。
- `loginRequired`は、`true`がCamp-Stock・examination・youtube-radarの3件である。
- toio-Racing-Labは`false`だが、学習の依頼などでログインを使う。閲覧はログインなしでできる。
- この項目は、画面の「ログインが必要です」の表示に使う。一部の機能だけのログインは、`false`のままでよい。
