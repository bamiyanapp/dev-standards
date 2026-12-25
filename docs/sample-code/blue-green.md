# サンプルコード：ブルーグリーン運用

詳細は[`blue-green-workflow-templates.md`](../blue-green-workflow-templates.md)と
[`blue-green-stage-pattern.md`](../blue-green-stage-pattern.md)を参照する。

| パス | 用途 |
| --- | --- |
| [`docs/examples/blue-green-canary-status.yml`](../examples/blue-green-canary-status.yml) | 運用状態の可視化ワークフロー |
| [`docs/examples/blue-green-deploy-backend-stage.yml`](../examples/blue-green-deploy-backend-stage.yml) | バックエンドの手動per-stageデプロイ |
| [`docs/examples/blue-green-deploy-frontend-stage.yml`](../examples/blue-green-deploy-frontend-stage.yml) | フロントエンドの手動per-stageデプロイ |
| [`docs/examples/blue-green-deploy-infra.yml`](../examples/blue-green-deploy-infra.yml) | 共有インフラの初期デプロイ（S3とCloudFront） |
| [`docs/examples/blue-green-promote-canary-standalone.yml`](../examples/blue-green-promote-canary-standalone.yml) | カナリア自動昇格のスタンドアロン版 |
| [`docs/examples/blue-green-rollback-to-stable.yml`](../examples/blue-green-rollback-to-stable.yml) | 管理者によるstableへのロールバック |
| [`docs/examples/blue-green-set-canary-weight.yml`](../examples/blue-green-set-canary-weight.yml) | カナリア重みの手動変更 |
| [`docs/examples/blue-green-verify-bg-routing.yml`](../examples/blue-green-verify-bg-routing.yml) | ルーティングの実機検証 |
| [`docs/examples/blue-green-verify-stage-data-sharing.yml`](../examples/blue-green-verify-stage-data-sharing.yml) | ステージ間のデータ共有検証 |
| [`docs/examples/blue-green-viewer-request.js`](../examples/blue-green-viewer-request.js) | CloudFront Functionsのviewer-request関数 |
| [`docs/examples/blue-green-viewer-response.js`](../examples/blue-green-viewer-response.js) | CloudFront Functionsのviewer-response関数 |
