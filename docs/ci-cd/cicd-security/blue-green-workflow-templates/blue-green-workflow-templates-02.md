# ブルーグリーン運用workflowテンプレート集（2 / 4）

## 運用状態の可視化ワークフロー（canary-status.yml）

KVS・CloudFormationスタックの状態（重み・ロールバック状態・キュー待ち・最終更新時刻・昇格予定日時・各stageの配信中バージョン）は、AWS CLIで見るしかない。PR・CIのログからは掴めない。スマートフォンのGitHub Actions画面から手動実行するだけで現在の状態をJob Summaryへ出力する。デプロイは一切行わない状態確認専用のworkflow。

**推奨: 以下のスタンドアロン版テンプレートより、`bamiyanapp/dev-standards/.github/workflows/reusable-canary-status.yml`を優先する。**

これは`workflow_call`で呼び出すreusable workflowである（issue #1196、#1199〜#1202で一般化）。KVS読み取り・CloudFormationスタックの状態取得・backend/frontendの配信中バージョン表示を内包する。キューイング中・反映済みPR一覧の算出も内包する。`docs_output_path`指定時の`commit-via-pr`経由の自動コミット・`force_stable`放置検知・直近のpromote-canary実行取得も同様である。詳細は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)「`reusable-canary-status.yml`」を参照する。以下のスタンドアロン版はこれらの機能を含まない古いテンプレートである。新規導入では使わないこと。

mainブランチがリポジトリルール（Rulesets）で「変更は必ずPR経由」になっている場合、直接push（`git push origin HEAD:main`）は拒否される。`reusable-canary-status.yml`は内部で`commit-via-pr`複合action（dev-standards#830）を使う。「新ブランチへpush→PR作成→API経由でsquash merge」方式へ自動フォールバックする。

コピー＆調整用テンプレート: [`examples/blue-green-canary-status.yml`](../../../examples/blue-green/blue-green-canary-status.yml)


## 管理者ロールバックワークフロー（rollback-to-stable.yml）

管理者が問題を検知した際、再デプロイ無しで即座に全トラフィックをstableへ戻す。CloudFront FunctionsのKVS（`force_stable`）をtrueに設定する。

KVS ARNの解決（`osls info`等、プロダクト固有のデプロイツールチェインに依存する）はプロダクト固有のため、呼び出し元workflowに残す。反映確認（canary Cookie付きでの実アクセス確認）も同様に呼び出し元workflowに残す。KVS更新処理自体は`reusable-rollback-to-stable.yml`（dev-standards#756）へ委譲する。

誤って元に戻してしまう事故を避けるため、`force_stable`をfalse（通常運用）へ戻す機能は本workflowに持たせない。復帰は自動昇格ワークフロー経由、または必要に応じて別途手動でAWS CLIを実行する運用とする。

コピー＆調整用テンプレート: [`examples/blue-green-rollback-to-stable.yml`](../../../examples/blue-green/blue-green-rollback-to-stable.yml)


## canary_weight手動変更ワークフロー（set-canary-weight.yml）

検証目的で重みを一時的に変えたい場合に備え、`workflow_dispatch`で任意の%（0〜100）を指定してKVSの`canary_weight`を変更する。AWS CLIを手動実行せずスマートフォンからでも調整できる。

コピー＆調整用テンプレート: [`examples/blue-green-set-canary-weight.yml`](../../../examples/blue-green/blue-green-set-canary-weight.yml)
