# イシュー自動消化の構成と流れ（図）

[`claude-auto-pickup.md`](claude-auto-pickup/README.md)の仕組みを、図にまとめる。文章での説明は、そちらを参照する。
ラベルの全体は、[ラベルの入口](labels.md)にある。着手フラグは、`ready-for-auto`と`local-llm-ok`の2種類である。
導入の手順は、[`claude-auto-pickup-setup.md`](claude-auto-pickup-setup/README.md)にある。カリキュラム上の位置づけは、[`ai-driven-app-phase6-auto-pickup.md`](../../ai/ai-driven-app-phase6-auto-pickup.md)にある。

## 構成

参照側のリポジトリには、薄い入口のworkflowを4つ置く。中身は、dev-standardsの共通workflowである。
CIの失敗を直す流れは、[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)のパッチの適用後の動きを書く。
GitHub Actionsは、リポジトリ自身のgitの中のworkflowだけを読む。このため、入口のファイルは、参照側ごとに置く。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    subgraph U["利用者（スマホのブラウザ）"]
        L["イシューにラベルを付ける<br/>（ready-for-auto）"]
        M["PRの承認・マージ<br/>（workflowを変えるPRだけ）"]
    end
    subgraph P["参照側リポジトリ"]
        C1["claude-pickup.yml<br/>ラベルで起動<br/>Secret: CLAUDE_CODE_OAUTH_TOKEN"]
        C2["claude-repick.yml<br/>毎時17分に起動<br/>Secret: BOT_TOKEN"]
        C3["claude.yml<br/>@claude で起動"]
        C4["claude-pr-watch.yml<br/>CIの完了で起動<br/>Secret: CLAUDE_CODE_OAUTH_TOKEN"]
    end
    subgraph D["dev-standards（共通）"]
        R1["reusable-claude-pickup.yml<br/>判定・実行・後始末"]
        R2["reusable-claude-repick.yml<br/>待機分を付け直す"]
        R3["reusable-claude.yml<br/>@claude に応答する"]
        R4["reusable-claude-pr-watch.yml<br/>CIの失敗を直す（2回まで）"]
    end
    A["claude-code-action<br/>Claudeが実装し、PRを作る・直す"]
    CI["CI → 自動マージ"]
    L --> C1
    C1 -->|uses| R1
    C2 -->|uses| R2
    C3 -->|uses| R3
    CI -->|"完了のイベント"| C4
    C4 -->|uses| R4
    R1 --> A
    R3 --> A
    R4 -->|"失敗したとき"| A
    R2 -->|"BOT_TOKENで付け直す"| L
    A --> CI
    CI -.-> M
```

</details>
<!-- jscpd:ignore-end -->

![構成図 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/claude-auto-pickup-architecture-1.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

- 利用者の作業は、ラベルを付けることと、workflowを変えるPRの承認・マージである
- Secretsは、参照側に登録する。`CLAUDE_CODE_OAUTH_TOKEN`は着手とCIの失敗の直しに、`BOT_TOKEN`は拾い直しに使う
- 通常のPRは、CIが通れば、自動でマージされる。workflowを変えるPRは、人の承認とマージが要る

## ラベルの状態

イシューの状態は、ラベルで表す。着手すると、`ready-for-auto`が`auto-running`に変わる。
次の図は、自動着手の範囲だけを示す。全ラベルの遷移は、[状態遷移図](issue-status-transitions.md)を読む。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
stateDiagram-v2
    state "待機<br/>ready-for-auto" as W
    state "作業中<br/>auto-running" as A
    state "軽量LLM待機<br/>local-llm-ok" as L
    state "PR作成" as P
    state "要判断<br/>needs-human" as H
    [*] --> W: ラベルを付ける
    [*] --> L: 小さな定型の作業は、こちらのラベルを付ける
    L --> P: 軽量LLMが実装してPRを作る
    L --> W: 失敗したら、引き継ぎを残して、ready-for-autoを付ける
    W --> A: 条件を満たす
    W --> W: 依存待ち・他が作業中・上限<br/>連鎖と毎時で、拾い直す
    A --> P: Claudeが実装してPRを作る
    A --> H: PRが作られない
    P --> P: CIが失敗したら、別の作業で直す（2回まで）
    P --> H: 直らない
    P --> [*]: CIが通り、マージされ、イシューが閉じる
    H --> W: 答えて、ラベルを付け直す
    H --> [*]: 直す箇所が無ければ、人が閉じる
```

