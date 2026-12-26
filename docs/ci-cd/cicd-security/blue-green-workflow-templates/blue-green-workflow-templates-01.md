# ブルーグリーン運用workflowテンプレート集

[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)で説明した設計を実際に動かすGitHub Actions workflowのコピー＆調整用テンプレートをまとめる。CloudFront Functionsのコードテンプレートは同ドキュメント側に掲載済みのため、本ドキュメントでは運用側のworkflow（自動昇格・手動per-stageデプロイ等）のみを扱う。

掲載順は、新規・既存リポジトリへ導入する際の組み込み順と一致させている。導入手順の全体像は[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)「導入手順」を参照する。

各テンプレートは[bamiyanapp/karuta](https://github.com/bamiyanapp/karuta)の実装（issue #1331・#1449・#1448等）から、プロダクト固有のissue番号・コメントを除いて一般化したものである。以下の値はプロダクトごとに書き換える。

| プレースホルダー | 内容 | karutaでの実際の値 |
|---|---|---|
| `<service>` | デプロイツールのサービス名 | `karuta-app` |
| `<infra-shared-stack>` | S3+CloudFrontの固定インフラスタック名 | `karuta-infra-shared` |
| `<frontend-workspace>` | frontendのnpm workspace名（npm workspaces構成でない場合は調整） | `frontend` |
| `<backend-dir>` | backendのデプロイ対象ディレクトリ | `backend` |
| `<write-endpoint-name>`・`<read-endpoint-name>`・`<field>`・`<shared-table-name>` | データ共有検証ワークフロー用。検証に使う書き込み/読み取りAPIのエンドポイント名・リクエストのフィールド名・対象DynamoDBテーブル名 | `post-comment`・`get-comments`・`comment`・`karuta-comments` |


## 共有インフラ初期デプロイワークフロー（deploy-infra.yml）

S3+CloudFront共有スタックの手動デプロイworkflowである。固定の1つのスタックとして常時存在する。詳細は[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)「S3 + CloudFrontの最小インフラ」を参照する。導入時に最初に1回だけ実行する。CloudFrontディストリビューションの作成・更新は伝播に15〜20分程度かかる。そのため、頻繁に走る通常のCDとは別の、専用の手動ワークフローとする。

KVSの初期値（`canary_weight`・`force_stable`等）は「未設定のキーのみ」seedする。既存の値は上書きしない。運用中（例えば管理者ロールバックで`force_stable`をtrueにしている状態）に本ワークフローを再実行（CloudFrontディストリビューション設定の変更等）することがある。これにより、その値を誤って既定値へ戻してしまうことを防ぐ。

コピー＆調整用テンプレート: [`examples/blue-green-deploy-infra.yml`](../../../examples/blue-green/blue-green-deploy-infra.yml)


## 自動昇格ワークフロー（promote-canary.yml）

canaryデプロイから猶予期間（`GRACE_PERIOD_DAYS`）が経過したとする。この時点で`force_stable`によるロールバックが行われていなければ、canaryの内容をstableへ自動的に昇格し、canaryスタックを削除する。同時に、canaryへの日次バッチ反映（[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)「canaryデプロイの日次バッチ化」参照）も判定する。緊急デプロイ後の自動最新化（「自動昇格・管理者ロールバック・詰まりの自動解消」参照）も、同じ定期実行の中で判定する。

**推奨: 以下のスタンドアロン版テンプレートより、`bamiyanapp/dev-standards/.github/workflows/reusable-promote-canary.yml`を優先する。**

これは`workflow_call`で呼び出すreusable workflowである。

判定・昇格・キュー処理ロジックは後からこのreusable workflowへ一般化された（dev-standards#757）。「canaryが実際に検証したコミットのみを昇格する」仕組みは、このreusable workflow側にのみ存在する。これはgit worktree + `canary_tag_name`（dev-standards#919）で実現している。そのworktree使用に伴うサブモジュール初期化・`timeout-minutes`設定（dev-standards#927）も同様である。詳細は「自動昇格・管理者ロールバック・詰まりの自動解消」を参照する。以下のスタンドアロン版はこれらの修正を含まない古いテンプレートである。新規導入では使わないこと。

コピー＆調整用テンプレート: [`examples/blue-green-promote-canary-standalone.yml`](../../../examples/blue-green/blue-green-promote-canary-standalone.yml)
