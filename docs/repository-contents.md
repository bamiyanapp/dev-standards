# このリポジトリに含まれるもの

`dev-standards`リポジトリ直下・`.github/`配下に含まれる各ファイル・ディレクトリの一覧。個別の使い方は各項目からリンクする詳細ドキュメントを参照する。

- `CLAUDE.md`: Claude Codeの汎用開発ルール（ブランチ戦略・静的チェック・コードレビュー観点・コミット規約・完了条件など）
- `.clinerules/`: Cline向けルールファイル（実体はすべてCLAUDE.md・skillsを参照するポインタ）
- `.claude/skills/`: CLAUDE.mdから呼び出す共通Skill一式。新規Skillを追加した場合は本ファイル・参照側リポジトリのシンボリックリンク双方を更新すること。
  - 通常の開発ループで使用するSkillは以下である。`development-loop` / `git-workflow` / `verifier` / `commit`である。加えて`code-review` / `git-conventions` / `safe-bash-commands`もそうである
  - `loop-triage` / `minimal-fix` / `loop-verifier` / `loop-budget`: 自律ループ（`/loop`等）実行時に使用するSkill
- `commitlint.config.cjs`: commitlint共通設定
- `release-config.cjs`: semantic-releaseの共通設定を組み立てる`buildReleaseConfig()`関数。参照側の`.releaserc.cjs`から`require`して使う。詳細は`enable_shared_release_config`入力を参照（[`reusable-workflows-reference.md`](reusable-workflows-reference.md)）
- `sync-manifest.json` / `scripts/bootstrap.js`: 参照側リポジトリのセットアップ（symlink作成・`.gitignore`コピー）を自動化するスクリプトである。対象一覧を定義するマニフェストと合わせて使う（[`reusable-workflows-reference.md`](reusable-workflows-reference.md)「参照側リポジトリでの導入」参照）
- `.clineignore`: Cline向け共通ignore設定
- `.gitignore`: Node.jsプロジェクトに共通するignoreパターン（依存物・ビルド出力・IDE/OSファイル・環境変数ファイルなど）
- `.claude/settings.json`: Claude Codeの共通permissions設定（機密ファイルへのReadEdit禁止、危険コマンド禁止、基本的な許可コマンドなど）
- [`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)が本体である。`reusable-ci.yml` / `reusable-cd.yml` が提供する共通CI/CDパイプラインの仕様を記す。Architecture・各ワークフローの実行内容・リリース運用・同期PR運用のためのブランチ保護設定を扱う。プロダクト固有のデプロイ手順・環境変数は対象外であり、参照側リポジトリの [`cicd-pipeline-specification.md`](cicd-pipeline-specification.md) に記載する。
- `.github/workflows/reusable-ci.yml`: commitlint / frontend・backendのlint・test・buildを行う。frontendのE2Eテスト（Playwright、任意）も行う。base_branchへの自動マージ（squash＋作業ブランチ削除）も行う reusable workflow（`workflow_call`）。バージョン計算・タグ付けは行わない（`reusable-cd.yml`側で行う）
- `.github/workflows/reusable-cd.yml`: base_branchへのpush時、base_branch上で直接semantic-releaseを実行する。バージョン自動採番・CHANGELOG更新・タグ付けを行う。GitHub Releaseも作成する reusable workflow（`workflow_call`）。frontend/backendのビルド・デプロイ手順（GitHub Pages・Serverless Frameworkなど）はプロダクトごとに異なるため対象外である。参照側リポジトリの `.github/workflows/cd.yml` に残す。
- `.releaserc.cjs` / `.github/workflows/cd.yml`が対象である。dev-standards自身も`reusable-cd.yml`を（相対パス参照で）dogfoodingする。`vX.Y.Z`形式のタグを発行する。参照側リポジトリはこのタグを`uses: ...@vX.Y.Z`で指定する。`@main`のような未固定のブランチ参照は避けること。詳細は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)の「reusable workflow参照のバージョン固定」を参照。
- `.github/actions/deploy-github-pages/`: Node.jsプロジェクトのビルド〜GitHub Pagesデプロイを共通化した複合actionである。手順はsetup-node→npm ci→build→upload-pages-artifact→deploy-pagesである。参照側の`.github/workflows/cd.yml`から呼び出す。`uses: bamiyanapp/dev-standards/.github/actions/deploy-github-pages@v1.0.0`＋`with:`を指定する。`with:`の内容は`working-directory`・`node-version`・`build-command`・`artifact-path`・`workspaces`。`workspaces`は任意で、npm workspaces構成の場合にtrueにすると依存インストールをリポジトリルートで行う。`@main`のような未固定のブランチ参照は避け、タグで固定すること。呼び出し側ジョブ自体には`environment: { name: github-pages }`の指定が引き続き必要である。`permissions: { pages: write, id-token: write }`の指定も引き続き必要である。複合actionからはjob単位の設定ができないためである。
- `site/`: 参照側アプリ一覧のハブページ（issue #636）である。`apps.json`（アプリ名・URL・Gitリンク・ログイン要否・注記を持つ単一ソース）を持つ。フレームワーク不要のNode.jsスクリプト`scripts/generate.js`（`npm run generate:apps`、リポジトリルートから実行）がこれを読み込む。`dist/index.html`（ハブページ本体）・`dist/go/<id>/index.html`（アプリごとのリダイレクトページ）を生成する。`README.md`の`<!-- apps-table:start -->`〜`<!-- apps-table:end -->`間（表＋注記）も同様に生成する。`dist/`はビルド成果物のため`.gitignore`対象である。`.github/workflows/cd.yml`の`deploy-pages` jobが`deploy-github-pages`複合actionでpushのたびにGitHub Pagesへ公開する。公開URLは`https://bamiyanapp.github.io/dev-standards/`である。`apps.json`更新後に生成し忘れてREADME.mdと乖離した場合は、`scripts/check-apps-sync.test.js`（`npm test`に含まれる）がCIで検知して失敗する。
- `.github/workflows/reusable-codeql.yml`: CodeQLで静的解析する reusable workflow（`workflow_call`）である。結果のSARIFはGitHub Securityタブへアップロードする。`reusable-ci.yml`のジョブ群とは独立しており、`merge` jobのゲートには関与しない。`schedule`トリガーは参照側の`.github/workflows/codeql.yml`側で設定する。
- `.github/actions/render-mermaid-diagrams/`: Markdown中の```` ```mermaid ```` ブロックを対象とする複合actionである。`@mermaid-js/mermaid-cli`でPNG画像へ事前レンダリングする。`reusable-ci.yml`の`render-mermaid-diagrams` job（`enable_mermaid_render`入力）から利用する。
- `.github/actions/tracking-issue-sync/`: 「検知結果を固定タイトルの単一issueへ反映する」制御フローを共通化した複合action（issue #1172）である。タイトルで既存issueを検索し、検知有りなら作成/更新、検知無しならクローズする。3つの定期スキャン系reusable workflow（依存フルスキャン・deprecatedスキャン・ランタイムバージョンスキャン）が利用する。issue本文の組み立て（表の列・文言等）は呼び出し元の責務のまま残す。
- `.github/actions/notify-cd-failure/`: CDの失敗を通知する複合action（issue #1452）。固定タイトルの未解決issueがあればコメントし、無ければ起票する。LINEのトークンとユーザーIDが両方あれば、LINEにも送る。CDの最後に、`if: failure()`のjobで呼ぶ。`issues: write`が要る。
- `scripts/modernization-audit.js`: モダナイズ観点の達成状況を、リポジトリのファイルから判定して表にする（issue #1463）。観点リストは[`ai-driven-app-curriculum.md`](ai-driven-app-curriculum.md)にある。`node dev-standards/scripts/modernization-audit.js [ルート] [--format=markdown]`で実行する。判定は`達成`・`未達`・`対象外`・`要確認`である。`--run=<CIのrun_id> --repo=owner/name`を付けると、CIのステップの結果で、`要確認`を`達成`または`未達`へ変える（issue #1503）。
  - 対象は、「カバレッジ閾値を確認する」ステップが`skipped`でないかである。フロントエンドとバックエンドのテストを見る
  - 認証は、環境変数`GITHUB_TOKEN`で受ける。未指定なら、`--run`はエラーで終わる。トークンは出力しない
  - レート制限への配慮として、呼び出しはジョブ一覧の取得だけである。1ページ100件で、最大3ページにする
  - `--run`なしの動作と出力は変わらない
- `scripts/verify-lambda-package.js`: `serverless package`で作ったzipを展開し、全ハンドラを読み込めるかを検証する（issue #1452）。禁止ファイル（テスト等）の混入も検出する。`deploy-serverless`複合actionの`verify-package: true`で使う。`package.individually: true`の構成は対象外である。
- `.github/actions/resolve-serverless-backend-url/`: backendのAPI Gateway URLを解決する複合action（issue #1173）。Serverless Frameworkの`osls info`を使う。ブルーグリーン（stable/canary）パターンでは、スタックの削除・再作成のたびにURLが変わる。このため毎回都度解決する必要がある。`stage`・`working-directory`を入力に取り、`backend-url`を出力する。依存パッケージのインストールは呼び出し元の責務である。
- `.github/actions/verify-security-headers/`: 本番のヘッダーを実測する（[`docs/security-headers-pattern.md`](security-headers-pattern.md)、#1615）
- `templates/SECURITY.md`: 新規リポジトリへコピーするSECURITY.mdの雛形（[`docs/repository-security-settings.md`](repository-security-settings.md)、#1618）
- `templates/CODEOWNERS`: 新規リポジトリへコピーするCODEOWNERSの雛形。AI設定・CI・依存更新の経路を保護する（[`docs/repository-security-settings.md`](repository-security-settings.md)、#1752）
- `scripts/check-agent-config.js`: PRによるAI設定ファイルの変更を検知する（[`docs/repository-security-settings.md`](repository-security-settings.md)、#1753）。`reusable-ci.yml`の`enable_agent_config_check`で使う。変更の一覧を、警告として出す。追加された行にhooksや権限のバイパス等があれば、失敗にする。
- `.github/actions/generate-dev-standards-version-doc/`: 採用中バージョンをREADME等へ表示する複合action（issue #1197）。`.github/workflows/*.yml`内の`uses:`参照を走査する。対象Markdownファイル内のマーカー（`<!-- dev-standards-version:start -->`〜`<!-- dev-standards-version:end -->`）間へ書き込む。`markdown-path`（既定`README.md`）・`workflows-dir`（既定`.github/workflows`）を入力に取る。バージョンが複数混在する場合は不一致の旨を明示する。karuta issue #1898/#1899の実装を一般化したものである。
