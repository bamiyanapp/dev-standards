# 承認をきっかけに、CIが通ったPRを自動でマージする

コードオーナー等の必須レビューが入ったら、CIが通ったPRを、自動でマージする（[#1821](https://github.com/bamiyanapp/dev-standards/issues/1821)）。

## 背景

`reusable-ci.yml`の`merge` jobは、必須レビューの承認待ちのとき、失敗にせず、警告とPRコメントを残して終了する。
その後、人が承認しても、マージの処理は走らない。
このworkflowは、承認をきっかけに動く。CI全体は、再実行しない。

## 使い方

参照側に、次の呼び出し用のworkflowを置く。

```yaml
name: Merge On Approval

on:
  pull_request_review:
    types: [submitted]

permissions:
  contents: read

jobs:
  merge:
    if: github.event.review.state == 'approved'
    permissions:
      contents: write
      pull-requests: write
      checks: read
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-merge-on-approval.yml@v1.0.0
    with:
      self_ref: v1.0.0 # uses:と同じバージョン
    secrets:
      BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`と同じタグ。判定のスクリプトを取得する。指定が必要で、空のままだと失敗する | 空 |
| `gate_check_pattern` | CIの集約チェックの名前（正規表現） | `チェックの集約$` |
| `post_merge_workflows` | マージ後に`workflow_dispatch`で起動するworkflow（カンマ区切り） | 空 |

`BOT_TOKEN`は、設定を推奨する。`GITHUB_TOKEN`によるマージでは、配信workflow（CD）が起動しないためである。

## マージする条件

次の条件が、すべて揃ったときだけ、マージする。

1. 承認の状態が「承認」で、承認が、PRの現在のコミットに対するものである
2. PRが開いていて、下書きでなく、同じリポジトリのブランチである（フォークは、対象外）
3. 「承認待ち」のコメント（`<!-- auto-merge-pending-review -->`）が残っている
4. 現在のコミットで、CIの集約チェックが成功している

3により、自動マージが意図されたPRだけが、対象になる。
CIが完了していないPRや、`enable_auto_merge: false`のPRは、承認だけでは、マージされない。
承認の後に、新しいコミットが追加された場合は、マージしない。CIの再実行後に、あらためて承認する。
マージする時は、承認したコミットのSHAを指定する。別のコミットが割り込んだ場合は、GitHubが409を返し、マージしない。

## コードスキャンの指摘が残るPRは、マージしない

コードスキャン（CodeQL）の結果は、GitHub Advanced Securityが付ける`CodeQL`のcheck runである（[#1961](https://github.com/bamiyanapp/dev-standards/issues/1961)）。
workflowのjobではないため、集約チェック（`checks-gate`）の`needs:`に入らない。以前は、新しい指摘が残っていても、自動マージされた。

マージの前に、このcheck runを確かめる。次の場合は、マージしない。

- 新しい指摘がある（`failure`等）。job を失敗にして、PRへコメントする
- 結果が、最大10分待っても出ない。同じく、job を失敗にする
- コードスキャンを使っていない（check runも解析jobもない）場合は、そのまま通す

対象は、`reusable-ci.yml`のmerge job、`merge-pr`、承認起点のマージ（本ドキュメントの処理）である。
check runの読み取りには、`checks: read`が要る。`secrets.BOT_TOKEN`があれば、権限は要らない。
`GITHUB_TOKEN`だけで権限がないと、403になる。この場合は、警告を出して、確認を省く。

## 注意

- 承認した人が、コードオーナーでない場合、GitHubのルールセットが、マージを拒否する（405）。この場合は、警告だけを出し、何もしない
- 判定の処理は、`.github/actions/lib/mergeOnApproval.js`にある。単体テストがある
- 管理者が1人のリポジトリでは、作成者本人が承認できない。ルールセットで、管理者を、PRだけのバイパスに入れる（[`repository-security-settings.md`](repository-security-settings.md)「管理者が1人の場合」）
