# このリポジトリに含まれるもの

`dev-standards`リポジトリ直下・`.github/`配下に含まれる各ファイル・ディレクトリの一覧。個別の使い方は各項目からリンクする詳細ドキュメントを参照する。

- `CLAUDE.md`: Claude Codeの汎用開発ルール（ブランチ戦略・静的チェック・コードレビュー観点・コミット規約・完了条件など）
- `docs/`: 開発共通ドキュメント。Web版と同じ分類・小分類の階層（`docs/<分類>/[<小分類>/]`）で置き、各ディレクトリの`README.md`が索引である。全体の索引は[`docs/README.md`](../../README.md)、AI駆動開発ガイドは`docs/ai/`、サンプルコードは`docs/examples/`、生成データは`docs/generated/`に置く
- `.clinerules/`: Cline向けルールファイル（実体はすべてCLAUDE.md・skillsを参照するポインタ）
- `.claude/skills/`: CLAUDE.mdから呼び出す共通Skill一式。新規Skillを追加した場合は本ファイル・参照側リポジトリのシンボリックリンク双方を更新すること。
  - 通常の開発ループで使用するSkillは以下である。`development-loop` / `git-workflow` / `verifier` / `commit`である。加えて`code-review` / `git-conventions` / `safe-bash-commands`もそうである
  - `planning-and-task-breakdown`: 大きいタスクを実装可能な単位へ分解するSkillである
  - `dev-standards-adoption`: dev-standardsの更新を読み、参照側で必要な対応を洗い出すSkillである
  - `pr-sweep`: open PRを横断的に巡回し、コンフリクト解消と放置PRを報告するSkillである
  - `sandbox-unreachable-investigation`: サンドボックスから届かない対象を、GitHub Actionsの一時workflowで調べるSkillである
  - `operation-modes`: 運転モード（自動開発モード・協業モード・自動フラグ付けモード）を定めるSkillである。人が対応できるかで、質問・イシューの選び方・止まり方を切り替える
  - `loop-triage` / `minimal-fix` / `loop-verifier` / `loop-budget`: 自律ループ（`/loop`等）実行時に使用するSkill
  - 外部から取り込んだSkillは以下である。`systematic-debugging` / `test-driven-development` / `verification-before-completion`である。加えて`receiving-code-review` / `dispatching-parallel-agents`もそうである。取り込み方針と一覧は[`external-skills.md`](../external-skills.md)を参照する
- `commitlint.config.cjs`: commitlint共通設定
- `release-config.cjs`: semantic-releaseの共通設定を組み立てる`buildReleaseConfig()`関数。参照側の`.releaserc.cjs`から`require`して使う。テストは`release-config.test.js`である。詳細は`enable_shared_release_config`入力を参照（[`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md)）
- `sync-manifest.json` / `scripts/bootstrap.js`: 参照側リポジトリのセットアップ（symlink作成・`.gitignore`コピー）を自動化するスクリプトである。対象一覧を定義するマニフェストと合わせて使う（[`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md)「参照側リポジトリでの導入」参照）
- `scripts/bootstrap-ci-report.js`: `scripts/bootstrap.js`の結果を、CIの警告・失敗の文面・Job Summaryに出す。`BOT_TOKEN`が使えないときの警告も出す（[`bot-token-setup.md`](../../ai-ops/automerge/bot-token-setup.md)参照）
- `.clineignore`: Cline向け共通ignore設定
- `.gitignore`: Node.jsプロジェクトに共通するignoreパターン（依存物・ビルド出力・IDE/OSファイル・環境変数ファイルなど）
- `.claude/settings.json`: Claude Codeの共通permissions設定（機密ファイルへのReadEdit禁止、危険コマンド禁止、基本的な許可コマンドなど）
- [`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)が本体である。`reusable-ci.yml` / `reusable-cd.yml` が提供する共通CI/CDパイプラインの仕様を記す。Architecture・各ワークフローの実行内容・リリース運用・同期PR運用のためのブランチ保護設定を扱う。プロダクト固有のデプロイ手順・環境変数は対象外であり、参照側リポジトリの [`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md) に記載する。
- `.github/workflows/reusable-ci.yml`: commitlint / frontend・backendのlint・test・buildを行う。frontendのE2Eテスト（Playwright、任意）も行う。base_branchへの自動マージ（squash＋作業ブランチ削除）も行う reusable workflow（`workflow_call`）。バージョン計算・タグ付けは行わない（`reusable-cd.yml`側で行う）
- `.github/workflows/reusable-cd.yml`: base_branchへのpush時、base_branch上で直接semantic-releaseを実行する。バージョン自動採番・CHANGELOG更新・タグ付けを行う。GitHub Releaseも作成する reusable workflow（`workflow_call`）。frontend/backendのビルド・デプロイ手順（GitHub Pages・Serverless Frameworkなど）はプロダクトごとに異なるため対象外である。参照側リポジトリの `.github/workflows/cd.yml` に残す。
