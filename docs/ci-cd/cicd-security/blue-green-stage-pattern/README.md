# ブルーグリーン（stable/canary）デプロイパターン

S3+CloudFrontによるブルーグリーン（stable/canary）デプロイパターンである。CloudFront Functions重み付けルーティング・カナリア直列化・自動昇格を使う。DynamoDBスキーマ互換性も組み合わせる。

本文は長さのため、見出し単位で6件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 6：全体構成](blue-green-stage-pattern-01.md)
- [2 / 6：CloudFront Functionsによる重み付けルーティング](blue-green-stage-pattern-02.md)
- [3 / 6：自動昇格・管理者ロールバック・詰まりの自動解消](blue-green-stage-pattern-03.md)
- [4 / 6：自動昇格ワークフローの判定マトリクス](blue-green-stage-pattern-04.md)
- [5 / 6：運用状態の可視化とバージョン不整合検知](blue-green-stage-pattern-05.md)
- [6 / 6：導入手順](blue-green-stage-pattern-06.md)
