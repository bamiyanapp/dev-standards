# セキュリティ検査の「既定で有効」方針

セキュリティ検査は、既定で有効にする。外す場合は、理由を明示する。
検査9件は、`reusable-ci.yml`を取り込むだけで有効になる（[#2649](https://github.com/bamiyanapp/dev-standards/issues/2649)）。
未有効の警告は、読み取り専用の`standards-warnings`ジョブが既定で出す（[#2648](https://github.com/bamiyanapp/dev-standards/issues/2648)）。
自動修復コミットが要る`standards-check`だけは、opt-inのままである。


## 対象の検査

| 入力 | 検査 | 対象条件 |
| --- | --- | --- |
| `enable_secret_scan` | シークレット検知 | 常に |
| `enable_email_scan` | メールアドレス検知 | 常に（実行は`secret-scan`ジョブ内） |
| `enable_workflow_security_check` | workflowの脆弱性検査（zizmor） | 常に |
| `enable_eslint_rules_check` | ESLintルールの検査 | 常に |
| `enable_agent_config_check` | AI設定ファイルの変更の検知 | 常に |
| `enable_security_headers_check` | セキュリティヘッダー | `serverless*.yml`があるとき |
| `enable_iac_check` | IaCの静的検査（checkov） | `serverless*.yml`があるとき |
| `enable_iam_actions_check` | IAM権限 | `serverless*.yml`があるとき |
| `enable_dynamodb_protection_check` | DynamoDB保護設定 | `serverless*.yml`があるとき |
| `enable_cdn_fonts_check` | Google Fonts CDN読み込み | 既定は無効。未有効を警告する |
| `npm_ignore_scripts` | npmインストールスクリプトの無効化 | 既定は無効。未有効を警告する |

対象が無いリポジトリでは、警告してスキップし、失敗にはしない。
例えば、`serverless.yml`が無ければ、IaC・IAM・DynamoDB・ヘッダーの検査はスキップする。
`frontend_dir`に`package-lock.json`が無ければ、ESLintルールの検査はスキップする。
スクリプトを使う検査には、`self_ref`（`uses:`と同じバージョン）が必要である。
`self_ref`が無いと検査が起動しないため、`standards-warnings`が警告する。

## 警告の挙動

`standards-warnings`ジョブは、既定で有効であり、`contents: read`だけを要求する。
呼び出し側の権限が読み取りだけでも、起動失敗にはならない。
dev-standards submoduleも`self_ref`も無い場合は、警告してスキップする。
警告ジョブ自体を止める場合は、`enable_standards_warnings: false`と
`standards_warnings_opt_out_reason`への理由の両方を書く。理由が無ければ、警告を続ける。

`scripts/check-security-checks.js`が、`.github/workflows/*.yml`を読む。
既定で有効な検査は、明示的な`false`だけを未有効として警告する。
既定で無効な`enable_cdn_fonts_check`と`npm_ignore_scripts`は、`true`が無ければ警告する。
`enable_email_scan`の未有効は、`enable_secret_scan`の有効・無効によらず、単独で警告する。
警告のみで、終了コードは常に0である。

呼び出し側ファイルの不足も、同じジョブが警告する（[#2654](https://github.com/bamiyanapp/dev-standards/issues/2654)）。
対象は、CodeQL、claude-pr-watch、merge-on-approval、periodic-scans、cleanup-branchesである。
導入しない場合は、`.github/caller-workflows-opt-out.json`に理由を書く。
cleanup-branchesをscheduleで呼ぶのに`dry_run`が`false`でない場合も、効いていないとして警告する。
`dry_run`の既定は、実削除が破壊的なため、安全側の`true`のままである。
手動実行だけの呼び出しは、実行のたびに人が選ぶため、警告しない。
ci.ymlに`schedule`があっても、定期スキャンはreusable-ci内では有効化しない。
定期スキャンは、権限と起動条件がCIと異なるため、呼び出し側ファイルで分ける。

## 有効にしない場合

`enable_xxx: false`と、`.github/security-checks-opt-out.json`への理由の両方を書く。
理由のファイルだけでは、既定で有効な検査は止まらない。

```json
{ "enable_iam_actions_check": "IAMを定義するリソースが無い" }
```

理由が空の場合は、無効として警告する。
