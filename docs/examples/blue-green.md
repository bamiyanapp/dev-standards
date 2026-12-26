# サンプルコード：ブルーグリーン運用

詳細は[`blue-green-workflow-templates.md`](../ci-cd/cicd-security/blue-green-workflow-templates/README.md)と
[`blue-green-stage-pattern.md`](../ci-cd/cicd-security/blue-green-stage-pattern/README.md)を参照する。

| パス | 用途 |
| --- | --- |
| [`docs/examples/blue-green/blue-green-canary-status.yml`](blue-green/blue-green-canary-status.yml) | 運用状態の可視化ワークフロー |
| [`docs/examples/blue-green/blue-green-deploy-backend-stage.yml`](blue-green/blue-green-deploy-backend-stage.yml) | バックエンドの手動per-stageデプロイ |
| [`docs/examples/blue-green/blue-green-deploy-frontend-stage.yml`](blue-green/blue-green-deploy-frontend-stage.yml) | フロントエンドの手動per-stageデプロイ |
| [`docs/examples/blue-green/blue-green-deploy-infra.yml`](blue-green/blue-green-deploy-infra.yml) | 共有インフラの初期デプロイ（S3とCloudFront） |
| [`docs/examples/blue-green/blue-green-promote-canary-standalone.yml`](blue-green/blue-green-promote-canary-standalone.yml) | カナリア自動昇格のスタンドアロン版 |
| [`docs/examples/blue-green/blue-green-rollback-to-stable.yml`](blue-green/blue-green-rollback-to-stable.yml) | 管理者によるstableへのロールバック |
| [`docs/examples/blue-green/blue-green-set-canary-weight.yml`](blue-green/blue-green-set-canary-weight.yml) | カナリア重みの手動変更 |
| [`docs/examples/blue-green/blue-green-verify-bg-routing.yml`](blue-green/blue-green-verify-bg-routing.yml) | ルーティングの実機検証 |
| [`docs/examples/blue-green/blue-green-verify-stage-data-sharing.yml`](blue-green/blue-green-verify-stage-data-sharing.yml) | ステージ間のデータ共有検証 |
| [`docs/examples/blue-green/blue-green-viewer-request.js`](blue-green/blue-green-viewer-request.js) | CloudFront Functionsのviewer-request関数 |
| [`docs/examples/blue-green/blue-green-viewer-response.js`](blue-green/blue-green-viewer-response.js) | CloudFront Functionsのviewer-response関数 |
