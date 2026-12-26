# S3 + CloudFront + Cognito(Google) + Lambda@Edgeによる認証付き静的サイト配信パターン

**標準索引（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)）からは外れた構成**。dev-standardsの標準では、ログインが必要な場合もフロントエンド自体は誰でも閲覧できるAPI単位認証（「2. ログイン」参照）とする。ホスティングはログイン要否によらずS3 + CloudFront（[`static-hosting-pattern.md`](../static-hosting-pattern.md)）に統一している。本ドキュメントは、サイトの閲覧自体をログイン必須にしたい（トップページ等を含め非公開にしたい）場合の構成として残す。

ログインが必要な小規模な静的サイト（家族・チーム向けナレッジベース等、不特定多数への公開を想定しないもの）を、専用のバックエンドサーバーを持たずに構築するための構成。**OSLS**（`osls`パッケージ、[oss-serverless/osls](https://github.com/oss-serverless/osls)）でAWSリソースをコードとして定義する。OSLSはServerless Framework v4のライセンス変更を受けて採用した、v3系のままオープンソースで開発が継続されているフォークである。詳細は[`nextjs-static-lambda-pattern.md`](../nextjs-static-lambda-pattern/README.md)「OSLS vs Serverless Framework本家」を参照。examinationの`infra/`（[examination#6](https://github.com/bamiyanapp/examination/issues/6)）がベースである。そこからプロダクト固有の業務ロジック（LINE bot・面接の練習機能等）を除いた。他プロダクトでも再利用できるインフラ構成部分を切り出したものである。

**examinationは、この構成（手順1のログイン必須化）から既に移行済み**。[examination#437](https://github.com/bamiyanapp/examination/issues/437)がある。これで下記「## 認証フロー」の手順1（サイト閲覧そのもののログイン必須化）を廃止した。フロントエンドは誰でも閲覧できるdev-standards統一標準（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)「2. ログイン」）へ移行した。`auth-stack`（Cognito）・`site-stack`のLambda@Edge自体は引き続き使われている。ログインフロー（`/_login`・`/_callback`）や家族固有データを返す各APIのリクエスト単位認証（`/_me`等）の基盤としてである。手順2〜4（コールバック・トークン検証・ログアウト）やCSRF対策・セッション自動延長等の個別設計判断も、今なおexaminationが実装例である。ただし、「本パターン」の核である手順1（未認証時は静的コンテンツにも到達させない全リクエストゲート）は、examinationにはもう存在しない。サイト閲覧自体をログイン必須にしたい新規プロダクトは、このドキュメントの設計をそのまま採用する。実装の参照先には注意が必要である。examination#437より前のコミット（`infra/site-stack/functions/checkAuth.js`のリダイレクト分岐がまだ残っていた時点）を確認すること。

コードそのものの共有（symlink化）ではなく、**インフラ構成・設計判断の共有**が目的。実際の完全な実装例はexaminationの`infra/site-stack/`を参照する。


## 全体構成

| スタック | 役割 |
|---|---|
| `auth-stack` | Amazon Cognito（User Pool・Google Identity Provider・User Pool Client・Cognitoドメイン） |
| `site-stack` | S3バケット（静的サイトの格納先）・CloudFrontディストリビューション（Origin Access Control経由でS3へアクセス）・Lambda@Edge（`viewer-request`イベントで全リクエストの認証チェック）・DynamoDBテーブル（閲覧許可メールアドレス一覧） |

認証・配信を専用のバックエンドサーバーやコンテナ無しに実現でき、アクセスが無い間の実行コストがゼロに近い（Lambda@Edge・S3・CloudFrontはすべて従量課金）。
