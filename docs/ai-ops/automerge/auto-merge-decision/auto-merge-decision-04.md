# 自動マージとレビュー要否の判定（4 / 5）

## 図2: 止まったPRをマージする

「人の確認」か「承認待ち」で止まったPRは、内容を確認してから、承認または手動でマージする。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[人の確認・承認待ちで<br/>止まったPR] --> B{承認後のマージの<br/>workflowがある}
    B -- いいえ --> M[内容を確認し<br/>手動でマージする]
    B -- はい --> C[人が承認する]
    C --> D{CIが成功していて<br/>書き込み権限のある人が<br/>最新のコミットを承認した}
    D -- いいえ --> M
    D -- はい --> G[自動でマージする]
```

</details>
<!-- jscpd:ignore-end -->

![止まったPRをマージする流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/auto-merge-decision-04-1.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

- **承認できるのは、作成者以外である**: `claude[bot]`やRenovateのPRは、管理者が承認できる。管理者自身のPRは、手動でマージする（[管理者が1人の場合](../../../ci-cd/cicd-security/repository-security-settings/README.md#管理者が1人の場合)）
- **適用リスクがHighで止まったPRは、対象外である**: 図2の目印になるコメントが付かないため、承認しても自動ではマージされない
- **workflowを変えるPR**: マージに使うトークンに`workflows`権限が無いと、承認してもマージできない。手動でマージする
- **条件の全体**: [`merge-on-approval-pattern.md`](../merge-on-approval-pattern.md)「マージする条件」にある


## 図3: Renovate自身のマージ

Renovateは、図1の判定を通らずに、自分でマージする。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[Renovateの更新PR] --> B{メジャー・lockfileの<br/>定期更新・置き換え}
    B -- はい --> B1[Renovateは<br/>マージしない]
    B -- いいえ --> C{全チェックが<br/>成功またはスキップ}
    C -- いいえ --> C1[待つ]
    C -- はい --> D{コードオーナーの<br/>承認が必須で未承認}
    D -- はい --> D1[承認待ち]
    D -- いいえ --> G[Renovateがマージする]
```

</details>
<!-- jscpd:ignore-end -->

![Renovate自身のマージの流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/auto-merge-decision-04-2.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

- **`risk: high`でも、Renovateは止まらない**: ラベルや許可リストを見ないためである（[限界](../../../ci-cd/cicd-security/renovate-automerge.md#限界)）
- **Renovateがマージしない更新も、図1の判定は受ける**: 当たる条件が無ければ、`merge` jobがマージする
- **待ち日数・対象・止め方**: [`renovate-automerge.md`](../../../ci-cd/cicd-security/renovate-automerge.md)にある


## 設定

`reusable-ci.yml`の入力は、[`reusable-workflows-reference.md`](../reusable-workflows-reference/reusable-workflows-reference-06.md#自動マージ)にある。

- **作成者を絞る**: `auto_merge_allowed_authors`が空のときは、許可リストを導出する（#2653）。導出先は、リポジトリ所有者と`renovate[bot]`・`claude[bot]`・`github-actions[bot]`である。明示指定が優先し、`"*"`は作成者を制限しない。リストに無い作成者は、失敗にせず警告・コメントを残して人の確認を残す
- **自動着手を使う参照側**: リストを書くときは、`claude[bot]`も足す。無いと、自動着手のPRは、内容によらず人の確認が残る（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）
- **`claude[bot]`の範囲**: `@claude`への依頼で作ったPRの作成者でもある。リストに足すと、そのPRも自動マージの対象になる
- **足しても残る確認**: `risk: high`ラベルと、[人の確認を残す変更](auto-merge-decision-03.md#人の確認を残す変更)は、人の確認が残る。認証・認可は、名前によっては当たらない。当たらない実装は、足す前に`auto_merge_manual_review_paths`で指定する
- **複合action `merge-pr`を使う参照側**: コードスキャン・作成者・ラベル・変更パスは、同じ判定をする。下書き・CI・適用リスクは、呼び出し側のjobで確かめる
- **`merge-pr`の承認待ち**: 警告とJob Summaryだけを残す。PRコメントが付かないため、図2の自動のマージは働かない
