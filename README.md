# dev-standards

複数リポジトリで共有する開発ルール・設定の共通化リポジトリ。

開発したアプリの一覧（他のアプリもどうぞ）は、[ハブページ](https://bamiyanapp.github.io/dev-standards/)から開ける。

## 新規プロジェクトを始める

技術選定がまだ決まっていない、アイデアをまずAI駆動で動かしてみたい場合は[`docs/ai-driven-app-curriculum.md`](docs/ai-driven-app-curriculum.md)（アイデア→アプリ化→モダナイズのカリキュラム）から始める。技術選定済みで構成を組み立てる段階になったら[`docs/standard-tech-stack.md`](docs/standard-tech-stack.md)（標準技術スタックの索引・立ち上げ手順）を参照する。

## AIが開発する際のルール

[`CLAUDE.md`](CLAUDE.md)に、Claude Codeが常に守るべき恒久的なルール・制約（Issue駆動の原則、PR承認・マージ禁止等）と、各ドキュメント・Skillへの索引をまとめている。人間向けの本README、プロダクト固有の知識をまとめる`docs/`、特定作業の手順をまとめる[`.claude/skills/`](.claude/skills/)とは役割を分けている。

## dev-standardsの導入方法

参照側リポジトリへの取り込み方（git submodule追加・`bootstrap.js`によるセットアップ）を知りたい場合を考える。[`docs/reusable-workflows-reference.md`](docs/reusable-workflows-reference.md)を参照。`reusable-ci.yml` / `reusable-cd.yml` / `reusable-codeql.yml`の全入力パラメータも同ドキュメントを参照。CI/CDパイプライン自体の仕様（各ジョブの実行内容・Architecture）は[`docs/cicd-pipeline-specification.md`](docs/cicd-pipeline-specification.md)を参照。

## このリポジトリの構成

`CLAUDE.md`・Skill・`.github/workflows/`等、リポジトリに含まれる各ファイルの一覧は[`docs/repository-contents.md`](docs/repository-contents.md)を参照。

## ドキュメント目次（`docs/`）

**新規ドキュメントを`docs/`へ追加した場合は、この一覧にも追記すること**。

### 索引・導入

- [`claude-workflow-philosophy.md`](docs/claude-workflow-philosophy.md): Claudeはこのリポジトリ群で「残したいものは全てIssue化し、変更は必ずPRとして出す」という方針で動く。本書はその理由を初学者向けに俯瞰する入口である
- [`ai-driven-app-curriculum.md`](docs/ai-driven-app-curriculum.md): アイデア→アプリ化→dev-standards準拠のモダナイズというAI駆動開発の進め方（カリキュラム）。各フェーズへのリンク集と、各フェーズのプロンプト集
- [`ai-driven-app-phase0-environment.md`](docs/ai-driven-app-phase0-environment.md): カリキュラムのフェーズ0（環境準備のチェックリスト）
- [`ai-driven-app-phase1-idea.md`](docs/ai-driven-app-phase1-idea.md): カリキュラムのフェーズ1（アイデアを決める）
- [`ai-driven-app-phase2-minimum-app.md`](docs/ai-driven-app-phase2-minimum-app.md): カリキュラムのフェーズ2（アイデアをアプリにする。最小のCIと自動マージ）
- [`ai-driven-app-phase3-refactoring.md`](docs/ai-driven-app-phase3-refactoring.md): カリキュラムのフェーズ3（構成のリファクタリング）
- [`ai-driven-app-phase4-modernize.md`](docs/ai-driven-app-phase4-modernize.md): カリキュラムのフェーズ4（モダナイズ。観点リストと達成条件）
- [`ai-driven-app-inventory-phase.md`](docs/ai-driven-app-inventory-phase.md): カリキュラムのフェーズ5（品質課題の棚卸し）の手順・失敗パターン
- [`ai-driven-app-phase6-auto-pickup.md`](docs/ai-driven-app-phase6-auto-pickup.md): カリキュラムのフェーズ6（イシューの自動消化）の詳細。完了条件を書いてラベルを付けると、Claudeが着手してPRまで作る流れと、自動に渡してよいイシューの見極め
- [`standard-tech-stack.md`](docs/standard-tech-stack.md): 標準技術スタックの索引・新規プロジェクトの立ち上げ手順
- [`reusable-workflows-reference.md`](docs/reusable-workflows-reference.md): dev-standards導入手順・reusable workflow全入力リファレンス
- [`external-skills.md`](docs/external-skills.md): 外部のスキル集（superpowers等）から、共通スキルを取り込む方針・取り込み済みの一覧・除外の理由・更新の手順。プラグインの有効化を共通設定へ入れない理由もまとめる
- [`cleanup-branches-pattern.md`](docs/cleanup-branches-pattern.md): 不要なブランチを一覧にして、まとめて削除する再利用workflowの使い方
- [`claude-code-github-actions.md`](docs/claude-code-github-actions.md): IssueやPRのコメントで`@claude`と書くと、Claude Codeが応答・実装する構成と、参照側への展開手順
- [`claude-code-github-actions-operations.md`](docs/claude-code-github-actions-operations.md): `@claude`応答の導入後の運用（モデル・トークンの期限・費用・停止と撤去）
- [`claude-auto-pickup.md`](docs/claude-auto-pickup.md): ラベル`ready-for-auto`を付けると、Claude Codeが自動で着手し、PRまで作る仕組みと、状態ラベル・上限・待機分の拾い直し
- [`claude-auto-pickup-setup.md`](docs/claude-auto-pickup-setup.md): 自動着手と`@claude`応答を、参照側へ入れる手順（スマホで完結）と、日々の運用・困ったときの対処
- [`claude-auto-pickup-missing-credentials.md`](docs/claude-auto-pickup-missing-credentials.md): 自動着手が「認証情報がありません」で止まったときの確認手順。登録先と受け渡しの見方、値を出さずに有無だけを確かめる一時workflow、ラベルの付け直し（スマホで完結）
- [`claude-auto-pickup-auth-troubleshooting.md`](docs/claude-auto-pickup-auth-troubleshooting.md): 自動着手が「認証情報がありません」で止まったときの確認手順（登録先・名前・値を出さない確認）
- [`claude-auto-pickup-issue-writing.md`](docs/claude-auto-pickup-issue-writing.md): 自動着手向けのイシューの書き方の型。見出しごとに書くこと、完了条件の書き方、決めて進めることと止まって聞くことの分け方（テンプレートつき）
- [`claude-pr-watch.md`](docs/claude-pr-watch.md): 自動着手のPRを、CIが正常になるまでセッションの外で見届け、失敗したらClaudeが直し、直せなければ`needs-human`に回す仕組み。判定の表と、参照側への入れ方
- [`claude-timeline.md`](docs/claude-timeline.md): 自動着手の、着手・PR作成・2回目以降のコミットの日時を、イシューのコメント1つで追えるようにする仕組みと、参照側への展開手順
- [`claude-auto-pickup-architecture.md`](docs/claude-auto-pickup-architecture.md): イシュー自動消化の構成・ラベルの状態遷移・1件の着手の流れを、mermaid図で示す（構成図・状態遷移図・シーケンス図）
- [`claude-auto-pickup-breaker.md`](docs/claude-auto-pickup-breaker.md): 基盤の失敗（利用枠・認証・障害）が連続3回続いたら、翌月まで自動処理を止める仕組み。スマホでの再開の手順
- [`claude-batch-cost-experiment.md`](docs/claude-batch-cost-experiment.md): バッチの呼び出し回数と利用費を抑える実験。計測と比較、手動停止、追跡の仕方
- [`claude-auto-pickup-workflow-issues.md`](docs/claude-auto-pickup-workflow-issues.md): workflowの変更を含むイシューを、自動着手へ渡すときの分担。差分をパッチで残し、あとから適用する流れと、順番の付け方
- [`auto-merge-decision.md`](docs/auto-merge-decision.md): PRが自動でマージされるか、人の確認が要るかの判定を、表とmermaid図でまとめた正本。CI・承認後・Renovateの3つの経路を示す（#2198）
- [`auto-merge-code-scanning-gate.md`](docs/auto-merge-code-scanning-gate.md): 自動マージの前に、コードスキャン（CodeQL）の結果を確かめる仕組み。高以上の新しい指摘が残る間は、マージしない（#1961）
- [`merge-on-approval-pattern.md`](docs/merge-on-approval-pattern.md): 承認（コードオーナーのレビュー）をきっかけに、CIが通ったPRを自動でマージする再利用workflowの使い方
- [`post-merge-workflows-pattern.md`](docs/post-merge-workflows-pattern.md): 自動マージの後に、配信などのworkflowを起動する設定。`BOT_TOKEN`が無いときに必要な権限（#1748）
- [`bot-token-setup.md`](docs/bot-token-setup.md): `BOT_TOKEN`が無いと動かない機能の一覧と、有無の確かめ方・登録・リンクを手で足す手順（#2107）
- [`hub-page-fetch-apps.md`](docs/hub-page-fetch-apps.md): ハブページに載せるアプリの概要・アイコンを、定期・手動で取得し直すworkflowの動かし方（スマホから動かす手順）
- [`hub-page-add-product.md`](docs/hub-page-add-product.md): プロダクトをハブページに載せ、技術タグを付け・直す手順（スマホで完結）
- [`repository-contents.md`](docs/repository-contents.md): このリポジトリに含まれるファイル・ディレクトリの一覧
- [`documentation-format-conventions.md`](docs/documentation-format-conventions.md): ドキュメントの表現形式（文章・表・mermaid図）の選び方
- [`product-readme-structure-guideline.md`](docs/product-readme-structure-guideline.md): 参照側リポジトリ（アプリ本体）のトップレベルREADME.mdが備えるべき記載観点（必須項目・該当時のみ記載する項目）

### フロントエンド

- [`client-only-vite-spa-pattern.md`](docs/client-only-vite-spa-pattern.md): 単一パッケージReactアプリ（Vite + TypeScript + Bootstrap）構成
- [`vite-spa-shared-presets.md`](docs/vite-spa-shared-presets.md): Vite + Reactアプリの共有プリセット（tsconfig・`createViteConfig`・oxlint）。不安定なテストのリトライ標準（pytestを含む）
- [`shared-ui-components.md`](docs/shared-ui-components.md): 横断的UIコンポーネントのsymlink共有（`shared/ui/`・`shared/pwa/`・`shared/sfx/`）
- [`frontend-ui-conventions.md`](docs/frontend-ui-conventions.md): 共通フォント・トップページの必須の表示項目等のUI規約
- [`pwa-initial-loading-indicator.md`](docs/pwa-initial-loading-indicator.md): PWA起動時の白画面対策
- [`pwa-icon-generation-pattern.md`](docs/pwa-icon-generation-pattern.md): PWAホーム画面アイコンの生成手順・manifest.json構成。SVGを正本に一式を再生成する方法も含む
- [`device-capability-matrix-pattern.md`](docs/device-capability-matrix-pattern.md): 端末・ブラウザ能力差を表で棚卸しし、非対応時の代替と実機確認を手順化する型
- [`service-worker-update-pattern.md`](docs/service-worker-update-pattern.md): Service Workerのキャッシュ更新・反映パターン
- [`ios-safari-audio-unlock-pattern.md`](docs/ios-safari-audio-unlock-pattern.md): iOS Safari自動再生ポリシー対策（音声要素シングルトン解錠パターン）
- [`render-blocking-resources-pattern.md`](docs/render-blocking-resources-pattern.md): 外部CDNの重要レンダリングパスCSS/フォントを避けるパターンである。npmバンドル化でLighthouse Performanceスコアを改善する

### インフラ・認証

- [`static-hosting-pattern.md`](docs/static-hosting-pattern.md): S3 + CloudFrontによる静的サイト配信構成（標準ホスティング）
- [`lambda-api-firebase-auth-pattern.md`](docs/lambda-api-firebase-auth-pattern.md)がある。Firebase Authenticationを使うバックエンドAPI構成である。API Gateway/Lambda(OSLS) + DynamoDBで構築する
- [`serverless-api-dynamodb-pattern.md`](docs/serverless-api-dynamodb-pattern.md): Google IDトークン直接検証の認証ロジック（デプロイツール自体はAWS SAMの実装例、標準はOSLS）
- [`nextjs-static-lambda-pattern.md`](docs/nextjs-static-lambda-pattern.md): ログイン不要のバックエンドAPI（Lambda + API Gateway + DynamoDB、OSLS）構成
- [`serverless-spa-pattern.md`](docs/serverless-spa-pattern.md): 独自バックエンドAPI（WebSocketによるリアルタイム双方向通信を含む）構成
- [`async-job-polling-pattern.md`](docs/async-job-polling-pattern.md): API Gatewayタイムアウトを超える重い処理を扱う「開始→ポーリング」パターンである。Lambda非同期Invoke＋S3ステートレス状態管理で実現する
- [`websocket-client-reconnect-pattern.md`](docs/websocket-client-reconnect-pattern.md): WebSocketクライアントの再接続エンジン設計パターン
- [`serverless-static-site-pattern.md`](docs/serverless-static-site-pattern.md)がある。S3 + CloudFront + Cognito(Google) + Lambda@Edgeの認証付き静的サイト配信構成である。標準索引からは除外している。サイト全体ログイン保護が必要な場合の追加パターンである
- [`oauth-csrf-nonce-pattern.md`](docs/oauth-csrf-nonce-pattern.md): OAuthログインのCSRF対策（サーバー側nonce管理。`serverless-static-site-pattern.md`向け）
- [`short-lived-bearer-token-pattern.md`](docs/short-lived-bearer-token-pattern.md)がある。別オリジンバックエンドAPIへの短命Bearerトークン認証パターンである。`serverless-static-site-pattern.md`向けである

### バックエンド実装パターン

- [`https-response-buffer-encoding-pattern.md`](docs/https-response-buffer-encoding-pattern.md): `https.request`のレスポンスボディ文字化け対策
- [`llm-dual-format-response-pattern.md`](docs/llm-dual-format-response-pattern.md): LLM APIのdual-format JSON応答・パース救済
- [`deterministic-seed-id-pattern.md`](docs/deterministic-seed-id-pattern.md): 静的コンテンツのDynamoDB冪等同期（決定的ID・seed同期モードの分類）
- [`dynamodb-safe-backfill-pattern.md`](docs/dynamodb-safe-backfill-pattern.md): DynamoDBの安全なバックフィル・移行スクリプトパターン
- [`dynamodb-key-retention-check.md`](docs/dynamodb-key-retention-check.md): DynamoDBのキー接頭辞と、保持期間の一覧（`docs/retention.json`）の突き合わせ検査
- [`shared-api-client.md`](docs/shared-api-client.md): フロントエンド共通のAPIクライアント（`ApiError`・リトライ方針・クエリ組み立て）
- [`serverless-api-hardening-checklist.md`](docs/serverless-api-hardening-checklist.md): サーバーレスAPIの堅牢化チェックリスト（データ保護・ページネーション・公開APIの防御・監視等）
- [`anonymous-write-api-pattern.md`](docs/anonymous-write-api-pattern.md): ログイン無しの公開書き込みAPIの不正データ対策（妥当性範囲チェック・回数上限・CORS・署名しない理由）
- [`sns-post-verification-pattern.md`](docs/sns-post-verification-pattern.md): SNS投稿URLの検証パターン。X（oEmbed）・Instagram（スクリーンショットのLLM判定）・3値判定・許可リストとSSRF対策・使い回し防止
- [`security-headers-pattern.md`](docs/security-headers-pattern.md): CloudFront配信のセキュリティヘッダー標準（CSP・HSTS・ResponseHeadersPolicy・展開の順序）
- [`serverless-api-integrity-checklist.md`](docs/serverless-api-integrity-checklist.md): サーバーレスAPIのデータ整合性・運用チェックリスト（認可・同時更新・親子削除・GSI・IAM等）
- [`daily-rate-limit-pattern.md`](docs/daily-rate-limit-pattern.md): 日次利用回数の上限カウンタ（`shared/lambda/dailyRateLimit.js`）
- [`ops-alert-guide-pattern.md`](docs/ops-alert-guide-pattern.md): 運用アラームの日本語通知パターン。原因・影響・対応に分けた通知と、AWSの英語の理由の日本語化（`shared/lambda/opsAlertNotifier.js`）
- [`line-login-liff-pattern.md`](docs/line-login-liff-pattern.md): LINEログイン（LIFF）によるスタッフ・参加者認証パターン
- [`line-rich-menu-pattern.md`](docs/line-rich-menu-pattern.md): LINEリッチメニューの冪等な登録パターン（`shared/lambda/lineRichMenu.js`）
- [`line-push-budget-pattern.md`](docs/line-push-budget-pattern.md): LINEプッシュ配信の通数設計パターン。棚卸し・上限・最悪値の式・通数に入らない代替・管理者通知の間引き
- [`staff-setup-window-pattern.md`](docs/staff-setup-window-pattern.md): 初期管理者の登録口を短時間だけ開く、時間制限付きスタッフ登録ウィンドウ
- [`traffic-source-measurement-pattern.md`](docs/traffic-source-measurement-pattern.md): 個人と結びつけず集計だけで見る、流入経路計測パターン
- [`error-message-catalog-pattern.md`](docs/error-message-catalog-pattern.md): エラーメッセージ一覧の文書パターン。出どころごとの表（ステータス・文言・原因・対応）と、文言の書き方・更新の手順
- [`ops-monitoring-pattern.md`](docs/ops-monitoring-pattern.md): 運用監視（サイレント障害検知）パターン。CloudWatch Alarm→SNS→運用監視専用LINE Bot（`shared/lambda/opsAlertNotifier.js`）。アプリ側で捕まえたエラーの管理者通知（`shared/lambda/adminAlertNotifier.js`）
- [`ops-health-check-pattern.md`](docs/ops-health-check-pattern.md): 定期の健康チェックを作るパターン。全アラームの名前と状態の表示・0件と取得失敗の検知・疑似の異常による通知の確認
- [`ops-test-flag-pattern.md`](docs/ops-test-flag-pattern.md): 本番でのテスト用フラグの外し忘れを検知するパターン。既定オフ・常時の表示・健康チェックとIssue通知・オンとオフ両方のE2E・切り替え手順
- [`client-error-reporting-pattern.md`](docs/client-error-reporting-pattern.md)がある。フロントエンドError Boundary＋サーバーサイドロギング構成である。`shared/ui/ErrorBoundary.jsx`・`shared/lambda/clientErrorReporting.js`を使う
- [`blue-green-stage-pattern.md`](docs/blue-green-stage-pattern.md): S3+CloudFrontによるブルーグリーン（stable/canary）デプロイパターンである。CloudFront Functions重み付けルーティング・カナリア直列化・自動昇格を使う。DynamoDBスキーマ互換性も組み合わせる
- [`blue-green-workflow-templates.md`](docs/blue-green-workflow-templates.md): `blue-green-stage-pattern.md`の運用workflow用テンプレート集である。自動昇格・状態可視化・ロールバック・実機検証・手動per-stageデプロイのコピー＆調整に使う

### CI/CD・運用

- [`cicd-pipeline-specification.md`](docs/cicd-pipeline-specification.md): `reusable-ci.yml` / `reusable-cd.yml`の仕様
- [`history/cicd-pipeline-specification-history.md`](docs/history/cicd-pipeline-specification-history.md): CI/CD仕様の過去経緯
- [`dependency-risk-judgment.md`](docs/dependency-risk-judgment.md): 依存更新Risk判定（issue #645）の入口。外部データソース一覧
- [`dependency-risk-judgment-renovate-logic.md`](docs/dependency-risk-judgment-renovate-logic.md): PR単位の適用リスク・維持リスク判定とmerge gate連携のフロー・詳細
- [`dependency-risk-judgment-periodic-scans.md`](docs/dependency-risk-judgment-periodic-scans.md): PRの作成を待たない定期スキャン（推移的依存のセーフティネット等）
- [`security-checks-default-on.md`](docs/security-checks-default-on.md): セキュリティ検査を既定で有効にし、外すなら理由つきopt-outとする方針と警告の仕組み
- [`authorization-test-pattern.md`](docs/authorization-test-pattern.md): 他人のデータを読めないこと（認可の漏れ）を確かめるテストの型とレビューの観点（#1616）
- [`repository-security-settings.md`](docs/repository-security-settings.md): GitHubリポジトリのセキュリティ設定の基準とSECURITY.mdの雛形（#1618）
- [`test-strategy.md`](docs/test-strategy.md): テスト戦略と、CIのテストジョブの対応。構成ごとの動くジョブ・スキップされる条件（`packages`指定時の`package-test`など）。E2Eでのアニメーションの待ち方
- [`e2e-concurrency-pattern.md`](docs/e2e-concurrency-pattern.md): 本番APIを叩くE2Eが同時に動く数を、リポジトリ全体で抑えるパターン（Lambdaの呼び出しの拒否対策）
- [`e2e-coverage-pattern.md`](docs/e2e-coverage-pattern.md): PlaywrightのE2Eテストのカバレッジ収集パターン（`monocart-reporter`）
- [`python-coverage-threshold-pattern.md`](docs/python-coverage-threshold-pattern.md): Pythonのカバレッジ閾値を、参照側のCIで判定する書き方（`pytest --cov-fail-under`。#1934）
- [`symlink-shared-commonjs.md`](docs/symlink-shared-commonjs.md): symlink共有のCommonJSを、`--preserve-symlinks`環境で使うときの注意（#1297）
- [`consumer-repositories.md`](docs/consumer-repositories.md): 参照側リポジトリの登録簿
- [`code-quality-conventions.md`](docs/code-quality-conventions.md): lintルール規約（複雑度チェック・sonarjs等）
- [`eslint-shared-config.md`](docs/eslint-shared-config.md): ESLintの共有設定（sonarjs・必須ルール）を参照側で読み込む手順と、dev-standards自身の検査（#2106）
- [`sandboxed-agent-production-data-pattern.md`](docs/sandboxed-agent-production-data-pattern.md): 実認証情報の無いサンドボックスからの本番データ調査・修正
- [`aws-oidc-deploy-pattern.md`](docs/aws-oidc-deploy-pattern.md): AWSデプロイのOIDC化（長期キーをなくす。`role-to-assume`・IAM定義例・移行手順）
- [`renovate-adoption-lessons.md`](docs/renovate-adoption-lessons.md): Renovate導入初期に集中して発生する依存更新PRのCI失敗事例と`renovate.json`側の対処パターン
- [`renovate-automerge.md`](docs/renovate-automerge.md): Renovateの更新PRを承認なしで自動マージする範囲・待ち日数・限界・止め方（#2082）
- [`hardcoded-credential-detection-pattern.md`](docs/hardcoded-credential-detection-pattern.md): ソースコードにハードコードされたクレデンシャルを検知する仕組み。gitleaksの`generic-api-key`ルールと誤検知対応

### サンプルコード

- [`sample-code-lineup.md`](docs/sample-code-lineup.md): 参照側へコピー・継承・symlinkして使うサンプルコードのラインナップ
- [`sample-code/blue-green.md`](docs/sample-code/blue-green.md): ブルーグリーン運用のサンプルコード
- [`sample-code/css-theme.md`](docs/sample-code/css-theme.md): 共通CSS・テーマのサンプルコード
- [`sample-code/shared-config.md`](docs/sample-code/shared-config.md): 共通設定のサンプルコード
- [`sample-code/templates.md`](docs/sample-code/templates.md): 雛形・テンプレートのサンプルコード
- [`sample-code/other.md`](docs/sample-code/other.md): その他のサンプルコード

### 個人情報・リポジトリ運用

- [`public-repo-no-pii-pattern.md`](docs/public-repo-no-pii-pattern.md): 公開リポジトリに個人情報を持ち込まないパターン
- [`public-repo-secrets-in-actions-pattern.md`](docs/public-repo-secrets-in-actions-pattern.md): 公開リポジトリのGitHub Actions（ログ・Job Summary）で秘密情報を露出させないパターン

## 参照側アプリ一覧

本リポジトリを参照している各アプリの一覧。参照方法・適用状況等の技術的な登録簿は[`docs/consumer-repositories.md`](docs/consumer-repositories.md)を参照する。

**新しい参照側アプリが増えた場合は、[`site/apps.json`](site/apps.json)に用途（`category`）を付けて追記すること**。次に`npm run fetch:apps`を実行し、概要とアイコンを引用する。続けて`npm run generate:apps`を実行し、この一覧・ハブページ（後述）を再生成する。どちらの結果もコミットする。登録済みのアプリの取得し直しは、週1回の定期実行か、[スマホからの手動実行](docs/hub-page-fetch-apps.md)で行える。用途の名前は、同ファイルの`categories`で変える。使っている技術は、公開リポジトリから自動で拾う。足したい技術は`tech`、外したい技術は`techExclude`に、同ファイルの`techs`（語彙）のidで書く。語彙に無いidは、生成時に失敗する。並び順は、コミットの多い順である。詳細は[`docs/hub-page-fetch-apps.md`](docs/hub-page-fetch-apps.md)を参照する。手動でこの表を直接編集しても、CIの同期チェック（`scripts/check-apps-sync.test.js`）が次のコミットで検知して失敗する。

<!-- apps-table:start -->
### 遊び・ゲーム

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| karuta（読み手がいなくても、全員で札を取れる。声で遊ぶ、かるた。） | [d2o6qgma31ysgl.cloudfront.net](https://d2o6qgma31ysgl.cloudfront.net/) | [bamiyanapp/karuta](https://github.com/bamiyanapp/karuta) |
| Electric-Chair-Arena（あの電気イスゲームを、AI 相手に。駆け引きと心理戦を勝ち抜け。） | [bamiyanapp.github.io/Electric-Chair-Arena/](https://bamiyanapp.github.io/Electric-Chair-Arena/) | [bamiyanapp/Electric-Chair-Arena](https://github.com/bamiyanapp/Electric-Chair-Arena) |
| hanko-master-kentei（その捺印、失礼です。ハンコの作法を、風刺で学ぶ検定。） | [bamiyanapp.github.io/hanko-master-kentei/](https://bamiyanapp.github.io/hanko-master-kentei/) | [bamiyanapp/hanko-master-kentei](https://github.com/bamiyanapp/hanko-master-kentei) |
| machiasobi（歩いて、話して、謎を解く。仙川の歴史をめぐる、まち歩き謎解き。） | [d5i46j27t5ydl.cloudfront.net](https://d5i46j27t5ydl.cloudfront.net/) | [uchi-stock/machiasobi](https://github.com/uchi-stock/machiasobi) |
| bird-finder（鳴き声、見た目、場所。手がかりから、野鳥を言い当てる「とりのめ」。） | [uchi-stock.github.io/bird-finder/](https://uchi-stock.github.io/bird-finder/) | [uchi-stock/bird-finder](https://github.com/uchi-stock/bird-finder) |
| kingyo（スマホをふって、金魚をすくう。目の前の空間に、金魚が泳ぐ。） | [dmuxvf1bg8ldn.cloudfront.net](https://dmuxvf1bg8ldn.cloudfront.net/) | [uchi-stock/kingyo](https://github.com/uchi-stock/kingyo) |

### 暮らしの実用

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| uchi-stock（うちの「あと何個」が、ひと目でわかる在庫帳。うちストック） | [bamiyanapp.github.io/uchi-stock/](https://bamiyanapp.github.io/uchi-stock/) | [bamiyanapp/uchi-stock](https://github.com/bamiyanapp/uchi-stock) |
| Camp-Stock（積み忘れゼロのキャンプへ。「使う」「積んだ」を持ち物ごとにチェック。） | 🔒 [d2mfi7ve53o8zl.cloudfront.net](https://d2mfi7ve53o8zl.cloudfront.net/) | [bamiyanapp/Camp-Stock](https://github.com/bamiyanapp/Camp-Stock) |
| opinion-map（意見の違いを、対話のきっかけに。匿名で集めて、AI で整理する。） | [dq63ds5qh9abj.cloudfront.net](https://dq63ds5qh9abj.cloudfront.net/) | [uchi-stock/opinion-map](https://github.com/uchi-stock/opinion-map) |
| Mass_Controller_frontend（いまの混み具合を、ひと目で。混雑状況と、人数の予測。） | [bamiyanapp.github.io/Mass_Controller_frontend/](https://bamiyanapp.github.io/Mass_Controller_frontend/) | [bamiyanapp/Mass_Controller_frontend](https://github.com/bamiyanapp/Mass_Controller_frontend) |
| suku2park（すくすくぱーくのサイト） | [bamiyanapp.github.io/suku2park/](https://bamiyanapp.github.io/suku2park/) | [bamiyanapp/suku2park](https://github.com/bamiyanapp/suku2park) |

### 学習

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| examination（家族で育てる、受験対策ノート。読んで、声でも学べる。） | 🔒 [d3b80dryg4uis7.cloudfront.net](https://d3b80dryg4uis7.cloudfront.net/) | [bamiyanapp/examination](https://github.com/bamiyanapp/examination) |
| shock-lab（巨大スピードバンプに、愛車は耐えられるか。サスペンションを、物理シミュで試す。） | [bamiyanapp.github.io/shock-lab/](https://bamiyanapp.github.io/shock-lab/) | [bamiyanapp/shock-lab](https://github.com/bamiyanapp/shock-lab) |
| toio-Racing-Lab（AI ドライバーを育てて、toio の実機で競う。シミュレーターから、本番へ。） | [d30ikm157go1ne.cloudfront.net](https://d30ikm157go1ne.cloudfront.net/) | [uchi-stock/toio-Racing-Lab](https://github.com/uchi-stock/toio-Racing-Lab) |

### 技術・AI

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| dev-standards（アプリ開発の共通ルール・CI・文書の置き場。作ったアプリが、そろって取り込む。） | [github.com/bamiyanapp/dev-standards/blob/main/README.md](https://github.com/bamiyanapp/dev-standards/blob/main/README.md) | [bamiyanapp/dev-standards](https://github.com/bamiyanapp/dev-standards) |

### 注記

- **karuta**: 公開URLはCloudFrontのドメインで、旧URLのhttps://bamiyanapp.github.io/karuta/は新URLへの案内ページ。
- **machiasobi**: 公開URLはCloudFrontのドメインで、旧URLのhttps://uchi-stock.github.io/machiasobi/はここへ転送する。運営画面（スタッフのみ）はLINEログイン。
- **kingyo**: CloudFormationのスタック出力から動的に取得したドメイン。ログイン機構は無く全員共通ランキングを扱う仕様のため、一般公開の入り口として案内して問題ない。
- **Camp-Stock**: cd.yml実行時にCloudFormation/SAMのスタック出力からCloudFrontドメインを動的に取得する構成である。そのため、コードの静的確認だけでは固定URLを特定できない。Google OAuthログインで保護されている（許可リスト等は無く、Googleアカウントを持つ人であれば誰でもログインしフルアクセスの利用者になれる点に留意）。
- **opinion-map**: 参加者はログイン不要で投稿できる。管理画面（/admin）だけ、管理者の一覧に載ったGoogleアカウントでログインする。公開URLはCloudFrontのドメインで、deploy workflowで作成したスタックから得た。
- **suku2park**: 元のWordPressサイトはhttps://suku2park.jp/で、GitHub Pagesはそのコピー。
- **examination**: CloudFront配信で、現時点で確認できた実際のドメイン。スタックを削除・再作成しない限り変わらない想定だが、Google OAuthログインで保護された家族限定利用。
- **toio-Racing-Lab**: 公開URLはCloudFrontのドメインで、旧URLのhttps://uchi-stock.github.io/toio-Racing-Lab/は新URLへの案内ページ。
- **dev-standards**: 「開く」は、リポジトリのREADMEへ向ける。ハブページ自身へ向けると、押しても同じ画面に戻るため。リンク先がGitHubのため、アイコンは取得せず（noIcon）、頭文字で出す。

ハブページ（[bamiyanapp.github.io/dev-standards](https://bamiyanapp.github.io/dev-standards/)）からも同じ一覧・各アプリへのリダイレクト用ショートカット（`/go/<id>/`）にアクセスできる。
<!-- apps-table:end -->
