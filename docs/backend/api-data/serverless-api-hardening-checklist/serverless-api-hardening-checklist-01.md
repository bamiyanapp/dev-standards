# サーバーレスAPIの堅牢化チェックリスト

Lambda + API Gateway + DynamoDB構成のプロダクトで、lint・カバレッジ等の機械的な基準を満たしても残りやすい課題をまとめる。[`ai-driven-app-inventory-phase.md`](../../../ai/ai-driven-app-inventory-phase.md)（フェーズ5: 品質課題の棚卸しとリファクタリング）で、棚卸しの観点として使う。

各項目は、参照側リポジトリの棚卸しで実際に見つかったものである。いずれも通常の動作確認では表面化しない。データ量の増加・外部サービスの不調・誤操作が起きて初めて問題になる。


## 1. データ保護（DynamoDB）

利用者が入力したデータを持つテーブルに、以下が設定されているか確認する。

- ポイントインタイムリカバリ（`PointInTimeRecoverySpecification`）
- 削除保護（`DeletionProtectionEnabled`）
- `DeletionPolicy: Retain`と`UpdateReplacePolicy: Retain`の両方

`DeletionPolicy`だけでは不足する。キー定義の変更等でテーブルが置換されるとき、旧テーブルの扱いを決めるのは`UpdateReplacePolicy`である。

TTLで自動失効する一時データ（セッション、ワンタイムコード、回数カウンタ等）のテーブルは対象外でよい。

注意点は2つある。

- `Retain`を付けたテーブルは、スタックを削除しても残る。テーブル名を固定している場合、スタックの再作成は同名テーブルの存在により失敗する。既存テーブルをスタックへ取り込む手順を、プロダクトの文書に書いておく
- 復元の手順は実際に1回試す。ポイントインタイムリカバリは別名の新しいテーブルへ復元する仕組みであり、元のテーブルへ書き戻す処理が別途要る

新規テーブルの漏れは、CIで検知できる。`enable_dynamodb_protection_check`を使う。入力と除外の方法は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)を参照する。

IAMの過剰な権限・S3の公開・HTTPSの未強制は、`enable_iac_check`で検知できる。入力は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)を参照する。


## 2. 全件取得（Query・Scanのページネーション）

DynamoDBは1回の応答を1MBで打ち切る。`LastEvaluatedKey`を見ずに`Items`だけを使うと、データが増えた時点で結果が黙って欠ける。

`Scan`に`FilterExpression`を付けている箇所は特に注意する。打ち切りはフィルタ適用前の読み取り量で決まる。該当する行が少なくても、テーブル全体が1MBを超えると取りこぼす。

確認方法は、`QueryCommand`・`ScanCommand`の呼び出し箇所を検索し、`LastEvaluatedKey`を処理しているかを見ることである。

全件取得には`shared/lambda/dynamoPagination.js`の`queryAll`・`scanAll`を使う。
- 件数の上限（`maxItems`、既定10000）を超えたら、黙って打ち切らず例外を投げる
- 取得しながら処理する用途（全削除等）は、1ページずつ返す`queryPages`・`scanPages`を使う
- `Limit`付きの`Query`は「先頭N件が欲しい」意図のことがある。置き換えは呼び出し箇所ごとに意図を確認する
- 多数の項目の書き込み・取得は`shared/lambda/dynamoBatch.js`の`batchWriteAll`・`batchGetAll`を使う。25件・100件への分割と、未処理分を再試行する

影響が大きいのは、全件を対象にする処理である。退会時のデータ全削除、一括更新、件数の集計等が該当する。一部だけ処理して成功を返すと、失敗に気づけない。安全な一括処理の書き方は[`dynamodb-safe-backfill-pattern.md`](../dynamodb-safe-backfill-pattern.md)を参照する。
