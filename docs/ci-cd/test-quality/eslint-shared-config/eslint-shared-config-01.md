# ESLintの共有設定（sonarjs・必須ルール）

dev-standardsと参照側が、同じ基準でJSを検査するための共有設定である（[#2106](https://github.com/bamiyanapp/dev-standards/issues/2106)）。
ルールの考え方は、[`code-quality-conventions.md`](../code-quality-conventions/README.md)「lint」を参照する。


## 背景

共有ファイル（`shared/`・`textlint-rules/`）は、参照側のツリーへsymlinkされ、参照側のlintの対象になる。
以前は、dev-standards自身がJSをESLintで検査していなかった。
このため、共有ファイルの違反が、参照側の更新PRで初めて見つかった（#2105）。


## 共有設定の内容

実体は`shared/config/eslint.config.shared.js`の`createRecommendedConfig()`である。次をまとめて返す。

| 内容 | 値 |
|---|---|
| `@eslint/js` | `recommended` |
| `eslint-plugin-sonarjs` | `recommended` |
| `no-unused-vars` | `error`（大文字か`_`で始まる変数は除く） |
| `complexity` | `error`、上限15 |
| `max-lines` | `error`、上限300（空行・コメントを除く） |

規約の必須ルール（`enable_eslint_rules_check`が見るもの）は、これだけで満たせる。

`eslint.shared-rules.js`（`no-alert`・`fetch`の直接呼び出し禁止等）とは、役割が違う。両方を使うときは、後に書いた設定が優先される。
