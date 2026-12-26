# API・データ

[バックエンド実装パターン](../README.md)の小分類である。

- [`https-response-buffer-encoding-pattern.md`](https-response-buffer-encoding-pattern.md): `https.request`のレスポンスボディ文字化け対策
- [`llm-dual-format-response-pattern.md`](llm-dual-format-response-pattern.md): LLM APIのdual-format JSON応答・パース救済
- [`deterministic-seed-id-pattern.md`](deterministic-seed-id-pattern.md): 静的コンテンツのDynamoDB冪等同期（決定的ID・seed同期モードの分類）
- [`dynamodb-safe-backfill-pattern.md`](dynamodb-safe-backfill-pattern.md): DynamoDBの安全なバックフィル・移行スクリプトパターン
- [`dynamodb-key-retention-check.md`](dynamodb-key-retention-check.md): DynamoDBのキー接頭辞と、保持期間の一覧（`docs/retention.json`）の突き合わせ検査
- [`shared-api-client.md`](shared-api-client.md): フロントエンド共通のAPIクライアント（`ApiError`・リトライ方針・クエリ組み立て）
- [`serverless-api-hardening-checklist/`](serverless-api-hardening-checklist/README.md): サーバーレスAPIの堅牢化チェックリスト（データ保護・ページネーション・公開APIの防御・監視等）
- [`anonymous-write-api-pattern.md`](anonymous-write-api-pattern.md): ログイン無しの公開書き込みAPIの不正データ対策（妥当性範囲チェック・回数上限・CORS・署名しない理由）
- [`sns-post-verification-pattern.md`](sns-post-verification-pattern.md): SNS投稿URLの検証パターン。X（oEmbed）・Instagram（スクリーンショットのLLM判定）・3値判定・許可リストとSSRF対策・使い回し防止
- [`security-headers-pattern/`](security-headers-pattern/README.md): CloudFront配信のセキュリティヘッダー標準（CSP・HSTS・ResponseHeadersPolicy・展開の順序）
- [`serverless-api-integrity-checklist.md`](serverless-api-integrity-checklist.md): サーバーレスAPIのデータ整合性・運用チェックリスト（認可・同時更新・親子削除・GSI・IAM等）
