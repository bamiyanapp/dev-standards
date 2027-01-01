# 自動着手の導入手順と運用（スマホで完結）（3 / 5）

### 自動マージの許可リストを使う参照側

`auto_merge_allowed_authors`を書いていない参照側は、対応は要らない。
明示指定している参照側では、`claude[bot]`が含まれているかを確認する。含まれていないと、バッチのPRが自動マージされない（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）。
許可リストの扱いと、足すときの注意は、[自動マージの判定の設定](../../automerge/auto-merge-decision/README.md#設定)にある。


## 5. 動作確認

1. 試験用のイシューを作る。完了条件に、「1文を足す」など、小さな作業を書く
2. 本文を、`@claude`で始まるコメントにして、返事が付くかを見る
3. 別のイシューに、ラベル`ready-for-auto`を付ける
4. 数秒後に、「自動で着手しました」とコメントが付く。数分後に、PRができる

実行の様子は、ActionsタブのClaude Pickupで見られる。
動かないときは、末尾の表を見る。

参照側への展開は、部品ごとに確認する。部品は、着手・PR作成・CIの自動修正・通知である。未展開の参照側は、イシューで追う。


## 6. 日々の運用

イシューの書き方（完了条件・先に決めること・順番・workflowを変える作業・向かない作業）は、[書き方の型](../claude-auto-pickup-issue-writing.md)にある。
準備が終わってから、ラベルを付ける。途中のイシューには、付けない。

動きは、次の場所にある。

- 着手の条件・上限・依存の扱い: [着手してよい条件](../claude-auto-pickup/README.md#着手してよい条件)
- 次のイシューへの連鎖と、必要な設定: [次のイシューへ進む](../claude-auto-pickup/README.md#次のイシューへ進む連鎖)
- 待機した分の拾い直し: [拾い直し](../claude-auto-pickup/README.md#待機した分の拾い直し)
- 作られたPRのCIが失敗したとき: [見届けの仕組み](../claude-pr-watch.md)。承認とマージは、Claudeがしない

`needs-human`が付いたら、イシューのコメントを読む。答えたら、`needs-human`を外し、`ready-for-auto`を付け直す。
`claude-resume.yml`を入れたリポジトリでは、[回答のコメントで再開](../claude-auto-pickup-resume.md)できる。
直す箇所が無かったときも、`needs-human`が付く（[読み方](../claude-auto-pickup/README.md#直す箇所が無かったとき)）。

止めたいときは、ラベルを外す。作業中なら、Actionsの実行を、キャンセルする。


### 進み具合の見方（スマホ）

| 見る場所 | 分かること |
| --- | --- |
| イシュー一覧を、ラベル`auto-running`で絞る | いま作業中のイシュー |
| イシュー一覧を、ラベル`needs-human`で絞る | 人の返事や確認を待っているイシュー |
| イシューのコメント「自動で着手しました」のリンク | その1件の実行の画面 |
| 同じコメントの「作業の日時」 | 着手・PR作成・2回目以降のコミットの日時（[仕組み](../claude-timeline.md)。#2185のパッチの適用後） |
| イシューの、Claudeのコメントのチェックリスト | どこまで進んだか |
| ラベル`auto-breaker`の記録のイシュー | 自動処理が止まっているか（[停止と再開](../claude-auto-pickup-breaker.md)） |
| 各実行のJob Summaryの利用状況 | 費用の目安（[計測](../../cost-model/claude-batch-cost-experiment.md#計測と比較)） |
| Actionsタブの`Claude Pickup`・`Claude Repick` | 着手と拾い直しの履歴。動かなかった理由は、各実行のSummaryに残る |
