# 依存更新Risk判定：定期リスクチェック（2 / 4）

### 3つの定期スキャン系セーフティネットの関係（issue #1174）

PRに依存しない定期スキャンは、上記の`reusable-dependency-full-scan.yml`以外にも2つある。`reusable-dependency-deprecation-scan.yml`の詳細は次を参照する。参照先は[`dependency-risk-judgment-renovate-logic.md`](../dependency-risk-judgment-renovate-logic/README.md)「deprecated（サポート終了）検知」節である。`reusable-runtime-version-scan.yml`は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)を参照する。3つはいずれも「Renovateの更新PRが来るまで何も検知しない」という同じ構造的な弱点を補う。対象・補うギャップはそれぞれ異なるため、一覧性を上げるためここで並べて示す。

| スキャン | 対象 | 補うギャップ |
|---|---|---|
| `reusable-dependency-full-scan.yml` | `package-lock.json`全体（直接・間接問わず） | 間接依存が親パッケージのsemver range外の更新を必要とするケース |
| `reusable-dependency-deprecation-scan.yml` | `package-lock.json`全体（既定で直接依存のみ） | 後継バージョンが存在せず、Renovateが更新PRを作れないケース |
| `reusable-runtime-version-scan.yml` | 稼働中プロセスが報告するランタイム（Node.js等）のバージョン | マネージドランタイム自体（npmパッケージの管轄外、karuta#1880） |
| `reusable-lambda-runtime-eol-scan.yml` | `serverless*.yml`に宣言されたLambdaのランタイム | ランタイムのサポート終了（時間が経つだけで近づく。PR時の検査は、PRが出ないと動かない。issue #1371） |

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[Renovateの更新PR] -->|作成された場合のみ動作| B[dependency-risk-summary job]
    C[package-lock.json全体] --> D[reusable-dependency-full-scan.yml]
    C --> E[reusable-dependency-deprecation-scan.yml]
    F[稼働中プロセスのランタイムバージョン] --> G[reusable-runtime-version-scan.yml]
    D -->|semver range外の間接依存| H[固定issueへ反映]
    E -->|後継バージョンが無いdeprecated| H
    G -->|マネージドランタイムの遅延| H
```

（mermaid記法のソースは畳み込んで維持する。理由・運用は[文書形式の規約](../../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![3つの定期スキャン系セーフティネットの関係 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-periodic-scans-02.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

`lockFileMaintenance`は、あくまで親パッケージのバージョン範囲内で解決可能な更新のみをカバーする。親パッケージ自体が古すぎて、より新しい間接依存を許容しない（range外にある）ケースは`lockFileMaintenance`だけでは検知できない。この残存ギャップを`reusable-dependency-full-scan.yml`が補う。

本機能は「検知して起票/更新する」までを担い、修正PRの自動作成は対象外とする。推移的依存は親パッケージの期待するバージョン範囲内にあるため、機械的に1パッケージだけ安全に更新する手段が無く、不適切な自動変更で動作を崩すリスクがあるためである。起票するIssue本文には、親パッケージの更新待ち・`package.json`の`overrides`での強制固定・採用自体の見直しを対応候補として記載し、人間の判断に委ねる。

**既知の限界（残存する検知ラグ・情報源の範囲）**。`reusable-dependency-full-scan.yml`自体は`workflow_call`のみでscheduleトリガーを持たない。実行頻度は呼び出し元リポジトリ（karuta等）が用意するcron設定に依存する。新しいCVEが公開されてから次回スキャンまでのラグは、呼び出し元の設定次第で生じる（例: 週1回呼び出す場合、最大1週間弱のラグが生じ得る）。また、本機能の脆弱性照会は`dependency-vulnerability-info.js`経由のOSV.devのみに依拠する。適用リスク側（`classifyRisk()`）が別途使うCISA KEVは、本フルスキャン側では使っていない。いずれも「検知するが直さない」という上記の設計上の割り切りと同種の、受容された既知の限界である。

**Renovate対応中PRの重複検知対策（issue #1163）**。フルスキャンはRenovateが既に対応PRを作成済みかどうかを元々見ていなかった。`minimumReleaseAge`待機中・Human Review待ち等のPRが既に存在する脆弱性も「新規検知」として重複して固定issueへ反映してしまう問題があった。パッケージ名をタイトルに含むopenなPRが存在する場合、issue本文の「対応PR」列へその番号を記載するようにした（`findRelatedPullRequest()`）。タイトル文字列の部分一致による簡易な判定のため、誤検出（無関係なPRが偶然同じ文字列を含む等）の可能性は残る。あくまで人間の判断を補助する目安であり、修正PRの自動作成・自動クローズの判断には使わない。
