# S3 + CloudFront + Cognito(Google) + Lambda@Edgeによる認証付き静的サイト配信パターン（4 / 4）

## 初回デプロイ時によくある失敗

- **S3バケット名/Cognitoドメインprefixの重複**: `already exists`エラーが出た場合、別名を指定して再実行する
- **Lambda@Edgeの反映の遅延**: 作成・更新はCloudFrontの全エッジロケーションへ複製されるまで数分〜十数分かかることがある。デプロイ直後に想定と異なる挙動になる場合は時間を置いて再確認する
- **IAMユーザーの権限不足**: デプロイ用IAMユーザーには十分な権限が必要である。具体的にはS3・CloudFront・Cognito・Lambda・DynamoDB・IAM（Lambda実行ロール作成用）・CloudFormationへの権限である


## 実例

認証の汎用部分は、下の「共有コード（`shared/lambda`）」を使う。examination（`bamiyanapp/examination`）の`infra/`（`auth-stack/`・`site-stack/`・`bot-stack/`）が、それを使う実装例である。Cognito + Lambda@Edgeによるログインフロー・リクエスト単位認証部分を含む（詳細は同リポジトリの`infra/README.md`を参照）。ただし前述の通りexamination#437以降、「サイト閲覧自体を全リクエストでゲートする」手順1は実装していない。そのため、本パターンの完全な実装例としてはexamination#437より前のコミットを参照する必要がある。


## 共有コード（`shared/lambda`）

認証の汎用部分は、`shared/lambda`へ段階的に切り出している（#1378）。振る舞いは変えず、1モジュールずつ移す。
依存（DynamoDB・JWT検証等）は、npmを直接`require`せず、呼び出し側から注入する。

- `edgeHttp.js`: Cookieの解析・組み立て、リダイレクト・JSONの応答、URIの正規化、JSONボディの解析
- `redirectPath.js`: ログイン後の戻り先の検証（オープンリダイレクトの防止）
- `csrfNonce.js`: ログインCSRF対策のnonceの発行と、一度きりの消費（DynamoDBは注入する）
- `cognitoTokens.js`: 認可コード・refresh tokenの交換、id_tokenの検証、JWKSのキャッシュ（`jose`と設定値は注入する）
- `loginFlow.js`: Hosted UIへのリダイレクトと、コールバックの検証（上の2つを組み合わせる。検証後の許可判定とCookieの発行は、呼び出し側に残す）

`dailyRateLimit.js`と同じく、Lambda@Edgeからsymlinkで使える。
