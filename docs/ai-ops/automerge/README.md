# 自動マージ・承認

[AIエージェント運用](../README.md)の小分類である。

- [`auto-merge-decision/`](auto-merge-decision/README.md): PRが自動でマージされるか、人の確認が要るかの判定を、表とmermaid図でまとめた正本。CI・承認後・Renovateの3つの経路を示す（#2198）
- [`auto-merge-code-scanning-gate.md`](auto-merge-code-scanning-gate.md): 自動マージの前に、コードスキャン（CodeQL）の結果を確かめる仕組み。高以上の新しい指摘が残る間は、マージしない（#1961）
- [`merge-on-approval-pattern.md`](merge-on-approval-pattern.md): 承認（コードオーナーのレビュー）をきっかけに、CIが通ったPRを自動でマージする再利用workflowの使い方
- [`approved-scope-merge-pattern.md`](approved-scope-merge-pattern.md): 着手前に人が承認した変更範囲の内側なら、影響の大きいパスの変更も、テストが通れば自動でマージする仕組み（#2726）。
- [`post-merge-workflows-pattern.md`](post-merge-workflows-pattern.md): 自動マージの後に、配信などのworkflowを起動する設定。`BOT_TOKEN`が無いときに必要な権限（#1748）
- [`bot-token-setup.md`](bot-token-setup.md): `BOT_TOKEN`が無いと動かない機能の一覧と、有無の確かめ方・登録・リンクを手で足す手順（#2107）
- [`reusable-workflows-reference/`](reusable-workflows-reference/README.md): 参照側へのdev-standardsの導入手順と、CI・CDを含むreusable workflow全入力のリファレンス
