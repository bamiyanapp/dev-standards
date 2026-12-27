# このリポジトリに含まれるもの（5 / 5）

- `scripts/claude-timeline.js`: 自動着手の、着手・PR作成・2回目以降のコミットの日時を、イシューのコメントに書き足す。詳細は[`claude-timeline.md`](../../ai-ops/auto-pickup/claude-timeline.md)を参照する。
- `.github/workflows/reusable-claude-repick.yml`: 待機したイシューを、ラベルの付け直しで、自動で拾い直す reusable workflowである。詳細は[`claude-auto-pickup.md`](../../ai-ops/auto-pickup/claude-auto-pickup/README.md)を参照する。
- `.github/workflows/reusable-cleanup-branches.yml`: 不要ブランチを一覧にし、削除する reusable workflowである。詳細は[`cleanup-branches-pattern.md`](../cleanup-branches-pattern.md)を参照する
- `.github/workflows/reusable-consumer-check.yml`: reusable workflowである。共有物の変更を、代表の参照側のlint・test・buildで検証する
- `.github/actions/lib/`: 複合action同士で共有するライブラリである
