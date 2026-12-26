# 依存更新Risk判定：Renovateの判断ロジック

本ドキュメントは、Renovate等が作成した依存更新PR単位で動作する判定ロジック（`reusable-ci.yml`の`dependency-risk-summary` job本体）を扱う。本仕組み全体の位置関係・外部データソース一覧は[`dependency-risk-judgment.md`](../dependency-risk-judgment.md)を参照する。PRの作成を待たずに動作する定期スキャンは[`dependency-risk-judgment-periodic-scans.md`](../dependency-risk-judgment-periodic-scans/README.md)を参照する。

**Renovate以外のPR（人・Claude・botのPR）は、[自動マージの判定](../../../ai-ops/automerge/auto-merge-decision/README.md)を見る。** 自動マージされるか、人の確認が要るかは、そちらが正本である。作成者・変更パス・必須レビューなど、依存更新に限らない条件も、そちらにだけ書く。本ドキュメントは、リスクの計算と、その救済・クローズの条件を扱う。

以下は、判定フロー全体を分岐を含む処理フローとして可視化したもの（[bamiyanapp/dev-standards#695](https://github.com/bamiyanapp/dev-standards/issues/695)）。本ドキュメントの各節がどこに対応するかの目次としても使える。個別の昇格ルールの詳細は本ドキュメントの各節、および`scripts/dependency-risk-classifier.js`のコードコメントを正本とし、ここでは全体構造のみを示す。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[依存更新PR] --> B{package-lock.jsonまたは<br/>GitHub Actions参照が変更された?}
    B -->|いいえ| C[risk_level/stale_risk_levelは生成されない]
    B -->|変更あり| D[update type・直接/間接判定]
    subgraph 情報収集
        D --> E[新バージョンの<br/>CVE/CVSS/KEV/EPSS取得]
        D --> F[旧バージョンの<br/>CVE/CVSS/KEV/EPSS取得]
        D --> G[Supply Chain<br/>チェック]
        D --> H[業務影響度<br/>（ブラスト半径）判定]
        D --> P[deprecated検知・<br/>放置検知・Scorecard取得]
    end
    subgraph 分類
        E --> I[適用リスク分類<br/>classifyRisk]
        G --> I
        H --> I
        F --> J[維持リスク分類<br/>classifyStaleRisk]
        H --> J
        P --> J
    end
    I --> K{適用リスク<br/>+ vulnerability_only_high}
    J --> L{維持リスク}
    K --> M{merge gateの判定}
    L --> M
    M -->|適用High かつ<br/>救済条件不成立| N[自動マージ停止]
    M -->|それ以外| O[自動マージ継続]
```

（mermaid記法のソースは畳み込んで維持する。下に`enable_mermaid_render`の再レンダリング画像を貼る。
理由・運用は[文書形式の規約](../../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![依存更新Risk判定フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-01.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


## Risk Summaryの投稿（`enable_dependency_risk_summary`）

対象は`package-lock.json`・`.github/workflows/*.yml`・`.github/actions/*/action.yml`のいずれかが変更されたPRである。このPRに対し、以下をまとめたRisk Summaryを投稿する。Phase 1は[#646](https://github.com/bamiyanapp/dev-standards/issues/646)、Phase 3は[#648](https://github.com/bamiyanapp/dev-standards/issues/648)を参照。目的は、Renovate等が作成した依存更新PRのリスク判断を補助する情報を用意することである。人間が調査を始める前にこの情報を提示する。各ステップは`continue-on-error: true`のため、このjobの失敗が`merge` jobをブロックすることはない。

- **update type・直接/間接判定**（CVE/CVSS/EPSS/KEV・CI結果・ファンアウト（dev-standards自体の更新の場合）の算出元にもなる、詳細は次節）
- GitHub Actions/reusable workflow参照の更新（dev-standards自体を含むworkflow参照のバージョン更新）
- **Supply Chainチェック**（新規install script・メンテナ変更・SBOM、詳細は次々節）
- **業務影響度（ブラスト半径）**: 変更された直接依存のimport元が、重要パスに該当する場合を考える。重要パスはリポジトリルートの`dependency-risk-critical-paths.json`で宣言する。形式は`{"criticalPaths": ["frontend/src/payment/"]}`で、パスのprefix文字列を指定する（globは使わない）。該当する場合、適用リスクを1段階昇格する。宣言が無い場合は昇格しない（[#689](https://github.com/bamiyanapp/dev-standards/issues/689)）
