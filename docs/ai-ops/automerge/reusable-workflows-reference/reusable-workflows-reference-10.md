# reusable workflow 導入・入力リファレンス（10 / 23）

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_mermaid_render` | mermaidブロックをPNGへ事前レンダリングし`docs-diagrams`ブランチへ公開する（`render-mermaid-diagrams` job） | `false` |
| `mermaid_doc_paths` | レンダリング対象Markdownファイルパス | `""` |
| `enable_text_lint` | textlintによるMarkdown文章品質チェック（`text-lint` job） | `false` |
| `text_lint_paths` | lint対象Markdownのglobパターン | `""` |
| `enable_dead_link_check` | Markdown間の相対リンク切れを検証する（`dead-link-check` job）。対象が無ければ警告してスキップする（#2655） | `true` |
| `dead_link_check_paths` | 検証対象Markdownのglobパターン。未指定時の既定対象は`README.md`と`docs/**/*.md` | `"README.md\ndocs/**/*.md"` |
| `enable_doc_reachability_check` | 入口から到達できない孤立ドキュメントを検知する（`doc-reachability-check` job）。入口や対象が無ければ警告してスキップする（#2655） | `true` |
| `doc_reachability_entry_points` | 到達性チェックの入口ファイル | `"README.md"` |
| `doc_reachability_paths` | 到達可能であることを要求する対象のglobパターン。未指定時の既定対象は`docs/**/*.md` | `"docs/**/*.md"` |
| `enable_bundle_size_check` | `size-limit`でバンドルサイズを計測する（`bundle-size-check` job）。frontendや設定・依存が無ければ警告してスキップする（#2655） | `true` |
| `enable_lighthouse_ci` | Lighthouse CIで計測する（`lighthouse-ci` job）。frontendや`lighthouserc`・`@lhci/cli`が無ければ警告してスキップする（#2655） | `true` |
| `enable_lighthouse_ci_gating` | Lighthouseのassertion失敗で`merge`をブロックする | `false` |
| `enable_integration_test` | 結合テストを実行する（`integration-test` job。失敗すると`merge`をブロックする） | `false` |
| `integration_test_dir` | 結合テストのコマンドを実行するディレクトリ | `"backend"` |
| `integration_test_command` | 結合テストを実行するコマンド | `"npm run test:integration"` |
| `integration_test_dynamodb_local` | 結合テストの前にDynamoDB Localを起動し、接続先の環境変数とダミーの認証情報を渡す | `false` |
| `integration_test_dynamodb_local_image` | DynamoDB Localのイメージ（公開ECRの固定タグ） | `"public.ecr.aws/aws-dynamodb-local/aws-dynamodb-local:3.3.2"` |
