# 自動マージの後に、配信などのworkflowを起動する

自動マージの後に、`on: push`の配信workflowが起動しないことがある。その原因と、設定を示す（[#1748](https://github.com/bamiyanapp/dev-standards/issues/1748)）。

## 背景

`GITHUB_TOKEN`でマージすると、マージ先への`push`イベントから、新しいworkflowは起動しない。GitHubが、無限ループを防ぐために止めている。
`workflow_dispatch`は、この制限の例外である。`GITHUB_TOKEN`でも起動できる。

## 選び方

| 方法 | 設定 | 向いている場合 |
|---|---|---|
| `BOT_TOKEN`でマージする | `secrets:`で`BOT_TOKEN`を渡す | 通常はこちら。`on: push`が、そのまま起動する |
| マージ後に起動する | `post_merge_workflows`と`actions: write`を足す | `BOT_TOKEN`を用意できない |

両方を設定し、同じworkflowが`on: push`も持つ場合、1回のマージで2回起動する。`BOT_TOKEN`を渡すときは、`on: push`を持つworkflowを、`post_merge_workflows`へ書かない。

## マージ後に起動する設定

呼び出し側の`ci.yml`に、権限と入力を足す。

```yaml
permissions:
  contents: write
  issues: write
  pull-requests: write
  actions: write # マージ後のworkflowの起動に要る

jobs:
  ci:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0
    with:
      self_ref: v1.0.0 # uses:と同じバージョン
      post_merge_workflows: "cd.yml"
```

起動される側は、`on: workflow_dispatch`を持つ必要がある。`github.event_name == 'push'`などの条件で、jobを飛ばしていないかも確かめる。

承認後のマージ（[`merge-on-approval-pattern.md`](merge-on-approval-pattern.md)）も、同じ入力と権限を使う。
複合action`merge-pr`を直接呼ぶ構成では、`post-merge-workflows`と`token-kind`を渡す。

## 起動しないとき

マージのjobの警告を読む。起動に失敗しても、マージは成功のままである。
`BOT_TOKEN`を登録したのに、ログのトークンの種類が`GITHUB_TOKEN`のときは、[`bot-token-setup.md`](bot-token-setup.md)の「使えないときに見る場所」を確かめる。

| 警告 | 対処 |
|---|---|
| `on: push`のworkflowは起動しません | `BOT_TOKEN`を渡すか、`post_merge_workflows`を指定する |
| 起動できませんでした（`actions: write`の案内つき） | 呼び出し側の権限に`actions: write`を足す |
| 起動できませんでした（それ以外） | ファイル名と、`on: workflow_dispatch`の有無を確かめる |

## 権限の扱い

`reusable-ci.yml`の`merge` jobは、`permissions`を宣言せず、呼び出し側の権限を引き継ぐ。
宣言に`actions: write`を足すと、その権限を渡していない参照側で、CIが1件も起動しなくなるためである（[#1334](https://github.com/bamiyanapp/dev-standards/issues/1334)）。
