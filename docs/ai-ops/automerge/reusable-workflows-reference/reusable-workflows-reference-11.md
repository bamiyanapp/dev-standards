# reusable workflow 導入・入力リファレンス（11 / 23）

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_secret_scan` | PR差分に誤ってコミットされた認証情報を検知する（`secret-scan` job） | `true` |
| `enable_workflow_security_check` | workflow・composite actionの脆弱性をzizmorで検査する（`workflow-security-check` job。`workflow_security_check_mode`が`warn`の間は警告のみ。SHA固定の指摘は対象外） | `true` |
| `enable_workflow_syntax_check` | workflowとcomposite actionが、YAMLとして読めるかを確かめる（`workflow-syntax-check` job。読めなければ失敗にする。文法の誤りがあるworkflowは、ジョブが1つも起動せず失敗する。zizmorは、読めないファイルを飛ばす） | `true` |
| `enable_iac_check` | serverless.ymlのIaCをcheckovで検査する（`iac-check` job。IAMの過剰・S3の公開・HTTPS未強制に絞る。対象外と除外の方法は[`security-checks-default-on/README.md`](../../../ci-cd/cicd-security/security-checks-default-on/README.md)「IaCの静的検査の対象外と除外」） | `true` |
| `iac_check_files` | 上記の検査対象（カンマ区切り） | `serverless.yml` |
| `iac_check_mode` | `warn`は警告のみ、`fail`は指摘で失敗 | `warn` |
| `enable_dynamodb_protection_check` | DynamoDBテーブルのデータ保護設定を検査する（`dynamodb-protection-check` job） | `true` |
| `dynamodb_protection_files` | 上記の検査対象ファイル（カンマ区切り。SAMなら`infra/template.yaml`等） | `serverless.yml` |
| `dynamodb_protection_mode` | `warn`は警告のみ、`fail`は違反で失敗にする | `warn` |
| `enable_iam_actions_check` | バックエンドが使うDynamoDBのコマンドに対応するIAM Actionが、serverless.ymlにあるかを検査する（`iam-actions-check` job） | `true` |
| `iam_actions_serverless_file` | 上記が読むserverless.ymlのパス | `serverless.yml` |
| `iam_actions_source_dirs` | 上記が走査するソースのディレクトリ（カンマ区切り） | `backend/src` |
| `iam_actions_mode` | `warn`は警告のみ、`fail`は不足で失敗にする | `warn` |
| `enable_security_headers_check` | CloudFrontディストリビューションに、ResponseHeadersPolicyIdが関連付けられているかを検査する（`security-headers-check` job） | `true` |
| `security_headers_files` | 上記の検査対象ファイル（カンマ区切り） | `serverless.yml` |
| `security_headers_mode` | `warn`は警告のみ、`fail`は関連付けが無ければ失敗にする | `warn` |
| `enable_cdn_fonts_check` | HTML・CSS・JS/TSに、Google FontsのCDN読み込みが残っていないかを検査する（`cdn-fonts-check` job。未有効は`standards-warnings`が警告する） | `false` |
| `cdn_fonts_paths` | 上記の検査対象のパス（ファイルまたはディレクトリ。カンマ区切り） | `.` |
| `cdn_fonts_mode` | `warn`は警告のみ、`fail`はCDNの読み込みがあれば失敗にする | `warn` |
| `enable_eslint_rules_check` | 参照側のESLint設定が、規約の必須ルールをerror重要度で有効にしているかを検査する（`eslint-rules-check` job） | `true` |
| `eslint_rules_check_mode` | `warn`は警告のみ、`fail`は不足があれば失敗にする | `warn` |
| `enable_email_scan` | PR差分の追加行に実在のメールアドレスらしき文字列が無いかを検知する（`secret-scan` job内。`enable_secret_scan`も有効である必要があり、`self_ref`も必要） | `true` |
| `enable_agent_config_check` | AIコーディングツールの設定ファイルの変更を検知する（`agent-config-check` job） | `true` |
| `agent_config_check_mode` | `warn`は警告のみ、`fail`は危険な内容があれば失敗にする | `fail` |
| `npm_ignore_scripts` | `npm ci`・`npm install`のライフサイクルスクリプトを実行しない。未有効は`standards-warnings`が警告する | `false` |
