# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン

専用のバックエンドAPI・リアルタイム双方向通信（WebSocket等）が必要な、ログイン不要の小規模〜中規模プロダクト向けの構成。karuta（[bamiyanapp/karuta](https://github.com/bamiyanapp/karuta)）から、プロダクト固有の業務ロジックを除いた、他プロダクトでも再利用できるアーキテクチャ・設定パターンを切り出したもの。

[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)（S3 + CloudFront + Cognitoによる認証付き静的サイト配信）とは異なる系統。ログイン・独自ドメイン配信が不要な場合がある。代わりに「サーバー側で状態を持つ独自API」「複数クライアント間のリアルタイム同期」が必要な場合はこちらを選ぶ（使い分けは[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)参照）。

コードそのものの共有（symlink化）ではなく、**モノレポ構成・インフラ構成・設計判断の共有**が目的。実際の完全な実装例はkarutaの`frontend/`・`backend/`を参照する。


## 全体構成

npm workspaces構成のモノレポで、`frontend`（SPA）と`backend`（Serverless Framework）を1リポジトリにまとめる。

```json
{
  "private": true,
  "workspaces": ["frontend", "backend"]
}
```

- ルート直下の`package-lock.json`1本で両ワークスペースの依存を一括管理する（CI/CDの`workspaces: true`系入力と対応する。後述）
- `.npmrc`に`install-strategy=nested`を指定する。Lambda関数を`package.individually: true`で個別zip化する構成（後述）と組み合わせるため、hoisted構成より確実にワークスペース単位で依存が解決される。巻き上げのlockfileがある場合は、指定するだけでは効かない。作り直し方とzipの検査は[Lambda配布物の依存の検証](../../backend/api-data/lambda-package-dependency-check.md)を参照する
- `.nvmrc`でNode.jsバージョンをLambdaランタイムと統一しておく。例は`nodejs24.x`である。サポート中の版を選ぶ。期限はランタイムスキャンで確認する。確認方法は[`dependency-risk-judgment-periodic-scans.md`](../../ci-cd/cicd-security/dependency-risk-judgment-periodic-scans/README.md)を参照する。frontend・backend・CI・CDの4箇所すべてで同じバージョンを指定する

`dev-standards`は`git submodule add -b main`でルートに取り込む。`sync-manifest.local.json`経由で横断的UIコンポーネント（[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)）等をsymlink共有する。手順は[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)の立ち上げ手順を参照。
