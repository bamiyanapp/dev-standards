# イシューの自動着手（`ready-for-auto`）

ラベル`ready-for-auto`を付けると、Claudeが自動で着手し、PRの作成まで進める（[#2005](https://github.com/bamiyanapp/dev-standards/issues/2005)）。
スマホでラベルを付けるだけで、始まる。

共通workflowは、`reusable-claude-pickup.yml`である。
`@claude`のコメントで頼む方法は、[`claude-code-github-actions.md`](claude-code-github-actions.md)を参照する。

## 使い方（スマホのブラウザで足りる）

1. 完了条件が書かれたイシューを開く
2. ラベル`ready-for-auto`を付ける
3. 数秒後、イシューに「自動で着手しました」とコメントが付く
4. PRが作られると、イシューに紐づく。CIが通れば、既存の仕組みでマージされる
5. 判断が要る点があれば、イシューに質問が書かれ、`needs-human`が付く

完了条件が曖昧なイシューに、ラベルを付けない。未完成のまま着手すると、的外れな作業になる。
ラベルを付けたあとの実行の様子は、リポジトリのActionsタブで、`Claude Pickup`を開くと見られる。

## 状態とラベル

| 状態 | ラベル | 動き |
| --- | --- | --- |
| 依頼済み | `ready-for-auto` | 付けた瞬間に、着手の判定が走る |
| 作業中 | `auto-running` | 着手時に付け、`ready-for-auto`を外す（二重着手を防ぐ） |
| 完了 | なし | PRが作られた。`auto-running`を外す。PRの`Closes #N`で、マージ時にイシューが閉じる |
| 要判断 | `needs-human` | PRが作られなかった。`auto-running`を外し、理由をコメントする |
| 待機 | `ready-for-auto`のまま | 上限に達した。理由をコメントする |

ラベルの意味は、リポジトリのLabelsのページで、説明文として読める。

## 着手してよい条件

次のすべてを満たすときだけ、着手する。

- ラベルを付けたのが人で、書き込み権限がある（ボットが付けたものは、着手しない）
- イシューが開いていて、`ready-for-auto`が付いている。`needs-human`と`auto-running`は、付いていない
- 他に`auto-running`のイシューが無い（同時に動かすのは1件）
- 本日（日本時間）に着手した件数が、上限（既定5件）未満である
- 認証情報（`ANTHROPIC_API_KEY`か`CLAUDE_CODE_OAUTH_TOKEN`）が登録されている

満たさないときは、着手しない。実行の記録（Job Summary）に、理由が残る。
上限と、他に作業中のときは、イシューにも、待機の理由が書かれる。

## 守ること

- Claudeに許可するコマンドは、`gh pr create`と`gh pr view`だけである
- `gh pr merge`・`gh pr review`・`gh pr close`・`gh issue close`は、許可せず、拒否のリストにも入れている
- 承認とマージは、既存の仕組み（CIの自動マージと、人の承認）に任せる
- workflow・インフラ・認証の変更は、既存の仕組みで、人の承認が要る
- 費用は、サブスクリプションの利用量から出る。1件あたり、最大30ターン・30分である

## 参照側への展開

参照側に、次の呼び出しworkflowを置く。
`@vX.Y.Z`は、dev-standardsのリリースのタグである。

```yaml
# .github/workflows/claude-pickup.yml
name: Claude Pickup
on:
  issues: # zizmor: ignore[dangerous-triggers] 着手してよい人は、共通版が絞る
    types: [labeled]

permissions:
  contents: write
  pull-requests: write
  issues: write
  id-token: write
  actions: read

jobs:
  pickup:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude-pickup.yml@vX.Y.Z
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

ラベル`ready-for-auto`・`needs-human`・`auto-running`は、参照側のリポジトリに作っておく。
認証情報の登録は、[`claude-code-github-actions.md`](claude-code-github-actions.md)を参照する。

| 入力 | 説明 | 既定 |
| --- | --- | --- |
| `label` | 着手の合図のラベル | `ready-for-auto` |
| `daily_limit` | 1日（日本時間）に着手する件数の上限 | `5` |
| `max_turns` | 1件の作業で進めるターンの上限 | `30` |
| `timeout_minutes` | 作業のjobの時間の上限（分） | `30` |
| `node_version` | 検査の前に用意するNode.jsのバージョン | 空（用意しない） |
| `setup_command` | 検査の準備のコマンド。例: `npm ci` | 空（実行しない） |
| `check_tools` | Claudeに許可する検査のコマンド（カンマ区切り） | 空（許可しない） |

## 作業中の検査

- Claudeは、コミットの前に、許可された検査を動かし、通ってからpushする
- 許可するのは、`check_tools`に書いた決まったコマンドだけである。任意のシェルは、許可しない
- `check_tools`の書き方の例: `Bash(npx --no-install textlint:*),Bash(node --test:*)`。二重引用符は使わない
- `Skill`は、常に許可する。`verifier`・`code-review`などのSkillに従える
- 準備のコマンドには、認証情報を渡さない。Claudeを動かす前に、同じjobで実行する
- 許可がない検査は、実行できない。そのときは、PRの本文に、CIで確認すると書かせる
- 検査が通らないときは、直してから、pushする

## 制限

- 待機した分は、ラベルを一度外して、付け直す。毎日の自動の拾い直しは、まだ無い
- 一度に待機できる数に、上限はない。ただし、付け直すまで、着手しない
- workflowを書き換えるイシューには、向かない。Claudeのトークンは、workflowファイルを変更できないと見られる
- 検査が通らないPRを、CIの失敗から自動で直す仕組みは、まだ無い。落ちたPRは、人か別の依頼で直す
