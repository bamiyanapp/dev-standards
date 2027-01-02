# イシューのラベル（状態）の遷移

イシューの状態は、ラベルで表す。この文書は、ラベルがいつ付き、いつ外れるかを、1枚の図にまとめる。
ラベルの意味の一覧は、[ラベルの入口](labels.md)を読む。

## 状態遷移図

矢印の番号は、下の表の番号である。「ラベルなし」は、状態ラベルが付いていないことを示す。
重要度と種別のラベルは、状態ではないため、省く。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
stateDiagram-v2
    state "精査前<br/>ラベルなし" as N
    state "自動着手待ち<br/>ready-for-auto" as R
    state "軽量LLM待ち<br/>local-llm-ok" as L
    state "着手中<br/>auto-running" as A
    state "PRのCI・マージ待ち<br/>ラベルなし" as P
    state "軽量LLMのPR<br/>local-llm-pr" as LP
    state "判断待ち<br/>needs-human<br/>仮決定はprovisionalも" as H
    state "依存待ち<br/>blocked" as B
    state "開発以外<br/>non-dev" as D
    state "確認待ち<br/>verify-only" as V
    state "パッチ適用待ち<br/>ラベルなし" as W
    state "記録のイシュー（別）<br/>auto-breaker<br/>失敗を記録中" as BK
    state "記録のイシュー（別）<br/>auto-breaker<br/>停止中" as BS

    [*] --> N: 1 人・AIが起票
    N --> R: 2 協業・フラグ付け<br/>下準備が完成
    N --> L: 3 協業・フラグ付け<br/>小さな定型の作業
    N --> H: 4 協業・フラグ付け<br/>判断が要る
    N --> B: 5 協業・フラグ付け<br/>ほかの結果を待つ
    N --> D: 6 協業・フラグ付け<br/>開発ではない
    N --> V: 7 協業・フラグ付け<br/>確認だけが残る

    R --> R: 8 自動開発<br/>待機
    R --> A: 9 自動開発<br/>着手の条件を満たす
    A --> P: 10 自動開発<br/>PRを作る
    A --> H: 11 自動開発<br/>PRが作れない
    A --> R: 12 復旧<br/>基盤の失敗
    P --> H: 13 見届け<br/>CIを直せない
    P --> [*]: 14 CI・人<br/>Closesのマージ
    P --> W: 15 CI・人<br/>Refsのマージ
    W --> [*]: 16 協業と人<br/>パッチを適用して閉じる

    L --> LP: 17 軽量LLM<br/>成功
    L --> R: 18 軽量LLM<br/>失敗して引き継ぐ
    LP --> [*]: 19 CI・人<br/>マージ

    H --> R: 20 人の回答・協業<br/>決まった
    H --> V: 21 協業<br/>決まった
    H --> B: 21 協業<br/>決まった
    H --> D: 21 協業<br/>決まった
    H --> H: 22 協業<br/>仮決定を差し戻す
    B --> R: 23 協業<br/>待ちが解けた
    V --> H: 24 協業<br/>人の確認が要る
    V --> [*]: 25 協業<br/>証拠を書いて閉じる
    D --> [*]: 26 人<br/>作業して閉じる

    [*] --> BK: 27 ブレーカー<br/>基盤の失敗
    BK --> BS: 28 ブレーカー<br/>連続3回
    BK --> [*]: 29 ブレーカー<br/>成功で閉じる
    BS --> [*]: 30 ブレーカー・人<br/>翌月か手で閉じる
