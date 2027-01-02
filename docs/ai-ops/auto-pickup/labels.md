# 自動着手まわりのラベル（入口）

自動着手に関わるラベルを、1枚で全体把握するための入口である。
ラベルの正は、[`.github/labels.json`](../../../.github/labels.json)である。
ここでは、意味と、だれが動かすかを、短く示す。詳細は、リンク先の文書へ進む。
ラベルの移り変わりは、[状態遷移図](issue-status-transitions.md)を読む。

## 着手フラグは2種類ある

| フラグ | 拾うもの | 順序 |
|---|---|---|
| `ready-for-auto` | Claudeのバッチ・セッション | 通常の着手。重要度の高い順に拾う |
| `local-llm-ok` | 軽量LLM | 先に動く。失敗した件だけ、`ready-for-auto`が付く |

- `ready-for-auto`だけを読むと、「自動着手はClaudeだけ」と誤解しやすい
- 軽量LLMが成功した件は、`ready-for-auto`を通らず、PRになる
- 詳細: [軽量LLMの流れ](../cost-model/local-llm-in-auto-pickup.md)

## 着手のフラグ

| ラベル | 意味 | 付ける人・動き | 詳細 |
|---|---|---|---|
| `ready-for-auto` | Claudeが拾う | 人（協業・フラグ付け）。軽量LLMが失敗した件にも付く。着手で外れる | [自動着手](claude-auto-pickup/README.md) |
| `local-llm-ok` | 軽量LLMが先に試す | 人（協業）。付けた時点で動く | [軽量LLMの条件](../cost-model/local-llm-issues.md) |

## 状態

| ラベル | 意味 | 付ける人・動き | 詳細 |
|---|---|---|---|
| `auto-running` | 着手中 | 着手時に付き、終わると外れる | [自動着手](claude-auto-pickup/README.md) |
| `needs-human` | 人の判断が要る | PRが作られなかったときに付く。理由のコメントが必須（[移すときの決まり](needs-human-transition.md)）。回答のコメントで外れ、`ready-for-auto`が付く | [回答での再開](claude-auto-pickup-resume.md) |
| `provisional` | 推奨を仮に採用して進めた | 協業・自動の作業が、`needs-human`と一緒に付ける | [状態遷移図](issue-status-transitions.md) |
| `auto-breaker` | 自動処理の停止の記録 | 連続の失敗で、記録のissueに付く。閉じると再開する | [停止と再開](claude-auto-pickup-breaker.md) |

## 変更範囲の承認

| ラベル | 意味 | 付ける人・動き | 詳細 |
|---|---|---|---|
| `scope-approved` | 着手前に、変更範囲を承認した | 書き込み権限のある人。付けた時点の範囲が記録される | [承認した範囲の自動マージ](../automerge/approved-scope-merge-pattern.md) |

## PR用

| ラベル | 意味 | 付ける人・動き | 詳細 |
|---|---|---|---|
| `local-llm-pr` | 軽量LLMが作ったPR | 軽量LLMのジョブが付ける。内容は、人が読んでいない | [軽量LLMの流れ](../cost-model/local-llm-in-auto-pickup.md) |
| `claude-watch` | CIの完了まで見届ける | 軽量LLMが直せなかったPRに付く。手で付けてもよい | [PRの見届け](claude-pr-watch.md) |

## 要約

| ラベル | 意味 | 付ける人・動き | 詳細 |
|---|---|---|---|
| `status-digest` | 状況の要約 | 1日1回、固定のissueが書き換わる | [状況の要約](status-digest.md) |

## 着手の対象外

次の3つは、バッチが拾わない。
`ready-for-auto`・`local-llm-ok`とは、同時に付けない。

| ラベル | 意味 | 付ける人・動き | 詳細 |
|---|---|---|---|
| `verify-only` | 実装は済み。確認だけが残る | 人（協業・フラグ付け）。確認の証拠をコメントして閉じる | [閉じる基準](close-without-verification-criteria.md) |
| `non-dev` | 開発ではない作業 | 人（協業・フラグ付け）。人が進める | [フラグ付けモード](operation-modes-flag-mode.md) |
| `blocked` | 他のissueを待っている | 人。本文に「依存: #番号」を書く。閉じたら付け直す | [フラグ付けモード](operation-modes-flag-mode.md) |

## このほかのラベル

重要度（`priority: `）・リスク（`risk: `）・種別（`bug`・`enhancement`・`documentation`）は、この文書の対象外である。
リスクのラベルは、[自動マージの判定](../automerge/auto-merge-decision/README.md)を読む。
