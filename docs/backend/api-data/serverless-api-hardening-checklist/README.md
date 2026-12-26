# サーバーレスAPIの堅牢化チェックリスト

Lambda + API Gateway + DynamoDB構成のプロダクトで、lint・カバレッジ等の機械的な基準を満たしても残りやすい課題をまとめる。[`ai-driven-app-inventory-phase.md`](../../../ai/ai-driven-app-inventory-phase.md)（フェーズ5: 品質課題の棚卸しとリファクタリング）で、棚卸しの観点として使う。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：1. データ保護（DynamoDB）](serverless-api-hardening-checklist-01.md)
- [2 / 4：3. 公開エンドポイントの防御](serverless-api-hardening-checklist-02.md)
- [3 / 4：4. 外部API呼び出し（LLM等）](serverless-api-hardening-checklist-03.md)
- [4 / 4：実例](serverless-api-hardening-checklist-04.md)