```

![イシューのラベルの状態遷移 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/issue-status-transitions.png)

</details>
<!-- jscpd:ignore-end -->

## 役割の呼び名

| 図の呼び名 | 中身 |
|---|---|
| 協業 | 協業モードのセッション。人の答えを聞いて、ラベルを付け外しする |
| フラグ付け | 自動フラグ付けモードのセッション。質問せず、ラベルを付ける |
| 自動開発 | `claude-pickup`のバッチと、自動開発モードのセッション |
| 見届け | `claude-pr-watch`。PRのCIの失敗を直す |
| 復旧 | 基盤の失敗のあと、待機に戻す後片付け |
| ブレーカー | `claude-breaker.js`。失敗を記録し、自動処理を止める |

## 遷移の説明と根拠

### 精査と着手

| 番号 | だれが・いつ | 根拠 |
|---|---|---|
| 1 | 人かAIが、起票する | [イシューの書き方](claude-auto-pickup-issue-writing.md) |
| 2〜7 | 協業・フラグ付けが、精査したとき | [運転モード](../../../.claude/skills/operation-modes/SKILL.md)・[フラグ付け](operation-modes-flag-mode.md) |
| 4 | 自動開発モードも、判断点を見つけたら付ける。`ready-for-auto`は外す | [質問キュー](../../../.claude/skills/operation-modes/SKILL.md) |
| 8 | 依存が開いている・他が作業中・1日の上限・ブレーカーの停止 | [着手の判定](../../../.github/workflows/reusable-claude-pickup.yml) |
| 9 | 管理者が、自分のイシューにラベルを付けた。`ready-for-auto`は外れる | [自動着手](claude-auto-pickup/README.md) |

### 着手のあと

| 番号 | だれが・いつ | 根拠 |
|---|---|---|
| 10 | Claudeが実装して、PRを作る。後片付けで`auto-running`が外れる | [自動着手](claude-auto-pickup/README.md) |
| 11 | PRが作られずに終わった。後片付けが`needs-human`を付ける | [着手のworkflow](../../../.github/workflows/reusable-claude-pickup.yml) |
| 12 | APIが1回も通らない失敗。`needs-human`は付けず、`ready-for-auto`を付け直す | [ブレーカー](claude-auto-pickup-breaker.md) |
| 13 | 直す回数を使い切った。見届けが無く、CIが失敗したときも同じ | [見届け](claude-pr-watch.md) |
| 14・15 | CIが通り、自動か人がマージした | [閉じ方](#閉じ方closesとrefs) |
| 16 | 協業がパッチの適用のPRを作り、人がマージする。確認して閉じる | [パッチの適用](claude-auto-pickup-workflow-issues.md) |

### 軽量LLMの経路

| 番号 | だれが・いつ | 根拠 |
|---|---|---|
| 17 | `local-llm-ok`を付けると、すぐに動く。PRとイシューに`local-llm-pr`が付く | [軽量LLMの流れ](../cost-model/local-llm-in-auto-pickup.md) |
| 18 | 引き継ぎをコメントして、`ready-for-auto`を付ける | [引き継ぎ](../../../scripts/local-llm-propose.js) |
| 19 | CIが通り、マージされる。直せないPRには`claude-watch`が付く | [軽量LLMの流れ](../cost-model/local-llm-in-auto-pickup.md) |

`local-llm-ok`は、17と18のあとも、イシューに残る。

### 判断・依存・確認

| 番号 | だれが・いつ | 根拠 |
|---|---|---|
| 20 | 先頭が「回答」か「再開」のコメント。または、協業が記録して付け直す | [回答で再開](claude-auto-pickup-resume.md) |
| 21 | 協業が、答えを記録して、区分を付け直す | [協業の始め方](../../../.claude/skills/operation-modes/SKILL.md) |
| 22 | 仮決定を追認すれば20か21へ進む。差し戻せば`needs-human`に残る | [質問キュー](../../../.claude/skills/operation-modes/SKILL.md) |
| 23 | 待ちが解けた。`verify-only`や`non-dev`へ移すこともある | [区分](operation-modes-flag-mode.md#開発以外のイシュー) |
| 24・25 | 証拠がそろえば閉じる。人の確認が要れば、`needs-human`を付ける | [閉じる基準](close-without-verification-criteria.md) |
| 26 | 人が作業して、証拠をコメントする | [開発以外](operation-modes-flag-mode.md#開発以外のイシュー) |

20の回答コメントで付く`ready-for-auto`は、着手をすぐには起こさない。
拾い直し（`claude-repick`・毎時）が、付け直してから着手する。

### ブレーカーと復旧

| 番号 | だれが・いつ | 根拠 |
|---|---|---|
| 27 | 基盤の失敗の1回目で、記録のイシューが開く。まだ止めない | [ブレーカー](claude-auto-pickup-breaker.md) |
| 28 | 連続3回。翌月1日0時（日本時間）まで止める | [ブレーカー](claude-auto-pickup-breaker.md) |
| 29 | 止める前に、呼び出しが成功した | [判定のスクリプト](../../../scripts/claude-breaker.js) |
| 30 | 再開の時刻を過ぎた次の判定か、人が閉じる。手動停止は、人が閉じるまで続く | [再開する方法](claude-auto-pickup-breaker.md#再開する方法スマホでできる) |

- 停止中も、`ready-for-auto`は残る。再開すると、拾い直しが着手させる
- `claude-recover`は、30分ごとに動く。いまの実装は、`needs-human`の一覧を出すだけで、ラベルは動かさない
- 実装は、[`reusable-claude-recover.yml`](../../../.github/workflows/reusable-claude-recover.yml)にある

## ラベルの併用の禁止

| ラベル | 同時に付けないもの |
|---|---|
| `needs-human` | `ready-for-auto` |
| `blocked` | `ready-for-auto`・`local-llm-ok` |
| `verify-only` | `ready-for-auto`・`local-llm-ok` |
| `non-dev` | `ready-for-auto`・`local-llm-ok`・`verify-only` |

- 着手の判定が確かめるのは、`needs-human`と`auto-running`だけである。ほかの併用は、付ける側が防ぐ
- 本文に「依存: #番号」を書いた待機（8）は、`ready-for-auto`のままでよい。`blocked`は付けない
- `auto-running`は、自動着手のworkflowが付ける。見届けは、直す間、PRに付ける
- `provisional`は、`needs-human`と一緒に付ける。リポジトリに無ければ作る（色と説明は`.github/labels.json`）

## 閉じ方（`Closes`と`Refs`）

| PRの本文 | 使う場合 | マージ後 |
|---|---|---|
| `Closes #番号` | PRだけで、完了条件を満たす | イシューが閉じる（14） |
| `Refs #番号` | workflowの変更を、パッチで残す | イシューは開いたまま（15） |

- `Refs`のPRがマージされても、workflowの動きは変わらない。パッチを適用してから閉じる
- 適用のあとに確認だけが残るときは、`verify-only`を付ける
- パッチの分担は、[workflowの変更を含むイシュー](claude-auto-pickup-workflow-issues.md)を読む
