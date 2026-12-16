# workflow変更の適用待ちパッチ

GitHub連携の権限では `.github/workflows/` をpushできないため、適用待ちの変更をパッチとして置く。
適用できる人が `git apply docs/pending-workflow-changes/auto-merge-and-consumer-health.patch` で取り込み、通常のPRで出す。適用後はこのディレクトリを削除する。

内容は次の3点である。

- 必須レビュー承認待ちで自動マージjobを失敗にせず、警告とPRコメントを残す（#1802、PR #1804のインライン複製側）
- `post_merge_workflows` 入力で、自動マージ後に配信workflowを `workflow_dispatch` で起動する（#1748・#1698）
- `consumer-ci-health` へ `BOT_TOKEN` を渡す（#1658）
