# 依存更新Risk判定：Renovateの判断ロジック（8 / 9）

## 維持リスク

このPRを適用せず現行バージョンに留まる場合のLow/Medium/High判定（更新前バージョンのCVE/KEVを見る、[#690](https://github.com/bamiyanapp/dev-standards/issues/690)）。業務影響度に該当する場合はlowからmediumへ1段階昇格する。維持リスクのhighへの昇格は既知のCVE/KEV、または旧バージョンのdeprecated検知（上記、[#945](https://github.com/bamiyanapp/dev-standards/issues/945)）のみを根拠とする設計のため、ブラスト半径単独ではhighへ昇格しない（[#701](https://github.com/bamiyanapp/dev-standards/issues/701)）。

### 維持リスク判定マトリクス（`classifyStaleRisk()`）

既定値は`low`。`classifyRisk()`とは異なり、情報不明時は安全側（＝自動マージ対象を広げない方向）として`low`へフォールバックする点に注意する。

| 条件 | 昇格先 | 補足 |
|---|---|---|
| 現行バージョンの脆弱性情報の取得に失敗した（不明） | 昇格なし（lowのまま） | `classifyRisk()`とは逆方向の安全側。「不明だから自動マージ対象を広げる」を避ける |
| 現行バージョンにKEVに該当する脆弱性がある | 🔴 High | |
| 現行バージョンにCritical/High severityのCVEが残っている（KEVに該当しない場合のみ） | 🟡 Medium | KEVがある場合はHigh判定が優先され、この行は評価されない |
| 現行バージョン（更新前）がnpm registry上でdeprecatedである | 🔴 High | サポート終了により今後の脆弱性修正が期待できないため（[#945](https://github.com/bamiyanapp/dev-standards/issues/945)） |
| 現行バージョンが直近2年間（既定値）新バージョンを公開していない（放置検知） | 🟡 Mediumへキャップ（lowのみ変化） | deprecated検知より弱い信号のためhighへは昇格しない（[#1076](https://github.com/bamiyanapp/dev-standards/issues/1076)）。既にMedium/Highならreasonのみ追記 |
| 現行バージョンのOpenSSF Scorecardスコアが3点未満（既定値） | 🟡 Mediumへキャップ（lowのみ変化） | 質的評価のためhighへは昇格しない（[#1077](https://github.com/bamiyanapp/dev-standards/issues/1077)）。既にMedium/Highならreasonのみ追記 |
| 変更された直接依存が重要パス（宣言済み）からimportされている（ブラスト半径） | 🟡 Mediumへキャップ（lowのみ変化） | medium→highへの昇格は行わない（[#701](https://github.com/bamiyanapp/dev-standards/issues/701)）。既にMedium/Highならreasonのみ追記 |
| 上記いずれにも該当しない | 🟢 Low | |


## 判定結果マトリクス（適用リスク×維持リスク）

以下の節で説明する個別のロジックを、最終結果の一覧として整理したもの。

| 適用リスク（行）↓ ／ 維持リスク（列）→ | 🟢 Low | 🟡 Medium | 🔴 High |
|---|---|---|---|
| **🟢 Low** | 自動適用 | 自動適用 | 自動適用 |
| **🟡 Medium** | 自動適用 | 自動適用 | 自動適用 |
| **🔴 High** | スキップ\*1 | 人が判定\*2 | 自動適用\*3 または 人が判定\*2 |

\*1 自動クローズ。bot作成PRのみ対象（「適用リスクHigh・維持リスクLowのPRの自動クローズ」参照）。人間作成PRは対象外で、通常のCI判定に委ねる。
\*2 自動マージ停止。「新旧どちらも選べない」ケース（major update・CI失敗・supply chain異常が理由のHigh）で、人間の判断を待つ。
\*3 `vulnerability_only_high`（Highの理由がCVE/KEV残存のみであること）の場合のみ。放置の方が危険なため、依存リスク判定では止めない。ただし、`risk: high`ラベルにより、`merge` jobは人の確認を残す（「merge gateとの連携」参照）。

適用リスクLow/Medium行が常に「自動適用」なのは、本仕組みが適用リスクHighの場合のみ介入する設計のため。
