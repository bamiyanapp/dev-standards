# ブルーグリーン運用workflowテンプレート集（4 / 4）

## 参考実装

具体的な実装の経緯・issue番号は[bamiyanapp/karuta](https://github.com/bamiyanapp/karuta)の各workflowファイルを参照する。対象は以下である。

- `.github/workflows/deploy-infra.yml`
- `promote-canary.yml`
- `canary-status.yml`
- `rollback-to-stable.yml`
- `set-canary-weight.yml`
- `verify-bg-routing.yml`（`verify-stable-fallback.yml`の検証項目を統合済み）
- `verify-stage-data-sharing.yml`
- `deploy-backend-stage.yml`
- `deploy-frontend-stage.yml`
