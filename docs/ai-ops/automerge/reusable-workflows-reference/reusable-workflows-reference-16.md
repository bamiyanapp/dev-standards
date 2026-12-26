# reusable workflow 導入・入力リファレンス（16 / 23）

## `reusable-rollback-to-stable.yml`

ブルーグリーン（stable/canary）デプロイパターンで使う。管理者が問題を検知した際に、再デプロイ無しで即座に全トラフィックをstableへ戻す。パターンの詳細は[`blue-green-stage-pattern.md`](../../../ci-cd/cicd-security/blue-green-stage-pattern/README.md)を参照する。CloudFront FunctionsのKVSキー（既定`force_stable`）を`value`（既定`"true"`）へ設定する。`value: "false"`を指定すれば、通常運用（`canary_weight`による分散ルーティング）への復帰にも使える（karuta#1662）。呼び出し元は「ロールバック用」「復帰用」の2つの`workflow_dispatch`を用意するとよい。それぞれ固定の`value`を指定する別々のworkflowにする（誤って逆の値を指定する事故を避けるため）。

```yaml
on:
  workflow_dispatch: {}

jobs:
  resolve-kvs-arn:
    # KVS ARNの解決方法はプロダクトによって異なるため、呼び出し元側で解決する
    # （Serverless Framework/oslsのinfo出力、CloudFormationスタック出力等）
    ...
  rollback:
    needs: resolve-kvs-arn
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-rollback-to-stable.yml@v1.0.0
    with:
      kvs_arn: ${{ needs.resolve-kvs-arn.outputs.kvs_arn }}
    secrets:
      AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

### `.github/actions/check-rollback-staleness`（戻し忘れの検知）

kill switch（`force_stable`相当のKVSフラグ）をtrueに設定したまま長時間放置される事故（karuta#1663）を防ぐための複合アクション。KVS自体には設定時刻が無い。そのため、「trueを設定するworkflow」「falseへ戻すworkflow」それぞれの直近の成功実行履歴（GitHub Actions run history）を比較する。trueの実行の方が新しければ放置中と判定する（dev-standards#950）。kill switch自体は管理者が対処するまで持続させる設計のため、本アクションは検知のみを行い、自動でfalseへ戻す操作は行わない。1日1回のスケジュール実行（canary運用状態のドキュメント生成等）に組み込み、`stale`が`true`の場合はJob Summary・ドキュメントへ警告を表示する運用を想定する。

```yaml
- name: Check rollback staleness
  uses: bamiyanapp/dev-standards/.github/actions/check-rollback-staleness@v1.0.0
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    set-true-workflow: rollback-to-stable.yml
    set-false-workflow: clear-force-stable.yml
    max-age-hours: "24"
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `kvs_arn` | stableへ強制的に固定するフラグを保持するCloudFront KeyValueStoreのARN | （必須） |
| `kvs_key` | KVSキー名 | `force_stable` |
| `kvs_region` | KVSが存在するAWSリージョン | `us-east-1` |

falseへ戻す操作（通常運用への復帰）は本ワークフローの対象外。誤ってtoggleしてしまう事故を避けるため、意図的に「戻す」機能を持たせていない。復帰は自動昇格ワークフロー経由、または別途手動対応とする。KVS更新のCloudFrontエッジ拠点への伝播は非同期のため、実際の反映確認（HTTPリクエストでの動作確認等）は呼び出し元リポジトリ側で行う。
