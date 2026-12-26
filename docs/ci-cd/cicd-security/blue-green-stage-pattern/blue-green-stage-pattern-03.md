# ブルーグリーン（stable/canary）デプロイパターン（3 / 6）

## 自動昇格・管理者ロールバック・詰まりの自動解消

- 自動昇格ワークフロー: 定期実行（例: 毎日）で、canaryデプロイからの経過日数（猶予期間）と`force_stable`を確認する。猶予期間を過ぎていれば`canary_weight`を100%にしてから`stable`側へ昇格し、canaryスタックを削除してKVSを既定値へリセットする。猶予期間の既定値は運用しながら調整する。最初は1週間程度で始め、確認サイクルを速めたい場合は1日程度まで短縮できる
- **canaryが実際に検証したコミットのみを昇格する**: 自動昇格ワークフローは、ジョブ先頭で1回だけcheckoutした「その時点のmain最新HEAD」を安易にstableへ昇格してはならない。日次バッチ化（キュー処理）とタイミングが重なると、canaryで一度も検証されていないキュー待ちコミットが存在し得る。このコミットがcanaryを経由せず直接stableへ昇格されてしまう事故につながる（karuta#1616、dev-standards#919）。canaryへ実際にデプロイしたコミットをgitタグで記録し、昇格時はこのタグのコミットを`git worktree add --detach`で別途checkoutする。そちらをstableへデプロイする
  - **`git worktree add`はサブモジュールを自動初期化しない**。メインのcheckoutステップ（`actions/checkout@v7`の`submodules: true`）とは異なる。worktree内ではサブモジュール配下のファイル（共有コードへのシンボリックリンク先等）が空のままになり、ビルドが解決エラーで失敗する。worktree作成直後に明示的な`git submodule update --init --recursive`を実行すること（dev-standards#927で実際に発生した障害）
  - デプロイステップには`timeout-minutes`を設定する。ビルド失敗後もデプロイツールのプロセスが終了せず無応答のままハングすることがある。その結果、GitHub Actionsの既定ジョブタイムアウト（360分）まで本番の異常状態（`canary_weight=100%`固定等）が残留する。この事故が実際に発生した（dev-standards#927）
- 管理者ロールバック: KVSの`force_stable`を手動でtrueに設定するワークフロー。トラフィックを即座にstable側へ固定し、canaryでの問題発覚時に使う
- **緊急デプロイ後の退行防止と自動最新化**: 本番障害等でstableへ緊急手動デプロイした場合、その内容はcanaryを経由していない。この状態で自動昇格が発火すると、canaryの古いコードでstableが上書きされ退行してしまう。これを防ぐため、昇格可否の判定に「stableの最終更新時刻がcanaryより新しいか」のチェックを加える。stableがcanaryを追い越している場合、昇格は安全側にスキップされる。ここで**スキップするだけで終わらせてはならない**。解消する手段が無いと、一度この状態になった時点で昇格が永続的にスキップされ続け、キュー待ちの更新も処理されない詰まりが起きる（実際にこの詰まりで新機能が本番に反映されない事態が発生した）。stableがcanaryより新しいと判定した場合は、キュー待ちの有無に関わらず**canaryを最新main HEADで強制的に最新化する**。canaryの内容は古くて意味の無いトライアルになっているため、上書きしても実害は無く、次回以降のサイクルで正しく検証・昇格が進むようになる
- **canary_weightの手動変更**: 検証目的で重みを一時的に変えたい場合に備え、専用ワークフローを用意しておく。`workflow_dispatch`で任意の%（0〜100）を指定してKVSの`canary_weight`を変更できる。これにより、AWS CLIを手動実行せずスマートフォンからでも調整できる。入力値が0〜100の整数であることを検証してから書き込む


### 自動昇格ワークフローの処理フロー

mainへのマージから昇格・詰まりの自動解消までの一連の流れを示す。状態の組み合わせ一覧（判定マトリクス、後述）とは別の視点として、どの順で何が起きるかを示す。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A["mainへマージ"] --> C["canary_queue_pendingをtrueにする<br/>（デプロイ自体は行わない）"]
    C --> D{"自動昇格workflowの<br/>定期実行（タイマー1）"}
    D -->|"canaryが空いている<br/>＋キュー待ちがある"| E["最新main HEADをcanaryへデプロイ<br/>（複数回マージが1回にまとまる）"]
    D -->|"canaryが使用中"| D
    E --> F{"canaryデプロイから<br/>猶予期間経過？（タイマー2）"}
    F -->|"未経過"| F
    F -->|"経過＋force_stableでない"| G{"stableがcanaryより<br/>新しい？"}
    G -->|"いいえ"| H["stableへ昇格・canary削除<br/>・KVSを既定値へリセット"]
    G -->|"はい（緊急デプロイ等）"| I["昇格せず、canaryを<br/>最新main HEADで強制的に最新化"]
    I --> F
    H --> D
```

（mermaid記法のソースは畳み込んで維持する。理由・運用は[文書形式の規約](../../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![自動昇格ワークフローの処理フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/blue-green-stage-pattern-03.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)
