# Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDBによるバックエンドAPIパターン

GitHub Pages等の静的ホスティングで配信するSPAを対象とする。専用の認証プロキシ層（[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)のLambda@Edge構成）を持たない構成である。フロントエンドが直接IdP（Firebase Authentication）のID Tokenを取得し、バックエンドAPI側でその都度検証する。uchi-stock（[bamiyanapp/uchi-stock](https://github.com/bamiyanapp/uchi-stock)）がベースである。そこからプロダクト固有の業務ロジック（在庫管理等）を除いた。他プロダクトでも再利用できるバックエンドAPI・認証・CI/CDの構成部分を切り出したものである。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：全体構成](lambda-api-firebase-auth-pattern-01.md)
- [2 / 4：フロントエンドでのID Tokenの扱い](lambda-api-firebase-auth-pattern-02.md)
- [3 / 4：CIのNode.jsバージョンとLambdaランタイムを一致させる](lambda-api-firebase-auth-pattern-03.md)
- [4 / 4：デプロイ運用（reusable-cd.ymlを使わない場合）](lambda-api-firebase-auth-pattern-04.md)
