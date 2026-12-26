# 自動マージとレビュー要否の判定

PRが自動でマージされるか、人の確認が要るかを、表と図でまとめる（[#2198](https://github.com/bamiyanapp/dev-standards/issues/2198)）。
判定の説明は、本書を正本とする。個別の仕組みの詳細は、各ドキュメントへのリンクで示す。


## マージの経路

PRをマージする仕組みは、3つある。判定は、互いに独立している。

| 経路 | 動くとき | 何を見るか | 図 |
| --- | --- | --- | --- |
| `merge` job（`reusable-ci.yml`） | PRのCIの最後 | 本書の「条件ごとの扱い」 | 図1 |
| 承認後のマージ（[`merge-on-approval-pattern.md`](../merge-on-approval-pattern.md)） | 人が承認したとき | 図1で止まったPRと、その承認 | 図2 |
| Renovate自身のマージ（[`renovate-automerge.md`](../../../ci-cd/cicd-security/renovate-automerge.md)） | Renovateの定期実行 | 更新の種別と、全チェックの成功 | 図3 |

どの経路でも、GitHubのルールセットは省けない。コードオーナーの承認が必須なら、承認までマージできない。
リリースPRなど、botが作ってその場でマージするPRは、本書の対象外である（[`cicd-pipeline-specification.md`](../../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)）。


## 図1: CIの最後の判定（`merge` job）

上から順に判定する。先に当たったものだけが、結果になる。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[PRのCIが終わる] --> B{下書きでなく<br/>チェックの集約が成功}
    B -- いいえ --> B1[マージしない<br/>直すのが先]
    B -- はい --> C{依存更新の適用リスクがHigh<br/>（救済の条件に当たらない）}
    C -- はい --> C1[マージしない<br/>リスクのコメントを読み<br/>人が判断する]
    C -- いいえ --> D{コードスキャンが<br/>止める結果か、未完了}
    D -- はい --> D1[マージしない<br/>jobは失敗になる]
    D -- いいえ --> E{risk: high・作成者・<br/>変更パス・self_ref空の<br/>どれかに当たる}
    E -- はい --> E1[人の確認を残す<br/>警告とコメントで正常終了]
    E -- いいえ --> F{必須レビューが<br/>未承認}
    F -- はい --> F1[承認待ち<br/>警告とコメントで正常終了]
    F -- いいえ --> G[自動マージ]
```

</details>
<!-- jscpd:ignore-end -->

![CIの最後の判定 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/auto-merge-decision-01.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

コードオーナーの承認待ち（F）は、マージを試みたときに、GitHubが拒否して分かる。
[`templates/CODEOWNERS`](../../../../templates/CODEOWNERS)の対象は、すべて変更パスの判定（E）にも当たる。このため、実際には先にEで止まる。
