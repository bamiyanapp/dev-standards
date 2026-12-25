# イシューの自動着手（`ready-for-auto`）

ラベル`ready-for-auto`を付けると、Claudeが自動で着手し、PRの作成まで進める（[#2005](https://github.com/bamiyanapp/dev-standards/issues/2005)）。
スマホでラベルを付けるだけで、始まる。
構成・ラベルの状態・1件の流れは、[図](claude-auto-pickup-architecture.md)にまとめてある。

共通workflowは、`reusable-claude-pickup.yml`である。
`@claude`のコメントで頼む方法は、[`claude-code-github-actions.md`](claude-code-github-actions.md)を参照する。
導入の手順と、日々の運用は、[`claude-auto-pickup-setup.md`](claude-auto-pickup-setup.md)を参照する。
workflowの変更を含むイシューは、[`claude-auto-pickup-workflow-issues.md`](claude-auto-pickup-workflow-issues.md)を参照する。

## 使い方（スマホのブラウザで足りる）

1. 完了条件が書かれたイシューを開く
2. ラベル`ready-for-auto`を付ける
3. 数秒後、イシューに「自動で着手しました」とコメントが付く
4. PRが作られると、イシューに紐づく。CIが通れば、既存の仕組みでマージされる
5. 判断が要る点があれば、イシューに質問が書かれ、`needs-human`が付く

完了条件が曖昧なイシューに、ラベルを付けない。未完成のまま着手すると、的外れな作業になる。書き方の型は、[`claude-auto-pickup-issue-writing.md`](claude-auto-pickup-issue-writing.md)にある。
ラベルを付けたあとの実行の様子は、リポジトリのActionsタブで、`Claude Pickup`を開くと見られる。
着手・PR作成・追加コミットの日時は、着手のコメントに残る（[`claude-timeline.md`](claude-timeline.md)。#2185のパッチの適用後）。

## 状態とラベル

| 状態 | ラベル | 動き |
| --- | --- | --- |
| 依頼済み | `ready-for-auto` | 付けた瞬間に、着手の判定が走る |
| 作業中 | `auto-running` | 着手時に付け、`ready-for-auto`を外す（二重着手を防ぐ） |
| 完了 | なし | PRが作られた。`auto-running`を外す。PRの`Closes #N`で、マージ時にイシューが閉じる |
| 要判断 | `needs-human` | PRが作られなかった。または、PRのCIの失敗が、自動で直らなかった。`auto-running`を外し、理由をコメントする |
| 待機 | `ready-for-auto`のまま | 依存先が開いている、他に作業中、上限に達した、のどれかである。理由をコメントする |

ラベルの意味は、リポジトリのLabelsのページで、説明文として読める。

## 着手してよい条件

次の順番で判定し、すべてを満たすときだけ、着手する。

1. 認証情報（`ANTHROPIC_API_KEY`か`CLAUDE_CODE_OAUTH_TOKEN`）が登録されている
2. ラベルを付けたのが人で、リポジトリの管理者（admin）である。ボットや、書き込み権限だけの人では、動かない。組織のオーナーは、管理者になる
3. イシューが開いている
4. イシューを投稿した人と、ラベルを付けた人が、同じである。他人の本文が、Claudeへの指示になるのを防ぐため（#2039）
5. `ready-for-auto`が付いている。`needs-human`と`auto-running`は、付いていない
6. 本文の`依存: #N`の#Nが、すべて閉じている（行の先頭に書いたものだけを見る）
7. 他に`auto-running`のイシューが無い（同時に動かすのは1件）
8. 本日（日本時間）に着手した件数が、上限（既定100件）未満である

満たさないときは、着手しない。実行の記録（Job Summary）に、理由が残る。
6〜8で止まったときは、イシューにも、待機の理由が書かれる。ラベルは残り、あとで拾い直される。
1〜5で止まったときは、イシューに、コメントは付かない。
ただし、1だけが理由のときは、直し方のコメントが、1回だけ付く（[#2183](https://github.com/bamiyanapp/dev-standards/issues/2183)のパッチの適用後。判定の順番も、1が5の後になる）。直し方は、[確認手順](claude-auto-pickup-missing-credentials.md)にある。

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
認証情報の登録は、[`claude-code-github-actions.md`](claude-code-github-actions.md)を参照する。

| 入力 | 説明 | 既定 |
| --- | --- | --- |
| `label` | 着手の合図のラベル | `ready-for-auto` |
| `daily_limit` | 1日（日本時間）に着手する件数の上限 | `100` |
| `model` | Claudeのモデル。既定はSonnetで、利用枠を節約する。Opusに戻すときは、呼び出し側で`claude-opus-5-6`を指定する。空なら、指定しない | `claude-sonnet-5-6` |
| `max_turns` | 1件の作業で進めるターンの上限（PRを作るまでの分）。[超えたとき](#ターンの上限を超えたとき)は、失敗にしない | `100`（[#2135](https://github.com/bamiyanapp/dev-standards/issues/2135)のパッチの適用後。それまでは`50`） |
| `timeout_minutes` | 作業のjobの時間の上限（分。CIの完了は、待たない） | `45` |
| `node_version` | 検査の前に用意するNode.jsのバージョン | 空（用意しない） |
| `setup_command` | 検査の準備のコマンド。例: `npm ci` | 空（実行しない） |
| `check_tools` | Claudeに許可する検査のコマンド（カンマ区切り） | 空（許可しない） |
| `repick_workflow` | 着手が終わるたびに起動する、拾い直しのworkflow。空なら、起動しない | `claude-repick.yml` |
| `watch_workflow` | CIの失敗を直す、見届けのworkflow。リポジトリに無ければ、失敗を`needs-human`に回す（[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)のパッチの適用後） | `claude-pr-watch.yml` |
| `submodules` | サブモジュールも取得するか。非公開のサブモジュールで取得に失敗するときは、`false`にする。**まだ使えない**（[#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)のパッチの適用待ち） | `true`（適用後） |

## CIの失敗は、別の作業で直す

着手の作業は、PRを作ると終わる。CIの完了は、待たない（[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)のパッチの適用後。それまでは、同じ作業の中で待つ）。
CIが失敗すると、見届けのworkflow（[`claude-pr-watch.md`](claude-pr-watch.md)）が、新しい短い作業を起動して直す。

1. CIの完了のイベントで、起動する
2. 失敗があれば、Claudeが、ログを読んで直し、同じブランチへpushする。PR1本につき、2回までである
3. 直らないときは、PRと元のイシューに、`needs-human`と理由を付けて止まる

- 着手と直しは、合わせて同時に1件である。直しも、1日の上限に数える
- 見届けのworkflowが無いリポジトリでは、CIの失敗は、自動で直らない。[入れ方](claude-pr-watch.md#参照側への入れ方)に沿って、入れておく
- 直したあとのCIが、承認待ちで止まることがある。対処は、[CIが承認待ちで止まったとき](claude-auto-pickup-setup.md#ciが承認待ちで止まったとき)を参照する
- マージの後のCD（配信）の失敗は、範囲外である。[#2058](https://github.com/bamiyanapp/dev-standards/issues/2058)で扱う

## ターンの上限を超えたとき

ターンの上限は、多くの場合、作業が終わったあとに検査される。PRができていても、超えることがある。
このため、超過は、失敗ではなく、注意として扱う（[#2135](https://github.com/bamiyanapp/dev-standards/issues/2135)のパッチの適用後）。

| PR | 結果 | 残る記録 |
| --- | --- | --- |
| ある | 成功 | イシューのコメント「ターンの上限を超えましたが、PRは作られています」と、Job Summary |
| ない | 要判断（`needs-human`） | イシューのコメントの「作業の結果」に、超過したターン数 |

- 超過ではない失敗（認証の失敗・実行のエラーなど）は、今までどおり、失敗になる
- Claude自身のコメントは、超過のとき「encountered an error」のままである。共通のactionが書くため、変えられない
- 既定の100は、実行の履歴（56・58・115ターン）から決めた。115ターンのような長い作業では、今後も超えることがある

## 直す箇所が無かったとき

調べた結果、修正が済んでいて、直す箇所が無いことがある。このときも、PRは作られず、`needs-human`が付く。失敗ではない。

1. イシューのコメントで、Claudeが調べた実績（実行の結果・マージ済みのPR）を読む
2. 納得できれば、人がイシューを閉じる。Claudeは、閉じない
3. 足りない点があれば、コメントに書き、`needs-human`を外して、`ready-for-auto`を付け直す

例は、[#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)と[#1604](https://github.com/bamiyanapp/dev-standards/issues/1604)である。

## 作業中の検査

- Claudeは、コミットの前に、許可された検査を動かし、通ってからpushする
- 許可するのは、`check_tools`に書いた決まったコマンドだけである。任意のシェルは、許可しない
- `check_tools`の書き方の例: `Bash(npm run lint:text:*),Bash(node --test:*)`。二重引用符は使わない
- 設定が要る検査は、設定を含めた`npm run`のコマンドで許可する（[書き方](claude-auto-pickup-setup.md#4-呼び出しworkflowを置く)）
- `Skill`は、常に許可する。`verifier`・`code-review`などのSkillに従える
- 準備のコマンドには、認証情報を渡さない。Claudeを動かす前に、同じjobで実行する
- 許可がない検査は、実行できない。そのときは、PRの本文に、CIで確認すると書かせる
- 検査が通らないときは、直してから、pushする

## 次のイシューへ進む（連鎖）

定期実行は、遅れる・抜けることがある（実測では、設定から数時間、1回も動かなかった）。
このため、次のイシューへ進む起動を、2か所に仕掛ける（[#2065](https://github.com/bamiyanapp/dev-standards/issues/2065)）。

| 起動の場所 | 効く場面 | 設定 |
| --- | --- | --- |
| 後片付けのジョブ | 着手が終わった直後。PRが出なかった・失敗したときも、次へ進める | 呼び出し側の権限に`actions: write`を足す（入力`repick_workflow`の既定が`claude-repick.yml`） |
| CIの自動マージの後 | PRがマージされ、イシューが閉じた直後。依存していたイシューが、拾える状態になる | `ci.yml`と`merge-on-approval.yml`の入力`post_merge_workflows`に`claude-repick.yml`を書く |
| 定期実行（保険） | 上の2つが、取りこぼしたとき | 下の`claude-repick.yml`の`schedule` |

- 連鎖は、v2.238.1以降で動く。古い版の参照側では、定期実行だけになる
- 権限（`actions: write`）か、拾い直しのworkflowが無いときは、警告を出して、続ける。連鎖しないだけで、着手は壊れない
- 起動が重なっても、害は無い。同時に1件と、1日の上限は、拾い直しと着手の側が守る
- 待機が無いときは、拾い直しは、何もせずに終わる。起動が、無限に続くことはない

## 待機した分の拾い直し

上限（同時1件・1日の件数）で待機したイシューは、自動で拾い直される（[#2007](https://github.com/bamiyanapp/dev-standards/issues/2007)）。
共通workflowは、`reusable-claude-repick.yml`である。

- 日本時間の9時台〜21時台に、毎時17分に動く。1回に1件だけ拾う
- 拾う順は、重要度（`priority: high`・`medium`・`low`・なし）の高い順である。同じなら、番号の小さい順にする
- 作業中（`auto-running`）、要判断（`needs-human`）、上限に達した日は、拾わない
- 本文に`依存: #N`と書くと、#Nが開いている間は、拾わない。着手の判定も、同じ確認をする
- 拾うとは、`BOT_TOKEN`でラベルを外して付け直すことである。人が付けたのと同じイベントが起き、着手の判定が動く
- `BOT_TOKEN`は、`GITHUB_TOKEN`では代わりにならない。`GITHUB_TOKEN`で付けたラベルは、workflowを起動しない
- `BOT_TOKEN`が無いリポジトリでは、何もしない。待機した分は、手で付け直す
- 拾うのは、`BOT_TOKEN`の持ち主が投稿したイシューだけである。持ち主が管理者でなければ、付け直さない。着手の条件に、そろえている
- 上限の最終の判定は、着手側が行う。拾い直しは、きっかけを作るだけである

```yaml
# .github/workflows/claude-repick.yml
name: Claude Repick
on:
  schedule:
    - cron: "17 0-12 * * *"
  workflow_dispatch:
permissions:
  issues: read
jobs:
  repick:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude-repick.yml@vX.Y.Z
    secrets:
      BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
```

入力`label`・`daily_limit`は、着手側と同じ値にする。導入の手順は、[`claude-auto-pickup-setup.md`](claude-auto-pickup-setup.md)を参照する。

## 基盤の失敗が続いたとき

利用枠が尽きる・認証が切れるなど、基盤の失敗が連続3回続いたら、翌月1日0時（日本時間）まで、自動で止める。
止めた記録は、イシューに残り、閉じると、すぐ再開する。
基盤の失敗では、イシューを`needs-human`にせず、待機に戻す。
仕組みと、スマホでの再開の手順は、[サーキットブレーカー](claude-auto-pickup-breaker.md)を参照する。

## 止まり方の確認の記録

次の2つの止まり方は、2026-12-24の実際の実行で確かめた（[#2026](https://github.com/bamiyanapp/dev-standards/issues/2026)）。

| 場面 | 確かめた動き | 実行の記録 |
| --- | --- | --- |
| PRが作られなかった | `auto-running`が外れ、`needs-human`と理由のコメントが付いた | [#1973](https://github.com/bamiyanapp/dev-standards/actions/runs/51535937460)・[#1724](https://github.com/bamiyanapp/dev-standards/actions/runs/51536296111) |
| 1日の上限に達した | 理由のコメントが付き、Claudeの作業のjobは動かなかった | [#1927](https://github.com/bamiyanapp/dev-standards/actions/runs/51501433527)・[#1957](https://github.com/bamiyanapp/dev-standards/actions/runs/51501471804)・[#1948](https://github.com/bamiyanapp/dev-standards/actions/runs/51501512353) |

- 上限の確認は、既定が5件だったときの記録である。今の既定の100件に達した記録は、まだ無い
- その後、件数の数え方を直した（[#2027](https://github.com/bamiyanapp/dev-standards/pull/2027)）。上限と比べて止める処理は、同じである

## 制限

- 待機した分の拾い直しは、`BOT_TOKEN`があるリポジトリだけで動く。無いときは、手で付け直す
- 一度に待機できる数に、上限はない
- 日次の件数は、リポジトリのイベントを、本日の開始までさかのぼって数える（最大1000件）
- Claudeのトークンは、workflowファイルをpushできない。差分をパッチで残す（[扱い方](claude-auto-pickup-workflow-issues.md)）
- CIの失敗を自動で直すのは、PR1本につき2回までである。見届けのworkflowが無いリポジトリでは、直さない
