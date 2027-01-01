# イシューの自動着手（`ready-for-auto`）

ラベル`ready-for-auto`を付けると、Claudeが自動で着手し、PRの作成まで進める（[#2005](https://github.com/bamiyanapp/dev-standards/issues/2005)）。
スマホでラベルを付けるだけで、始まる。
構成・ラベルの状態・1件の流れは、[図](../claude-auto-pickup-architecture.md)にまとめてある。

共通workflowは、`reusable-claude-pickup.yml`である。
`@claude`のコメントで頼む方法は、[`claude-code-github-actions.md`](../../../intro/claude-code-github-actions/README.md)を参照する。
導入の手順と、日々の運用は、[`claude-auto-pickup-setup.md`](../claude-auto-pickup-setup/README.md)を参照する。
workflowの変更を含むイシューは、[`claude-auto-pickup-workflow-issues.md`](../claude-auto-pickup-workflow-issues.md)を参照する。


## 使い方（スマホのブラウザで足りる）

1. 完了条件が書かれたイシューを開く
2. ラベル`ready-for-auto`を付ける
3. 数秒後、イシューに「自動で着手しました」とコメントが付く
4. PRが作られると、イシューに紐づく。CIが通れば、既存の仕組みでマージされる
5. 判断が要る点があれば、イシューに質問が書かれ、`needs-human`が付く

完了条件が曖昧なイシューに、ラベルを付けない。未完成のまま着手すると、的外れな作業になる。書き方の型は、[`claude-auto-pickup-issue-writing.md`](../claude-auto-pickup-issue-writing.md)にある。
ラベルを付けたあとの実行の様子は、リポジトリのActionsタブで、`Claude Pickup`を開くと見られる。
着手・PR作成・追加コミットの日時は、着手のコメントに残る（[`claude-timeline.md`](../claude-timeline.md)。#2185のパッチの適用後）。


## 状態とラベル

| 状態 | ラベル | 動き |
| --- | --- | --- |
| 依頼済み | `ready-for-auto` | 付けた瞬間に、着手の判定が走る |
| 作業中 | `auto-running` | 着手時に付け、`ready-for-auto`を外す（二重着手を防ぐ） |
| 完了 | なし | PRが作られた。`auto-running`を外す。PRの`Closes #N`で、マージ時にイシューが閉じる |
| 要判断 | `needs-human` | PRが作られなかった。または、PRのCIの失敗が、自動で直らなかった。`auto-running`を外し、理由をコメントする |
| 待機 | `ready-for-auto`のまま | 依存先が開いている、他に作業中、上限に達した、のどれかである。理由をコメントする |

`auto-running`は、自動着手のworkflowだけが付ける印であり、他のエージェントは付けない。
外し忘れは、`claude-repick`が、1時間ごとに直す（[#2704](https://github.com/bamiyanapp/dev-standards/issues/2704)）。
着手・CI失敗修正の実行が無く、開いているPRの題名・本文に番号が無く、更新から2時間以上たった印だけを外す。
外したら、イシューに、理由のコメントを残す。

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
8. 本日（日本時間）に着手した件数が、上限（既定10件）未満である。数えるのは、自動着手のworkflowが付けた`auto-running`だけである。手で付けた印は、数えない

満たさないときは、着手しない。実行の記録（Job Summary）に、理由が残る。
6〜8で止まったときは、イシューにも、待機の理由が書かれる。ラベルは残り、あとで拾い直される。
1〜5で止まったときは、イシューに、コメントは付かない。
ただし、1だけが理由のときは、直し方のコメントが、1回だけ付く（[#2183](https://github.com/bamiyanapp/dev-standards/issues/2183)のパッチの適用後。判定の順番も、1が5の後になる）。直し方は、[確認手順](../claude-auto-pickup-missing-credentials.md)にある。
