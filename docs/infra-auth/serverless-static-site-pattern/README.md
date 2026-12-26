# S3 + CloudFront + Cognito(Google) + Lambda@Edgeによる認証付き静的サイト配信パターン

**標準索引（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)）からは外れた構成**。dev-standardsの標準では、ログインが必要な場合もフロントエンド自体は誰でも閲覧できるAPI単位認証（「2. ログイン」参照）とする。ホスティングはログイン要否によらずS3 + CloudFront（[`static-hosting-pattern.md`](../static-hosting-pattern.md)）に統一している。本ドキュメントは、サイトの閲覧自体をログイン必須にしたい（トップページ等を含め非公開にしたい）場合の構成として残す。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：全体構成](serverless-static-site-pattern-01.md)
- [2 / 4：なぜ2つのスタックに分けるか（循環依存の解消）](serverless-static-site-pattern-02.md)
- [3 / 4：動的エンドポイントはキャッシュ対象から除外する](serverless-static-site-pattern-03.md)
- [4 / 4：初回デプロイ時によくある失敗](serverless-static-site-pattern-04.md)
