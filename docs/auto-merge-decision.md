# 自動マージとレビュー要否の判定

PRが自動でマージされるか、人の確認が要るかを、表と図でまとめる（[#2198](https://github.com/bamiyanapp/dev-standards/issues/2198)）。
判定の説明は、本書を正本とする。個別の仕組みの詳細は、各ドキュメントへのリンクで示す。

## マージの経路

PRをマージする仕組みは、3つある。判定は、互いに独立している。

| 経路 | 動くとき | 何を見るか | 図 |
| --- | --- | --- | --- |
| `merge` job（`reusable-ci.yml`） | PRのCIの最後 | 本書の「条件ごとの扱い」 | 図1 |
| 承認後のマージ（[`merge-on-approval-pattern.md`](merge-on-approval-pattern.md)） | 人が承認したとき | 図1で止まったPRと、その承認 | 図2 |
| Renovate自身のマージ（[`renovate-automerge.md`](renovate-automerge.md)） | Renovateの定期実行 | 更新の種別と、全チェックの成功 | 図3 |

どの経路でも、GitHubのルールセットは省けない。コードオーナーの承認が必須なら、承認までマージできない。
リリースPRなど、botが作ってその場でマージするPRは、本書の対象外である（[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)）。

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

![CIの最後の判定 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/auto-merge-decision-1.png)

コードオーナーの承認待ち（F）は、マージを試みたときに、GitHubが拒否して分かる。
[`templates/CODEOWNERS`](../templates/CODEOWNERS)の対象は、すべて変更パスの判定（E）にも当たる。このため、実際には先にEで止まる。

## 条件ごとの扱い

図1の順に並べる。どの行にも当たらないPRは、CIの成功後に自動でマージされる。

| 条件 | 自動マージ | レビュー・人の確認 | 止まり方 |
| --- | --- | --- | --- |
| 下書き | しない | 不要（下書きを解くのが先） | 「自動マージ」のjobがスキップされる |
| CIの失敗・キャンセル | しない | 不要（直すのが先） | `チェックの集約`が失敗し、失敗したjob名をログに出す（[#1919](https://github.com/bamiyanapp/dev-standards/issues/1919)） |
| 競合 | しない | 不要（直すのが先） | CIが始まらないか、「自動マージ」のjobが失敗する |
| 依存更新の適用リスクがHigh（本番の依存のメジャー更新など） | しない | 必要。リリースノートを確認し、手動でマージする | jobがスキップされる。Risk Summaryのコメントと`risk: high`ラベルが残る |
| コードスキャンの重大な指摘・未完了 | しない | 不要（直すのが先） | 「自動マージ」のjobが失敗する（[詳細](auto-merge-code-scanning-gate.md)） |
| `self_ref`が空 | しない | 必要 | 警告・Job Summary・PRコメントで正常終了 |
| `risk: high`ラベル（判定のたびに付け替える。古いラベルは外れる・[#2284](https://github.com/bamiyanapp/dev-standards/issues/2284)） | しない | 必要 | 同上 |
| 許可リストに無い作成者 | しない | 必要 | 同上 |
| 影響の大きいパスの変更（次の節） | しない | 必要 | 同上 |
| 必須レビュー（コードオーナー等）が未承認 | 承認まではしない | 承認が必要 | 同上。コメントは「承認待ち」になる |
| 上のどれにも当たらない（テスト・docs・機能・修正・依存のパッチやマイナー更新） | する | 不要 | - |

- **CI失敗の理由は、PRコメントには出ない**: `チェックの集約`が赤くなることで分かる。見送りの理由をコメントに残す案（#1919の案B）は、未実装である
- **依存更新の判定は、設定したときだけ働く**: `enable_dependency_risk_summary`と`_gating`を、両方とも有効にする。適用リスクがHighなら止める。計算の中身（メジャー更新の扱い・開発用の依存の緩和・脆弱性の救済・自動クローズ）は、[`dependency-risk-judgment-renovate-logic.md`](dependency-risk-judgment-renovate-logic.md)にだけ書く
- **救済に当たっても、止まる**: 脆弱性が残る方が危険な更新は、適用リスクの判定では止めない（図1の「救済」）。ただし`risk: high`ラベルが付くため、次の判定で人の確認が残る

## 人の確認を残す変更

次のパスを1つでも変えると、人の確認が残る（[#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)）。ファイルの移動は、移動元のパスも見る。

| 区分 | 対象のパス |
| --- | --- |
| CI/CD | `.github/workflows/`・`.github/actions/` |
| 承認の設定 | `CODEOWNERS` |
| AIツールの設定・指示書 | `.claude/`・`.cursor/`・`.gemini/`・`.vscode/`・`.mcp.json`・`CLAUDE.md`・`AGENTS.md`・`GEMINI.md`（ルートのもの） |
| 依存更新の経路 | `renovate.json`・`default.json`・`dev-standards`（サブモジュール） |
| インフラ・IAM | `infra/`・`serverless*.yml`・`template.yml`（`.yaml`も同じ） |
| 認証・認可 | パスに`auth`・`login`・`cognito`・`oauth`を含むもの。大文字で始まる名前（`Login.jsx`・`AuthContext.jsx`）も当てる。`.md`の文書は除く（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)・[#2201](https://github.com/bamiyanapp/dev-standards/issues/2201)） |
| CSP・セキュリティヘッダー | `csp.*` |
| DB移行 | `migrations/`・`db/migrate/` |
| 参照側が足したもの | `auto_merge_manual_review_paths`の正規表現 |

- **認証・認可の名前の当て方**: `Login.jsx`・`AuthContext.jsx`・`oauth.js`・`authorizer.js`も当てる（[#2201](https://github.com/bamiyanapp/dev-standards/issues/2201)）。`author`・`authority`だけの名前（`AuthorProfile.tsx`など）は、当てない
- **文書は、認証・認可として止めない**: ファイル名に`auth`や`login`を含む`.md`は、止めない（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）。コードは、これまでどおり止める
- **Renovateの版の数字だけの置き換えは、止めない**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: 作成者が`renovate[bot]`のときだけである。対象は、workflowの`uses: bamiyanapp/dev-standards/...@vX.Y.Z`と`self_ref`の版を上げる差分である。同じメジャーの中の、新しい版だけを許す。差分の行を、1行ずつ確かめる。ほかの行が1つでも変わるときは、止める。メジャー更新・ダウングレード・`@main`・SHA・ほかのactionも、止める
- **Renovateのサブモジュールdigestだけの置き換えは、止めない**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: 作成者が`renovate[bot]`のときだけである。対象は、`dev-standards`（サブモジュール）の`Subproject commit`の行だけが替わる差分である。workflowの版上げと一緒にdigestが替わる更新も、承認なしで自動マージの対象になる。差分が無い・読めない・形が違うときや、`renovate.json`・`default.json`の変更が混ざるときは、止める
- **版の数字の置き換えも、ルールセットは別に残る**: コードオーナーの承認が必須のままだと、判定を通っても、マージできない。承認なしで入るかは、次のRenovateのPRで確かめ、結果を#2278に書く
- **自己参照は、版を書かない**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: `reusable-cd.yml`内の自リポジトリのactionは、`$/`形式で参照する。実行中のコミットへ解決されるため、版の数字が無く、Renovateの版上げPR自体が発生しない。参照側が版を固定すれば、内部のactionも同じ版にそろう。コードオーナー承認必須のルールセットへ、Bypass listの設定は要らない。workflow変更のため、差分は`.github/pending-workflow-patches/2278.patch`に置く。適用後に、版上げPRが出ないことと、リリースが通ることを実例で確かめる
- **確かめられないときは止める**: 正規表現を読めないとき、または変更ファイルが多すぎて全件を見られないときも、人の確認を残す
- **workflowの変更は、報告だけを書き添える**（[#2279](https://github.com/bamiyanapp/dev-standards/issues/2279)・報告だけの段階）: 安全な型だけかを調べ、止まる理由の文に書き添える。判定は、変えない。許可方式で、安全と確かめられた型だけを通す。安全な型は、コメント・ステップ名・ログ文言（変数を含まない`echo`）・dev-standardsの版の数字・`mermaid_doc_paths`への文書の追加の5つである。権限・秘密情報・トリガー・`uses`・取得や実行のコマンド・式・実行環境・検査の弱め方を1行でも含むときは、人の確認を残す。`claude*`・`reusable-claude-*`・`cd`・`reusable-cd`・`release*`・`merge-on-approval*`・`reusable-ci`は、対象外で、常に人の確認を残す
- **報告から有効化へ**: 実際のworkflowのPRを10件以上、誤判定0件で報告できてから、有効化を決める。誤判定とは、危険な書き換えを「安全な型」と報告することである。有効化は、人の承認で行う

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

![止まったPRをマージする流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/auto-merge-decision-2.png)

- **承認できるのは、作成者以外である**: `claude[bot]`やRenovateのPRは、管理者が承認できる。管理者自身のPRは、手動でマージする（[管理者が1人の場合](repository-security-settings.md#管理者が1人の場合)）
- **適用リスクがHighで止まったPRは、対象外である**: 図2の目印になるコメントが付かないため、承認しても自動ではマージされない
- **workflowを変えるPR**: マージに使うトークンに`workflows`権限が無いと、承認してもマージできない。手動でマージする
- **条件の全体**: [`merge-on-approval-pattern.md`](merge-on-approval-pattern.md)「マージする条件」にある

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

![Renovate自身のマージの流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/auto-merge-decision-3.png)

- **`risk: high`でも、Renovateは止まらない**: ラベルや許可リストを見ないためである（[限界](renovate-automerge.md#限界)）
- **Renovateがマージしない更新も、図1の判定は受ける**: 当たる条件が無ければ、`merge` jobがマージする
- **待ち日数・対象・止め方**: [`renovate-automerge.md`](renovate-automerge.md)にある

## 設定

`reusable-ci.yml`の入力は、[`reusable-workflows-reference.md`](reusable-workflows-reference.md#自動マージ)にある。

- **作成者を絞る**: `auto_merge_allowed_authors`に、ログイン名を書く。空のときは、作成者では止めない。例は、`"bamiyanapp,renovate[bot],github-actions[bot],claude[bot]"`である
- **自動着手を使う参照側**: リストを書くときは、`claude[bot]`も足す。無いと、自動着手のPRは、内容によらず人の確認が残る（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）
- **`self_ref`を書く**: `uses:`のタグと同じ値にする
- **複合action `merge-pr`を使う参照側**: コードスキャン・作成者・ラベル・変更パスは、同じ判定をする。下書き・CI・適用リスクは、呼び出し側のjobで確かめる
- **`merge-pr`の承認待ち**: 警告とJob Summaryだけを残す。PRコメントが付かないため、図2の自動のマージは働かない

## dev-standards自身の設定

2026-12-25に確認した。

| 項目 | 状態 |
| --- | --- |
| 自動マージの判定（#1870）・テスト失敗の集約（#1919の案A） | 適用済み |
| 認証・認可の変更で止める（#2180） | 適用済み。大文字で始まる名前・`oauth`・`authorize`の漏れは、#2201で直した |
| 許可リスト | `bamiyanapp`・`renovate[bot]`・`github-actions[bot]`・`claude[bot]` |
| 許可リストへの`claude[bot]`の追加（#2180） | 適用済み。自動着手のPRは、CIが成功すると、自動でマージされる。`risk: high`・workflow・インフラ・認証の変更は、人の確認を残す |
| 適用リスクの判定（summary・gating・auto_close） | すべて有効 |
| コードオーナーの承認 | 必須。対象は[`.github/CODEOWNERS`](../.github/CODEOWNERS)のパス |
| 承認の必須人数 | 0人 |
| ルールセットの必須チェック | 指定なし。`merge` jobは、自分で`チェックの集約`を確かめる |
| 承認後のマージ | 導入済み（`merge-on-approval.yml`） |

## 実装の場所

判定を変えるときは、本書の表と図も直す。

| 判定 | 場所 |
| --- | --- |
| 図1の順序 | `.github/workflows/reusable-ci.yml`の`checks-gate`・`merge` job |
| ラベル・作成者・変更パス | `.github/actions/lib/autoMergePolicy.js` |
| workflowの差分の読み取り | `.github/actions/lib/workflowDiff.js`（版の数字の判定と共通） |
| workflowの変更の型の判定 | `.github/actions/lib/workflowChangePolicy.js` |
| コードスキャン | `.github/actions/lib/codeScanningGate.js` |
| 承認待ちの見分け方 | `.github/actions/lib/mergePrWithRetry.js`（`merge` jobには、同じ処理を複製している） |
| 図2 | `.github/actions/lib/mergeOnApproval.js` |
| 図3 | `default.json` |
