# API・データ

[バックエンド実装パターン](../README.md)の小分類である。

## APIとデータの形

- [`https-response-buffer-encoding-pattern.md`](https-response-buffer-encoding-pattern.md): `https.request`のレスポンスボディ文字化け対策
- [`llm-dual-format-response-pattern.md`](llm-dual-format-response-pattern.md): LLM APIのdual-format JSON応答・パース救済
- [`deterministic-seed-id-pattern.md`](deterministic-seed-id-pattern.md): 静的コンテンツのDynamoDB冪等同期（決定的ID・seed同期モードの分類）
- [`dynamodb-safe-backfill-pattern.md`](dynamodb-safe-backfill-pattern.md): DynamoDBの安全なバックフィル・移行スクリプトパターン
- [`history-owner-actor-pattern.md`](history-owner-actor-pattern.md): 履歴レコードの所有者と操作者を分ける（読み取りの絞り込みキー・テストの観点・既存データ補正の判断）
- [`deadline-index-pattern.md`](deadline-index-pattern.md): 締め切り索引で、定期処理の全走査を避ける（索引項目・トランザクション・2段階の移行）
- [`atomic-history-update-pattern.md`](atomic-history-update-pattern.md): 履歴と集計の原子更新（条件の付け方・失敗の変換・派生値の再計算）
- [`average-rate-observation-pattern.md`](average-rate-observation-pattern.md): 平均レートの算出で、観測開始からの経過を分母にする（1件のみ・経過不足・旧データの扱い）
- [`adjustment-history-pattern.md`](adjustment-history-pattern.md): 直接修正（棚卸し）を調整履歴として残す（差分と絶対値・基準の扱い・状態の復元）
- [`dynamodb-key-retention-check.md`](dynamodb-key-retention-check.md): DynamoDBのキー接頭辞と、保持期間の一覧（`docs/retention.json`）の突き合わせ検査
- [`shared-api-client.md`](shared-api-client.md): フロントエンド共通のAPIクライアント（`ApiError`・リトライ方針・クエリ組み立て・`fetch`直接使用の警告）

## 安全と共有部品

- [`serverless-api-hardening-checklist/`](serverless-api-hardening-checklist/README.md): サーバーレスAPIの堅牢化チェックリスト（データ保護・ページネーション・公開APIの防御・監視等）
- [`anonymous-write-api-pattern.md`](anonymous-write-api-pattern.md): ログイン無しの公開書き込みAPIの不正データ対策（妥当性範囲チェック・回数上限・CORS・署名しない理由）
- [`public-endpoint-throttling-pattern.md`](public-endpoint-throttling-pattern.md): 公開エンドポイントのスロットリング標準値と設定例（SAM・OSLS・設定漏れの検査）
- [`log-replay-score-verification-pattern.md`](log-replay-score-verification-pattern.md): 対戦・操作ログの再生によるスコア・勝敗の検証（不整合の検出・400時に副作用を起こさない順序・テスト観点）
- [`sns-post-verification-pattern.md`](sns-post-verification-pattern.md): SNS投稿URLの検証パターン。X（oEmbed）・Instagram（スクリーンショットのLLM判定）・3値判定・許可リストとSSRF対策・使い回し防止
- [`security-headers-pattern/`](security-headers-pattern/README.md): CloudFront配信のセキュリティヘッダー標準（CSP・HSTS・ResponseHeadersPolicy・展開の順序）
- [`serverless-api-integrity-checklist/`](serverless-api-integrity-checklist/README.md): サーバーレスAPIのデータ整合性・運用チェックリスト（認可・同時更新・親子削除・GSI・IAM等）
- [`llm-common-foundation.md`](llm-common-foundation.md): LLM共通基盤（言語に依存しない契約・JavaScriptの共通部品・プロダクトの採用状況）
- [`lambda-shared-adoption.md`](lambda-shared-adoption.md): Lambda共有部品の採用（部品と採用の目安・移行の順序）
- [`validation-schema-sharing.md`](validation-schema-sharing.md): 検証スキーマの共有（比較と決定・使い方）
- [`s3-upload-pattern.md`](s3-upload-pattern.md): S3アップロードのパターン（期限・上限・形式・孤児の掃除）

## 契約と運用の標準

- [`api-contract-types-pattern.md`](api-contract-types-pattern.md): APIの型を契約ファイル1か所にまとめるパターン（型だけのファイル・記録の型を見せない・画面は再exportだけ）
- [`unused-dynamodb-index-pattern.md`](unused-dynamodb-index-pattern.md): 未使用のDynamoDBインデックスの棚卸しと削除（参照の確認・実行ロール・別PRと手動確認）
- [`lambda-package-dependency-check.md`](lambda-package-dependency-check.md): Lambda配布物に依存が含まれることの検証（ワークスペースでの巻き上げ・インストール方法の比較・検証スクリプト）
