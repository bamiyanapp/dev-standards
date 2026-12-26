# reusable workflow 導入・入力リファレンス（10 / 23）

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_mermaid_render` | mermaidブロックをPNGへ事前レンダリングし`docs-diagrams`ブランチへ公開する（`render-mermaid-diagrams` job） | `false` |
| `mermaid_doc_paths` | レンダリング対象Markdownファイルパス | `""` |
| `enable_text_lint` | textlintによるMarkdown文章品質チェック（`text-lint` job） | `false` |
| `text_lint_paths` | lint対象Markdownのglobパターン | `""` |
| `enable_dead_link_check` | Markdown間の相対リンク切れを検証する（`dead-link-check` job） | `false` |
| `dead_link_check_paths` | 検証対象Markdownのglobパターン | `""` |
| `enable_integration_test` | 結合テストを実行する（`integration-test` job。失敗すると`merge`をブロックする） | `false` |
| `integration_test_dir` | 結合テストのコマンドを実行するディレクトリ | `"backend"` |
| `integration_test_command` | 結合テストを実行するコマンド | `"npm run test:integration"` |
| `integration_test_dynamodb_local` | 結合テストの前にDynamoDB Localを起動し、接続先の環境変数とダミーの認証情報を渡す | `false` |
| `integration_test_dynamodb_local_image` | DynamoDB Localのイメージ（公開ECRの固定タグ） | `"public.ecr.aws/aws-dynamodb-local/aws-dynamodb-local:3.3.2"` |
| `enable_secret_scan` | PR差分に誤ってコミットされた認証情報を検知する（`secret-scan` job） | `false` |
| `enable_workflow_security_check` | workflow・composite actionの脆弱性をzizmorで検査する（`workflow-security-check` job。警告のみ。SHA固定の指摘は対象外） | `false` |
| `enable_workflow_syntax_check` | workflowとcomposite actionが、YAMLとして読めるかを確かめる（`workflow-syntax-check` job。読めなければ失敗にする。文法の誤りがあるworkflowは、ジョブが1つも起動せず失敗する。zizmorは、読めないファイルを飛ばす） | `true` |
| `enable_iac_check` | serverless.ymlのIaCをcheckovで検査する（`iac-check` job。`self_ref`も必要。IAMの過剰・S3の公開・HTTPS未強制に絞る。対象外と除外の方法は[`security-checks-default-on.md`](../../../ci-cd/cicd-security/security-checks-default-on.md)「IaCの静的検査の対象外と除外」） | `false` |
| `iac_check_files` | 上記の検査対象（カンマ区切り） | `serverless.yml` |
| `iac_check_mode` | `warn`は警告のみ、`fail`は指摘で失敗 | `warn` |
| `enable_dynamodb_protection_check` | DynamoDBテーブルのデータ保護設定を検査する（`dynamodb-protection-check` job。`self_ref`も必要） | `false` |
| `dynamodb_protection_files` | 上記の検査対象ファイル（カンマ区切り。SAMなら`infra/template.yaml`等） | `serverless.yml` |
| `dynamodb_protection_mode` | `warn`は警告のみ、`fail`は違反で失敗にする | `warn` |
| `enable_iam_actions_check` | バックエンドが使うDynamoDBのコマンドに対応するIAM Actionが、serverless.ymlにあるかを検査する（`iam-actions-check` job。`self_ref`も必要） | `false` |
| `iam_actions_serverless_file` | 上記が読むserverless.ymlのパス | `serverless.yml` |
| `iam_actions_source_dirs` | 上記が走査するソースのディレクトリ（カンマ区切り） | `backend/src` |
| `iam_actions_mode` | `warn`は警告のみ、`fail`は不足で失敗にする | `warn` |
| `enable_security_headers_check` | CloudFrontディストリビューションに、ResponseHeadersPolicyIdが関連付けられているかを検査する（`security-headers-check` job。`self_ref`も必要） | `false` |
| `security_headers_files` | 上記の検査対象ファイル（カンマ区切り） | `serverless.yml` |
| `security_headers_mode` | `warn`は警告のみ、`fail`は関連付けが無ければ失敗にする | `warn` |
| `enable_cdn_fonts_check` | HTML・CSS・JS/TSに、Google FontsのCDN読み込みが残っていないかを検査する（`cdn-fonts-check` job。`self_ref`も必要） | `false` |
| `cdn_fonts_paths` | 上記の検査対象のパス（ファイルまたはディレクトリ。カンマ区切り） | `.` |
| `cdn_fonts_mode` | `warn`は警告のみ、`fail`はCDNの読み込みがあれば失敗にする | `warn` |
