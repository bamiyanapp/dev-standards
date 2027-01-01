# イシューの自動着手（ready-for-auto）（2 / 4）

## 守ること

- Claudeに許可する`gh`のコマンドは、PRの作成・表示・コメントと、CIの実行の一覧・表示だけである
- `gh pr merge`・`gh pr review`・`gh pr close`・`gh issue close`は、許可せず、拒否のリストにも入れている
- 承認とマージは、既存の仕組み（CIの自動マージと、人の承認）に任せる
- workflow・インフラ・認証の変更は、既存の仕組みで、人の承認が要る
- 費用は、サブスクリプションの利用量から出る。1件あたりの上限の既定は、下の表の`max_turns`と`timeout_minutes`である。費用の歯止めは、主に、時間と1日の件数である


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
  actions: write

jobs:
  pickup:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude-pickup.yml@vX.Y.Z
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

ラベル`ready-for-auto`・`needs-human`・`auto-running`は、参照側のリポジトリに作っておく。
認証情報の登録は、[`claude-code-github-actions.md`](../../../intro/claude-code-github-actions/README.md)を参照する。

| 入力 | 説明 | 既定 |
| --- | --- | --- |
| `label` | 着手の合図のラベル | `ready-for-auto` |
| `daily_limit` | 1日（日本時間）に着手する件数の上限。基盤の失敗時に直列で失敗を量産しないため、既定は10件 | `10` |
| `model` | Claudeのモデル。既定はSonnetで、利用枠を節約する。Opusに戻すときは、呼び出し側で`claude-opus-5-6`を指定する。空なら、指定しない | `claude-sonnet-5-6` |
| `max_turns` | 1件の作業で進めるターンの上限（PRを作るまでの分）。[超えたとき](claude-auto-pickup-03.md#ターンの上限を超えたとき)は、失敗にしない | `100`（[#2135](https://github.com/bamiyanapp/dev-standards/issues/2135)のパッチの適用後。それまでは`50`） |
| `timeout_minutes` | 作業のjobの時間の上限（分。CIの完了は、待たない） | `45` |
| `node_version` | 検査の前に用意するNode.jsのバージョン | 空（用意しない） |
| `setup_command` | 検査の準備のコマンド。例: `npm ci` | 空（実行しない） |
| `check_tools` | Claudeに許可する検査のコマンド（カンマ区切り） | 空（許可しない） |
| `enable_text_lint` | CIと同じ版のtextlintを用意し、実行を許可する。参照側の依存は要らない（[書き方](../claude-auto-pickup-setup/README.md#4-呼び出しworkflowを置く)） | `false` |
| `repick_workflow` | 着手が終わるたびに起動する、拾い直しのworkflow。空なら、起動しない | `claude-repick.yml` |
| `watch_workflow` | CIの失敗を直す、見届けのworkflow。リポジトリに無ければ、失敗を`needs-human`に回す（[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)のパッチの適用後） | `claude-pr-watch.yml` |
| `submodules` | サブモジュールも取得するか。非公開のサブモジュールで取得に失敗するときは、`false`にする（[取得の扱い](../claude-auto-pickup-setup/README.md#サブモジュールを使う参照側)） | `true` |


## CIの失敗は、別の作業で直す

着手の作業は、PRを作ると終わる。CIの完了は、待たない（[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)のパッチの適用後。それまでは、同じ作業の中で待つ）。
CIが失敗すると、見届けのworkflow（[`claude-pr-watch.md`](../claude-pr-watch.md)）が、新しい短い作業を起動して直す。

判定・直す回数・1日の上限・参照側への入れ方は、[見届けの仕組み](../claude-pr-watch.md)にある。

- 見届けのworkflowが無いリポジトリでは、CIの失敗は、自動で直らない。[入れ方](../claude-pr-watch.md#参照側への入れ方)に沿って、入れておく
- 直したあとのCIが、承認待ちで止まることがある。対処は、[CIが承認待ちで止まったとき](../claude-auto-pickup-setup/README.md#ciが承認待ちで止まったとき)を参照する
- マージの後のCD（配信）の失敗は、範囲外である。[#2058](https://github.com/bamiyanapp/dev-standards/issues/2058)で扱う
