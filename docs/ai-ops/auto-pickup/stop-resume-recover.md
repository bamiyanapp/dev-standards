# 自動着手を、止める・再開する・復旧する（入口）

止める・再開する・復旧する手順は、複数の文書に分かれている。
やりたいことから、読む文書へたどる入口である。
どの操作も、スマホのブラウザでできる。

| やりたいこと | 読む文書 |
| --- | --- |
| 自動着手を、まとめて止めたい | [手動停止](claude-auto-pickup-breaker.md#手動停止完成まで動かさない) |
| workflowを、1本ずつ止めたい | [一時的に止める](../../intro/claude-code-github-actions-operations/claude-code-github-actions-operations-02.md#一時的に止める) |
| 作業中の1件を止めたい | [着手後の止め方](claude-auto-pickup-setup/claude-auto-pickup-setup-03.md) |
| 止まっているか、理由を知りたい | [停止と再開](claude-auto-pickup-breaker.md) |
| 基盤の失敗で止まったのを、再開したい | [再開する方法](claude-auto-pickup-breaker.md#再開する方法スマホでできる) |
| 質問で止まったイシューを、再開したい | [質問への回答で再開する](claude-auto-pickup-resume.md) |
| 止まった分を、自動で戻したい | [止まった分の自動復旧](claude-auto-pickup-breaker.md#止まった分の自動復旧) |
| 自動着手を、撤去したい | [撤去する](../../intro/claude-code-github-actions-operations/claude-code-github-actions-operations-02.md#撤去する) |

## 止め方は、3つある

- まとめて止める: 記録のイシュー（ラベル`auto-breaker`）へ、手動停止の目印を入れる。閉じると、再開する
- workflowを止める: ActionsのDisable workflowで、1本ずつ止める。止める対象は、[停止と撤去](../../intro/claude-code-github-actions-operations/claude-code-github-actions-operations-02.md#停止と撤去)の一覧にある
- 1件を止める: イシューのラベルを外す。作業中なら、Actionsの実行をキャンセルする

## 関連

- ラベルの意味は、[ラベルの入口](labels.md)を読む
- 実行の状況の見方は、[status-digest](status-digest.md)を読む
