# コード品質規約（lint・stylelint・CodeQL・textlint・dependency-cruiser）

`reusable-ci.yml`が提供するテストカバレッジ閾値（`coverage_threshold`・`e2e_coverage_threshold`）には目標値がある。コード重複検知（`duplication_threshold`）にも同様に目標値がある。目標値はテストカバレッジ80%以上・重複率5%以下である。この目標値は[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)・[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)側の各入力説明に明記されている。

本ドキュメントは、それらとは別に`reusable-ci.yml`の入力としては存在しない**lintルール自体**を扱う。karutaでの実運用を通じて調整済みの構成を、新規プロダクトが「まずはこれに従っておけばよい」基準としてまとめる。

**位置付け**: ここに挙げるルール・しきい値は絶対的な固定値ではなく、実運用で検証済みの参考値。プロダクトの性質（コードベースの規模、既存の技術的負債の量等）に応じて調整してよい。ただし調整する場合は、その理由をプロダクト側の`CLAUDE.md`やissueに残すことを推奨する。


## lint

ESLintを標準とする（新規TypeScriptプロジェクトを含む全プロダクト）。[`client-only-vite-spa-pattern.md`](../../../frontend/client-only-vite-spa-pattern/README.md)「lint」に設定例がある。

- **循環的複雑度**: ESLint組み込みの`complexity`ルールを`error`重要度、しきい値`15`で有効化する
- **`eslint-plugin-sonarjs`**: `recommended`ルールセットをそのまま適用する。認知的複雑度（cognitive complexity）等、`complexity`ルールでは検知できない観点を補う
- **未使用変数**: `no-unused-vars`（TypeScriptプロジェクトでは`@typescript-eslint/no-unused-vars`）を`error`重要度で有効化する。フロントエンドではReactのコンポーネント名等、大文字始まりの識別子を除外する`varsIgnorePattern: '^[A-Z_]'`の付与を検討する
- **アクセシビリティ**: React（JSX/TSX）を持つパッケージでは、`eslint-plugin-jsx-a11y`の`recommended`を適用する（issue #1416）。静的に検知できるのは一部である。ラベルの無い入力欄や、役割の食い違いは検知できる見込みである。`aria-selected`の付け忘れのような「状態」の不足は、検知できないものがある。実際にどこまで検知できるかは、導入したプロダクトで確認して追記する
- **ファイルサイズ**: ESLint組み込みの`max-lines`ルールを`error`重要度で有効化する（issue #530）。複雑度（`complexity`・cognitive complexity）は1関数の複雑さを検知するルールである。小さな関数・コンポーネントが大量に詰め込まれ肥大化した1ファイル自体は検知できない。そのため、分割を促す別軸の観点として追加する。他プロダクトでの実測値に基づくラチェット値がまだ無い。そのためしきい値はESLint公式の既定値を出発点とする。`{ max: 300, skipBlankLines: true, skipComments: true }`（コメント・空行を除いた実効300行）である
- **lintスクリプト自体は`--max-warnings 0`で実行する**。`warn`重要度のルールを設定しても、この設定がなければ実質的に無視されてしまうため、警告を許容しない運用にはこの指定が必須

上のルールは、共有設定（`shared/config/eslint.config.shared.js`）でまとめて有効にできる（#2106）。読み込む手順は、[`eslint-shared-config.md`](../eslint-shared-config/README.md)を参照する。


### 必須ルールの検知（`enable_eslint_rules_check`）

ESLint設定は、参照側が個別に持つ。規約へルールを足しても、参照側の設定は変わらない。`enable_eslint_rules_check`で、参照側の設定が必須ルールを満たしているかを検知できる（issue #1421）。

- `npx eslint --print-config <代表ファイル>`の出力を見る。設定ファイルの書き方に依存しない
- 必須ルールは、`complexity`・`max-lines`・`no-unused-vars`（TypeScript版でもよい）・`sonarjs/*`である。いずれも、`error`重要度で有効であることを確認する
- 必須ルールの一覧は、`scripts/eslint-required-rules.json`の1か所で管理する。上の規約へルールを足したら、ここへも足す
- 既定は警告のみ（`eslint_rules_check_mode: warn`）である。既に規約値を超えるファイルがある参照側は、有効化した時点でlintが失敗する。現状値を上限にして、段階的に下げてから、`fail`へ切り替える


### a11yルールの段階的な導入

既存のプロダクトでは、導入時に違反が多数出ることがある。次の順で進める。

1. `jsx-a11y`のルールを`warn`で有効にし、件数を把握する
2. `--max-warnings 0`と両立させるため、導入用の一時的な設定として`--max-warnings <現在の件数>`を使う。件数が増えないことを保証できる
3. 件数を減らしながら、ルールを`error`へ上げる。最終的に`--max-warnings 0`へ戻す

`oxlint`を使うプロダクトでは、対応するルールの有無を確認する。共有設定の整備は#1376で扱う。
