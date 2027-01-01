# reusable workflow 導入・入力リファレンス（7 / 22）

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_standards_check` | `scripts/bootstrap.js --check`によるsymlink欠落・リンク切れ・`.gitignore`内容乖離の検知と、自動修復コミット（`standards-check` job。`contents: write`が要るためopt-in）。`docs/retention.json`があれば、[キー接頭辞の検査](../../../backend/api-data/dynamodb-key-retention-check.md)も行う | `false` |
| `enable_standards_warnings` | 未有効のセキュリティ検査・定期スキャン・呼び出し側workflowの不足等を警告する、読み取り専用の`standards-warnings` job。submoduleも`self_ref`も無ければ、警告してスキップする | `true` |
| `standards_warnings_opt_out_reason` | `enable_standards_warnings: false`にする理由。理由がある場合だけ、警告を止める | `""` |
| `run_shared_checks` | コミットメッセージ検証・標準化チェックを実行するか。複数回呼ぶ構成の2回目以降を`false`にして、重複実行を省く（#1664） | `true` |
| `e2e_packages` | 複数アプリのE2Eを、1回の呼び出しで実行するmatrix（JSON配列。要素は`{dir, node_version, coverage_threshold, coverage_metrics}`）。空なら`frontend_dir`だけ実行し、ジョブ名も変わらない（#1665） | 空 |
| `e2e_max_parallel` | `e2e_packages`のmatrixで、同時に実行するE2Eジョブの上限（#1721）。`0`は制限なし。本番APIを叩くE2Eを多数のアプリで並列に実行し、AWS Lambdaの同時実行の上限（新しいアカウントは10）を超えて、5xxが出る場合に、小さい値（例: 3）を指定する | `0` |
| `e2e_repository_max_parallel` | リポジトリ全体で、同時に実行するE2Eジョブの上限（#2112）。`0`は制限なし。複数のPR・mainへのpushの実行が重なっても、合計をこの数までに抑え、超えた分は順番に待たせる。`uses:`のタグを、この入力を含む版へ上げてから書く。先に書くと、CIが起動しない（[動き方と値の決め方](../../../ci-cd/test-quality/e2e-concurrency-pattern.md)） | `0` |
| `enable_duplication_check` | `jscpd`によるコード重複検知（`duplication-check` job） | `false` |
| `duplication_threshold` | コード重複率のしきい値（%） | `0` |
| `enable_doc_duplication_check` | `jscpd`によるMarkdownドキュメント重複検知（`doc-duplication-check` job）。対象が無ければ警告してスキップする（#2655） | `true` |
| `doc_duplication_threshold` | Markdownドキュメント重複率のしきい値（%） | `0` |
| `doc_duplication_paths` | ドキュメント重複検知の対象パス（ディレクトリまたはファイル）。未指定時の既定対象は`docs`・`README.md`・`CLAUDE.md` | `"docs\nREADME.md\nCLAUDE.md"` |
| `enable_workflow_duplication_check` | `jscpd`による参照側workflow/action⇔dev-standards reusable workflow/actionの重複検知（`workflow-duplication-check` job）。対象が無ければ警告してスキップする（#2655） | `true` |
| `workflow_duplication_threshold` | workflow重複率のしきい値（%） | `0` |
| `enable_architecture_check` | `dependency-cruiser`によるアーキテクチャ違反検知（`architecture-check` job）。設定や対象コードが無ければ警告してスキップする（#2655） | `true` |