</details>
<!-- jscpd:ignore-end -->

![ラベルの状態遷移 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/claude-auto-pickup-architecture-2.png?e46e8af5044be6e44eb4f511b9e329f7a4a9f292)

各状態の意味と、関係する仕組みは、次にある。

- 状態の意味と、待機になる条件: [状態とラベル](claude-auto-pickup/README.md#状態とラベル)・[着手してよい条件](claude-auto-pickup/README.md#着手してよい条件)
- 待機した分の拾い直し: [次のイシューへ進む](claude-auto-pickup/README.md#次のイシューへ進む連鎖)・[拾い直し](claude-auto-pickup/README.md#待機した分の拾い直し)
- CIの失敗を直すあいだの扱い: [見届けの仕組み](claude-pr-watch.md)
- 要判断（`needs-human`）へ移す条件（理由のコメントは必須）: [移すときの決まり](needs-human-transition.md)
- 要判断（`needs-human`）からの再開: [回答で再開する](claude-auto-pickup-resume.md)・[直す箇所が無かったとき](claude-auto-pickup/README.md#直す箇所が無かったとき)
- workflowの変更を含むイシューを閉じる順番: [パッチの適用](claude-auto-pickup-workflow-issues.md)

## 軽量LLMの経路

着手のフラグは、2種類ある。`ready-for-auto`はClaude、`local-llm-ok`は軽量LLMである。
`local-llm-ok`が付いたイシューは、Claudeの前に、軽量LLMが先に試す。
成功したら、PRを出す。PRには、ラベル`local-llm-pr`が付く。
失敗したときは、引き継ぎをコメントし、`ready-for-auto`を付ける。以後は、通常の着手になる。
流れの全体は、[自動着手の中の、軽量LLMの流れ](../cost-model/local-llm-in-auto-pickup.md)を読む。
軽量LLM向けのイシューの書き方は、[`local-llm-issues.md`](../cost-model/local-llm-issues.md)を読む。

## 1件の流れ

ラベルを付けてから、イシューが閉じるまでの流れである。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
sequenceDiagram
    participant U as 利用者
    participant I as イシュー
    box rgb(255,247,237) GitHub Actions の実行環境
        participant A as GitHub Actions
        participant C as Claude
    end
    participant P as PR・CI
    U->>I: ラベル ready-for-auto を付ける
    I->>A: labeledイベントで、pickupを起動
    A->>A: 判定ジョブ（管理者・投稿者・依存・上限などを確かめる）
    A->>I: auto-running に付け替え、着手のコメント
    A->>C: 作業ジョブで、準備のコマンドを動かし、起動
    C->>C: 完了条件に沿って実装する
    C->>C: 実行環境の中で検査する（テスト・lint・ビルド。通るまで直す）
    A->>P: PRを作る（gh pr create。本文に Closes を書く）
    A->>I: 後片付けジョブ（auto-running を外す。PRが無ければ needs-human）
    A->>A: 次の待機分を拾い直す（連鎖）
    P->>A: CIの完了のイベントで、見届けを起動
    opt CIが失敗した（2回まで）
        A->>C: 失敗のログを渡して、新しい短い作業を起動
        C->>P: 直して、同じブランチへpushする
        A->>I: 直らなければ needs-human と理由
    end
    P->>P: CIが通ると、自動でマージする
    P->>A: マージ後に、拾い直しを起動する
    P->>I: イシューが閉じる
```

</details>
<!-- jscpd:ignore-end -->

![1件の着手の流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/claude-auto-pickup-architecture-3.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

着手してよい条件は、[着手してよい条件](claude-auto-pickup/README.md#着手してよい条件)にある。
