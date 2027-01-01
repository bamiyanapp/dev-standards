# サーバーレスAPIのデータ整合性・運用チェックリスト

[`serverless-api-hardening-checklist.md`](../serverless-api-hardening-checklist/README.md)の続きである。Lambda + API Gateway + DynamoDB構成の棚卸しで繰り返し見つかった観点をまとめる。各観点に確認方法を1文で添える。

本文は長さのため、見出し単位で3件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 3：1. 認可と同時更新](serverless-api-integrity-checklist-01.md)
- [2 / 3：2. 親子レコードと複数書き込み](serverless-api-integrity-checklist-02.md)
- [3 / 3：5. IAMとデプロイ](serverless-api-integrity-checklist-03.md)
