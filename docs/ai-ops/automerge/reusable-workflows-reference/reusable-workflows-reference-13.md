# reusable workflow 導入・入力リファレンス（13 / 23）

- `enable_email_scan`: gitleaksはメールアドレス（個人情報）を検知しない。追加行だけを`scripts/detect-hardcoded-email.js`で確認し、見つかればファイル名・行番号・伏せ字だけをJob Summaryへ出して失敗する（値はログへ出さない）。`example.com`・`noreply`・`users.noreply.github.com`等は除外する。任意の階層のロックファイル（`package-lock.json`・`yarn.lock`・`pnpm-lock.yaml`）も、依存パッケージの公開連絡先による誤検知を避けるため対象外にする（[#1731](https://github.com/bamiyanapp/dev-standards/issues/1731)）。意図的に残すアドレスは、参照側リポジトリのルートの`.email-allowlist`へ書く（1行に1つ。完全一致のアドレスまたは`@ドメイン`）。詳細は[`public-repo-no-pii-pattern.md`](../../../privacy-ops/public-repo-no-pii-pattern.md)を参照する（[bamiyanapp/dev-standards#1364](https://github.com/bamiyanapp/dev-standards/issues/1364)）
- `enable_dynamodb_protection_check`: DynamoDBテーブルのデータ保護設定を検査する。実装は`scripts/check-dynamodb-protection.js`である。検査項目は4つである。ポイントインタイムリカバリ、削除保護、`DeletionPolicy: Retain`、`UpdateReplacePolicy: Retain`を確認する。TTLが有効なテーブルは対象外とする。それ以外の除外は、リソースの`Metadata.DevStandardsProtectionExempt`へ理由を書く。理由の無い除外は違反になる。`AWS::Serverless::SimpleTable`は保護設定を指定できない。そのため未検査として一覧に出す。導入時は、既存のテーブルが違反になる。そのため`warn`で始める。是正後に`fail`へ切り替える（[#1402](https://github.com/bamiyanapp/dev-standards/issues/1402)）

### CI実行回数削減

| 入力 | 説明 | デフォルト |
|---|---|---|
| `skip_verification_on_push` | `true`かつ`push`イベントの場合、主要な検証系jobをスキップする | `false` |
| `enable_path_filtering` | `frontend_dir`/`backend_dir`配下の変更有無に応じて該当jobを選択的にスキップする | `false` |

- `skip_verification_on_push`: 対象のjobは次の2グループ（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)）。
  - `package-test`・`standards-check`・`duplication-check`
  - `doc-duplication-check`・`architecture-check`・`text-lint`・`dead-link-check`
  - 前提の1つは、PRが`base_branch`と同期済みでなければマージ不可（up-to-date required）であることである。もう1つの前提は、Squash merge運用（マージ後のmainのツリーがPR headと完全に一致する）である。これら2つを前提にした最適化である。`pull_request`イベントで既に検証済みの内容を`push`側で再検証しない仕組みのため、この前提が成り立たない運用では有効化しないこと。
  - `frontend-e2e-test`・`render-mermaid-diagrams`は`push`イベントでのみ発生する副作用（`latest/`ベースラインの公開）を担う。そのためスキップ対象に含めない
- `enable_path_filtering`: 対象は次のjobである（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)）。
  - `package-test`（該当する要素）・`frontend-e2e-test`・`duplication-check`・`architecture-check`
  - ルート直下の`package.json`・`package-lock.json`・`.github/workflows/**`の変更は共通変更とみなす。いずれの判定でも「変更あり」を返す。`packages`入力使用時は対象外（常に全ジョブを実行する）。`standards-check`・`text-lint`・`doc-duplication-check`はいずれもリポジトリ全体のチェックのため対象外（常に実行する）。変更検出自体が失敗した場合は安全側に倒し全ジョブを実行する


### 依存更新Risk判定

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_dependency_risk_summary` | 依存更新PRのRisk SummaryをPRコメントへ投稿する（`dependency-risk-summary` job）。gating/auto_closeだけが有効でも補完して実行し、対象が無い場合や`self_ref`未指定の場合は警告してスキップする（#2652） | `true` |
| `enable_dependency_risk_gating` | 適用リスクがhighのPRで`merge` jobによる自動マージを行わない。summaryが`false`でも補完して`risk_level`を生成する（#2652） | `true` |
| `enable_dependency_risk_auto_close` | 適用リスクHigh・維持リスクLowのbot作成PRを自動クローズする | `false` |

判定フロー（flowchart付き）・各ルールの詳細は[`dependency-risk-judgment-renovate-logic.md`](../../../ci-cd/cicd-security/dependency-risk-judgment-renovate-logic/README.md)を参照する。
