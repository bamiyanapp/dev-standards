# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）

Google IDトークン直接検証の認証ロジック（デプロイツール自体はAWS SAMの実装例、標準はOSLS）

本文は長さのため、見出し単位で6件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 6：アーキテクチャ](serverless-api-dynamodb-pattern-01.md)
- [2 / 6：認証パターン（Cognitoを使わない）](serverless-api-dynamodb-pattern-02.md)
- [3 / 6：ログインできるアカウントを限定する（OWNER_EMAILS）](serverless-api-dynamodb-pattern-03.md)
- [4 / 6：個人に結びつく項目の保持期間](serverless-api-dynamodb-pattern-04.md)
- [5 / 6：CI/CDのデプロイ固有事項](serverless-api-dynamodb-pattern-05.md)
- [6 / 6：テストパターン](serverless-api-dynamodb-pattern-06.md)
