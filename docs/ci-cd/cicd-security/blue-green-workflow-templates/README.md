# ブルーグリーン運用workflowテンプレート集

[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)で説明した設計を実際に動かすGitHub Actions workflowのコピー＆調整用テンプレートをまとめる。CloudFront Functionsのコードテンプレートは同ドキュメント側に掲載済みのため、本ドキュメントでは運用側のworkflow（自動昇格・手動per-stageデプロイ等）のみを扱う。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：共有インフラ初期デプロイワークフロー（deploy-infra.yml）](blue-green-workflow-templates-01.md)
- [2 / 4：運用状態の可視化ワークフロー（canary-status.yml）](blue-green-workflow-templates-02.md)
- [3 / 4：ルーティング実機検証ワークフロー（verify-bg-routing.yml）](blue-green-workflow-templates-03.md)
- [4 / 4：参考実装](blue-green-workflow-templates-04.md)
