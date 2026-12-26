# 依存更新Risk判定：Renovateの判断ロジック（4 / 9）

### SBOM（Software Bill of Materials）

SBOMはRisk判定そのものには使わない。**「何が入っているか」を記録するための証跡**である（本体はartifactとして保存し、要約のみRisk Summaryコメントに掲載する）。artifact（zip）をスマートフォンで開いて確認するのは現実的ではないため、ライセンス不明のコンポーネントだけは名前・バージョンをコメント内へ直接列挙する（[#716](https://github.com/bamiyanapp/dev-standards/issues/716)）。

依存関係を記録しておくことで、将来新たなCVEが公表された際に影響範囲を逆引きできる。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    App[Application] --> A[library A] --> B[library B] --> C[library C]
```

（mermaid記法のソースは畳み込んで維持する。下に`enable_mermaid_render`の再レンダリング画像を貼る。
理由・運用は[文書形式の規約](../../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![依存関係チェーンの例 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-04-1.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

上記の依存関係が分かっていれば、`library C`に新規CVEが公表された場合、`library B`・`library A`経由で`Application`まで影響が及ぶことを即座に追跡できる。


### Risk Engineとの接続

install script・メンテナ変更の検知結果は、適用リスク分類（`classifyRisk()`、`scripts/dependency-risk-classifier.js`）へそのまま入力される。install scriptの検知は無条件でHighへ格上げする。メンテナ変更の検知は、新旧メールドメインが一致する場合（フリーメールブロックリスト対象外）、または新バージョンがnpm Trusted Publishing経由の場合のみMediumへ緩和する。それ以外はHighへ格上げする。一方、SBOMの生成結果（`sbom.json`・要約）は適用リスク分類には渡されない。Risk Summaryコメント上の別セクションとして表示されるのみである。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    I1["install script検知: NEW"] --> R["classifyRisk()"]
    I2["メンテナ変更検知: CHANGED"] --> R
    R --> O["適用リスク（Low/Medium/High）"]
    I3["SBOM生成: 実施済み"] -.->|Risk判定へは渡らない、証跡として別表示のみ| S[証跡表示のみ]
```

（mermaid記法のソースは畳み込んで維持する。下に`enable_mermaid_render`の再レンダリング画像を貼る。
理由・運用は[文書形式の規約](../../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![Risk Engineとの接続 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-04-2.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)
