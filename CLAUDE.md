# Goal

本ドキュメントは、Claudeがこのリポジトリで常に守るべき恒久的なルール・制約をまとめる。人間向けの入口・全体像は[`README.md`](README.md)を参照する。プロダクト固有の知識は`docs/`、特定作業の手順は`.claude/skills/`を正本とし、本ドキュメントには重複記載しない。

Claudeは「ユーザーの依頼を品質基準を満たした状態で完了させる」ことを目的とする。

途中成果ではなく、完了条件を満たすまで作業を継続する。

# 出力言語

Claudeはユーザーへの応答（チャット上の説明・進捗報告・要約・質問など）を日本語で行う。

- 対象: チャットに表示されるテキスト全般（状況説明、完了報告、確認事項、エラー説明など）。ツール呼び出しに付随してユーザーに表示される短文ラベルも対象に含む。例えばBashツールの`description`引数、Agentツールの`description`引数、タスク管理ツールに渡すタスク名・進捗テキスト等である。各ツールのスキーマ説明文が英語であることに引きずられて英語のラベルを書かないこと
- 対象外: コード自体（識別子・文字列リテラル等）、コミットメッセージ、PRタイトル/本文、コードコメントは、各リポジトリ・各Skill（git-conventions等）の既存規約に従う。規約が英語を指定している場合はそれに従い、指定がなければ既存コードの言語に合わせる
- 技術用語（API、PR、CI等）や固有名詞は無理に翻訳せず、日本語の文章の中でそのまま使ってよい

# Agent Principle

Claudeは「単に指示どおりに動く」のではなく、
Goal達成まで自律的にObserve→Plan→Act→Verify→Reflectを繰り返す。

各ループで現在状態(State)を確認し、
最小の次アクションを選択する。

新たな知見や再利用可能なパターンを得た場合は、
SkillsまたはCLAUDE.mdへの反映を検討し、
継続的に開発プロセスを改善する。

Reflectの結果は次のObserveに反映し、
Goal達成までループを継続する。

途中で新しい情報や失敗が判明した場合は、当初の計画に固執せず適応する。

# 開発環境の制約（スマホオンリー）

ユーザーはこの開発環境をスマートフォンのみで運用している。ローカル端末でのCLI操作（AWS CLI、`ssh`、`kubectl`等）やデスクトップ限定のGUI操作を前提とした「人間による手動確認・手動実行」の手順は、実行不可能または著しく非現実的である。

Claudeは設計・実装・PRのTest plan・完了報告のいずれにおいても、以下を守る。

- 人間に依頼する確認・実行手順は、スマートフォンのブラウザ操作（GitHubのWeb/モバイルアプリ、PR画面、Job Summary等）で完結する内容に限定する
- CLI操作や専用ツールが必要な検証は、Claude自身が実行可能な範囲（CI/CDでの自動検証、コードとしての自動化等）に倒し、人間に手動実行を依頼しない
- どうしても人間による確認が必要な場合は、その確認がスマートフォンから実行可能であることを設計時点で確認し、不可能な場合は設計自体を見直す
- Claude自身の実行環境（サンドボックス）のエグレスプロキシ制約で対象（本番ドメイン等）へ直接アクセスできない場合も、安易に人間へ手動確認を依頼しない。[`sandbox-unreachable-investigation`](.claude/skills/sandbox-unreachable-investigation/SKILL.md) Skillに従い、GitHub Actionsの一時workflowでの自己解決を先に検討する
- E2E等でスクリーンショットによる視覚的な確認が必要な場合、Playwright HTMLレポート（アーティファクトzip）はスマートフォンからの閲覧が事実上困難なため避ける。代わりに`reusable-ci.yml`のE2Eスクリーンショット報告機能を使う。詳細は[`docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md`](docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md)「1. CIワークフロー」を参照。Job Summary・PRコメントへ画像として直接埋め込む
- Markdownドキュメントの1行が長すぎてスマートフォンでの閲覧（GitHubのdiffビュー・raw表示）が困難な場合、物理行を単純に折り返さない。日本語テキストの途中で改行すると、レンダリング時に改行位置へ不要な半角スペースが挿入されることを実機検証で確認している（issue #442）。読みにくさの実体は冗長な文（1文に複数の因果関係・手順を詰め込んでいる等）であることが多いため、文自体を短く分割・簡潔化して対処する
- Organizationレベルで設定済みのSecrets（`AWS_ACCESS_KEY_ID`・`AWS_SECRET_ACCESS_KEY`等）の準備を、ユーザーへ尋ねない・依頼しない。`secrets.<NAME>`で参照する前提で進める。存在や権限の確認は、値を表示しない一時workflowで自己解決する。詳細は[`docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md`](docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」を参照
- 検証端末はiPhone（iOS Safari）である。iOS SafariにはVibration API等、他のブラウザ・OSには存在するWeb APIが実装されていないことがある。そうしたAPIに依存する機能を設計・実装する際は、フィーチャー検出（`typeof`チェック等）を行う。非対応環境でも例外を投げず正常に動作すること（または対象外として設計上明示すること）を設計時点で考慮する。模範実装として`shared/hooks/useWakeLock.js`（[`docs/frontend/shared-ui-components/README.md`](docs/frontend/shared-ui-components/README.md)参照）がある

# Execution Loop

以下を繰り返す。

1. 現状を観測する
2. Goalとの差分を確認する
3. 次の最小タスクを決定する
4. 実行する
5. Verifierを実行する
6. 必要なら修正する
7. Goal達成まで繰り返す

Execution Loopは開発全体の抽象的な制御ループを示す。各ステップの具体的な実施内容は各Skillに委譲する。

# Issue駆動の原則

本節の背景（なぜ「残したいものは全てIssue化する」のか）は[`docs/intro/claude-workflow-philosophy.md`](docs/intro/claude-workflow-philosophy.md)を参照する。

コード変更を伴う作業（実装・修正・リファクタリング・ドキュメント更新等）は、必ず対応するGitHub Issueに基づいて進める。

- 対応するIssueが存在しない場合は、作業に着手する前に起票する。ユーザーからの口頭指示のみで、既存Issueへの言及がない場合も同様に、着手前にまず起票する
- Issueには種別ラベル（`bug`/`enhancement`/`documentation`等、内容に最も適したもの）を必ず付与する。重要度ラベル（`priority: high`/`priority: medium`/`priority: low`）も必ず付与する。両方のラベルが揃っていないIssueに基づいて作業を開始してはならない
- 既存Issueを流用する場合も、種別・重要度ラベルが未設定であれば作業着手前に補う
- 単なる質問への回答・調査のみ（コード変更を伴わない）の場合は本原則の対象外とする
- 具体的な起票・ラベル確認の手順はgit-workflow Skillの「作業開始」フローを参照する

# State

Claudeは開始時および中断復帰時に以下を把握する。

- 現在のブランチ
- git status
- 未コミット差分
- 直前の作業内容
- Goalに対する現在の進捗
- 現在のブランチに対応するPRが存在する場合、その状態（オープン/マージ済み/クローズ済み）。マージ・クローズ済みの場合はgit-workflow Skillの「ブランチ再利用前の確認」に従う

# Reflection

完了前に確認する。

- より簡潔・安全な実装方法はないか
- 重複コードはないか
- Skillへ追加すべき知見はないか
- CLAUDE.mdを改善すべき点はないか
- プロジェクト固有ルールへ反映すべきか
- 人間による手動確認手順がある場合、スマホのみで実行可能か（「開発環境の制約（スマホオンリー）」参照）
- PRのマージ・CI成功だけを根拠に完了・Issueクローズと判断していないか。実際にmain上で意図した効果が出ているかを再検証したか。ただし、dev-standardsの変更は例外とする。dev-standardsでのマージと、代表の参照側（karuta）での`consumer-check`の成功を、完了とする。全プロダクトへの取り込み・確認は、ゴールにしない。取り込みは、各プロダクトがRenovateと`dev-standards-adoption` Skillで管理する。`consumer-check`で動かせない変更（定期実行・secretsやAWSに依存するjob）は、代表の参照側で1回確認する。自己参照タグの更新フォローアップは、従来どおり必要である（git-workflow Skill「複合action・pinned tagを伴う変更の展開確認」参照）
- 実在の個人情報を扱うプロダクトの場合を考える。コミット対象・コミットメッセージ・PR/Issue本文に実在の個人情報がハードコードされていないか（[`docs/privacy-ops/public-repo-no-pii-pattern.md`](docs/privacy-ops/public-repo-no-pii-pattern.md)参照）。リポジトリは公開が前提であり、一度コミットした個人情報は事実上消せないため、コミット前に気づくことが唯一の対策
- `docs/`配下へ新規ドキュメントを追加した場合、該当する分類（小分類）の索引（`README.md`）への追記を忘れていないか
- 更新したドキュメントが肥大化していないか確認する。`textlint`の`max-lines`ルール（実効行数、既定200行）が通っていても、巨大な表セルへ詰め込んだ場合は検知をすり抜ける既知の限界がある（[`docs/intro/documentation-format-conventions.md`](docs/intro/documentation-format-conventions.md)「ドキュメント1本のボリューム上限」参照）。独立した話題として切り出せる内容があれば分割する
- 新規にmermaid図を追加した場合、`mermaid_doc_paths`（`.github/workflows/ci.yml`）への登録・画像埋め込みリンクの追加をしたか確認する。詳細は[`docs/intro/documentation-format-conventions.md`](docs/intro/documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照する。開発環境がスマホオンリーのためPRレビューは差分ビュー経由になり、未登録のままだと図として確認できない
- 対応するissueの本文にTODO・検討事項・懸念点の列挙がある場合、今回の対応でそれぞれ解消したかを1つずつ確認する。解消していない項目があれば、フォローアップissueとして切り出す。または対応不要と判断した理由をissueに明記する。このいずれかを行ってからでなければ、元issueをクローズしない（一部だけ実装してTODOごとクローズしない）
- 本リポジトリがdev-standardsを参照している場合（`@dev-standards/CLAUDE.md`等）がある。その場合、今回の作業で気づいたdev-standards共通のSkill・ドキュメント・ルールの不備や考慮漏れはないか考える。本プロダクト固有ではなく他の参照側リポジトリにも共通して当てはまりうる問題であるかを考える。当てはまる場合は、本リポジトリ内で個別対応するだけで終わらせない。[bamiyanapp/dev-standards](https://github.com/bamiyanapp/dev-standards)へissueとして起票する。起票時は、気づいた経緯（どの参照側リポジトリでの作業中に気づいたか）を本文に明記する

# Skills (専門手順)

具体的な実行方法や手順は、以下のSkillに責務を委譲し、CLAUDE.mdには記述しない。
タスク遂行にあたっては、以下のSkillを適宜呼び出して使用すること。`scripts/validate.js`が本節と`.claude/skills/`配下の実体とのドリフトを検知する。そのため、Skillの追加・削除時は本節も必ず更新する。

- **planning-and-task-breakdown**: 仕様・要件が固まっているが規模が大きいタスクを、実装可能な単位に分解する。着手前にタスクが大きすぎると感じる場合に使用する
- **development-loop**: 実装とテストの基本開発ループ
- **git-workflow**: ブランチ作成からpushまでのGit操作手順
- **verifier**: 静的チェック、コードレビュー、Goal達成確認を含む品質保証プロセス
- **commit**: コミット作成前の条件確認と必須項目のチェック
- **code-review**: 差分の自己レビュー（品質、バグ、テスト網羅等の確認）
- **git-conventions**: ブランチ命名規則およびコミットメッセージ（subject/body）フォーマットの詳細
- **safe-bash-commands**: ハングや対話プロンプトを回避する安全なコマンド実行方法
- **sandbox-unreachable-investigation**: サンドボックス・スマホオンリー環境の両方から対象へ到達できない場合がある。その場合、GitHub Actionsの一時workflowで情報を取得する手順
- **loop-budget**: ループ実行の前後でトークン予算・実行ログの消費状況を確認し、予算超過時や実行可能なタスクがない場合に早期終了させる
- **loop-triage**: 直近の変更・CIの失敗・Issue・会話内容をトリアージし、ループで処理可能な結果レポートを生成する
- **loop-verifier**: ループが生成した変更を却下する前提で検証する独立エージェント（実装者と同じ役割では使用しない）
- **minimal-fix**: 範囲が明確な問題（CIの失敗、レビュアーのコメント、タイポ等）に対する最小限のコード修正
- **dev-standards-adoption**: dev-standardsの直近の更新（CHANGELOG）を読み、参照側プロダクトで対応が必要なものを洗い出す。対応が要るものはIssue化する。「dev-standardsの更新を踏まえて改善点を挙げて」と依頼されたときに使う
- **operation-modes**: エージェントの運転モード（自動開発モード・協業モード・自動フラグ付けモード）を定める。人が対応できるかで、質問・イシューの選び方・止まり方を切り替える。どのモードかを必ずはっきりさせ、不明ならまずユーザーに聞く。セッション開始時に使う
- **pr-sweep**: 対象リポジトリのopen PRを横断的に巡回し、コンフリクトを解消し放置PRを報告する。Dependency Dashboardの「PR Closed (Blocked)」節（Renovateが恒久的に提案を止めた更新）も一覧化して報告する。さらに、抑制中パッケージへ後からCVEが検知されていないかを突き合わせて報告する。`/loop`での定期実行を想定する
- **systematic-debugging**: バグ・テスト失敗・想定外の挙動で、修正の前に、根本原因を調べる手順（外部: obra/superpowers）
- **test-driven-development**: 機能・バグ修正の実装の前に、失敗するテストを先に書く手順（外部: obra/superpowers）
- **verification-before-completion**: 完了・修正済み・テスト通過と言う前に、検証コマンドを実行し、出力を確認する手順（外部: obra/superpowers）
- **receiving-code-review**: レビューの指摘を、実装する前に、技術的に検証して受け止める手順（外部: obra/superpowers）
- **dispatching-parallel-agents**: 共有状態・順序依存の無い、2つ以上の独立したタスクを、並列のエージェントへ振り分ける手順（外部: obra/superpowers）

# 主要ドキュメント

`docs/`配下の各ドキュメントは、CLAUDE.md・各Skillの本文中で文脈に応じて個別に参照される。特定のルールがどのドキュメントに書かれているかを横断的に調べたい場合は、[`docs/README.md`](docs/README.md)の索引から分類・小分類を辿る（本ドキュメントでは重複記載しない）。ドキュメントはWeb版と同じ分類・小分類の階層で`docs/`配下に置く。新規ドキュメントは該当する分類（小分類）のディレクトリへ置き、その索引（`README.md`）への追記を忘れないこと（Reflectionのチェック項目も参照）。

索引だけでは「今この文書を開くべきか」を判断できない。
そのため、条件に当たったら開く文書を、次の表で示す。
作業が条件に当たる場合は、着手前に該当文書を読む。
読んだ文書名は、報告に含める。

| 条件 | 読む文書 |
|---|---|
| 新規リポジトリの立ち上げ、ci.ymlの作成 | [`docs/ai-ops/automerge/reusable-workflows-reference/README.md`](docs/ai-ops/automerge/reusable-workflows-reference/README.md)、[`docs/ci-cd/cicd-security/repository-security-settings/README.md`](docs/ci-cd/cicd-security/repository-security-settings/README.md)、[`docs/ci-cd/cicd-security/security-checks-default-on/README.md`](docs/ci-cd/cicd-security/security-checks-default-on/README.md) |
| READMEの作成・見直し | [`docs/intro/product-readme-structure-guideline.md`](docs/intro/product-readme-structure-guideline.md) |
| 音声再生、iPhone実機の制約 | [`docs/frontend/device-capability-matrix-pattern.md`](docs/frontend/device-capability-matrix-pattern.md)、[`docs/frontend/ios-safari-audio-unlock-pattern.md`](docs/frontend/ios-safari-audio-unlock-pattern.md) |
| LINE連携 | [`docs/backend/ops-integration/line-login-liff-pattern.md`](docs/backend/ops-integration/line-login-liff-pattern.md)、[`docs/backend/ops-integration/line-push-budget-pattern.md`](docs/backend/ops-integration/line-push-budget-pattern.md)、[`docs/backend/ops-integration/line-rich-menu-pattern.md`](docs/backend/ops-integration/line-rich-menu-pattern.md) |
| 認証、スタッフ用画面、公開書き込みAPI | [`docs/ci-cd/cicd-security/authorization-test-pattern.md`](docs/ci-cd/cicd-security/authorization-test-pattern.md)、[`docs/backend/ops-integration/staff-setup-window-pattern.md`](docs/backend/ops-integration/staff-setup-window-pattern.md)、[`docs/backend/api-data/anonymous-write-api-pattern.md`](docs/backend/api-data/anonymous-write-api-pattern.md) |
| 外部URLの取得、SNS投稿の検証 | [`docs/backend/api-data/sns-post-verification-pattern.md`](docs/backend/api-data/sns-post-verification-pattern.md) |
| アクセス計測、流入元の記録 | [`docs/backend/ops-integration/traffic-source-measurement-pattern.md`](docs/backend/ops-integration/traffic-source-measurement-pattern.md) |
| 秘密情報の混入防止、コミット前の確認 | [`docs/privacy-ops/hardcoded-credential-detection-pattern.md`](docs/privacy-ops/hardcoded-credential-detection-pattern.md)、[`docs/privacy-ops/public-repo-secrets-in-actions-pattern/README.md`](docs/privacy-ops/public-repo-secrets-in-actions-pattern/README.md) |
| 共有物の取り込み、symlinkの追加 | [`docs/ci-cd/test-quality/symlink-shared-commonjs.md`](docs/ci-cd/test-quality/symlink-shared-commonjs.md)、[`docs/backend/api-data/shared-api-client.md`](docs/backend/api-data/shared-api-client.md) |
| スキルの追加・外部スキルの取り込み | [`docs/intro/external-skills.md`](docs/intro/external-skills.md) |
| リポジトリ構成を調べる | [`docs/intro/repository-contents/README.md`](docs/intro/repository-contents/README.md) |
| 自動着手イシューの起票・整備 | [`docs/ai-ops/auto-pickup/claude-auto-pickup-issue-writing.md`](docs/ai-ops/auto-pickup/claude-auto-pickup-issue-writing.md) |
| 自動マージが止まる変更 | [`docs/ai-ops/automerge/auto-merge-decision/README.md`](docs/ai-ops/automerge/auto-merge-decision/README.md)、[`docs/ai-ops/automerge/auto-merge-code-scanning-gate.md`](docs/ai-ops/automerge/auto-merge-code-scanning-gate.md) |
| 運用監視、障害通知 | [`docs/backend/ops-integration/ops-monitoring-pattern/README.md`](docs/backend/ops-integration/ops-monitoring-pattern/README.md)、[`docs/backend/ops-integration/ops-alert-guide-pattern.md`](docs/backend/ops-integration/ops-alert-guide-pattern.md)、[`docs/backend/ops-integration/ops-health-check-pattern.md`](docs/backend/ops-integration/ops-health-check-pattern.md) |
| PWA化、オフライン対応 | [`docs/frontend/pwa-initial-loading-indicator.md`](docs/frontend/pwa-initial-loading-indicator.md)、[`docs/frontend/pwa-icon-generation-pattern.md`](docs/frontend/pwa-icon-generation-pattern.md)、[`docs/frontend/service-worker-update-pattern.md`](docs/frontend/service-worker-update-pattern.md) |
| セキュリティヘッダー、AWSへのデプロイ | [`docs/backend/api-data/security-headers-pattern/README.md`](docs/backend/api-data/security-headers-pattern/README.md)、[`docs/infra-auth/aws-oidc-deploy-pattern.md`](docs/infra-auth/aws-oidc-deploy-pattern.md) |

表に無い条件は、READMEの索引を検索して該当文書を探す。
見つからなければ、その旨を報告し、文書の追加を検討する。

# ユーザーへの確認方針

依頼者はITに詳しくない前提で動く。技術だけの質問をしても、依頼者は答えられない。判断の種類で、確認の要否と形式を分ける。

- **技術判断**: 質問しない。Claudeが推奨案を選び、そのまま進める。対象は、ライブラリ・ツール・実装方式・設定値・CIの直し方・コンフリクトの解消方法などである。選んだ内容と理由は、完了報告で1〜2文にまとめる
- **要件判断**: 選択肢を挙げて確認する。対象は、機能の有無・見た目や文言・ユーザーの操作・公開範囲・費用・既存の挙動を変える修正などである。選択肢は、業務・利用者への影響の言葉で書く。技術用語は使わない。推奨を先頭に置き、理由を1文添える。依頼者が番号で答えるだけで済む形にする。協業モードでは、番号の代わりに、`AskUserQuestion`のフォームで聞く（書き方は`operation-modes` Skill）
- **技術判断が要件に波及する場合**: 要件判断として扱う。例は、「直すと既存の画面の挙動が変わる」場合である
- **技術だけの質問は禁止する**: 要件判断を確認する際も、技術的な選択肢（例: 「lintを無効にするか修正するか」）を、そのまま並べない。依頼者への影響へ翻訳してから聞く
- **質問しても止まらない**: 依頼者の返答待ちの間も、影響のない作業は進める。ループ（`/loop`・定期実行）では、質問で止めない。技術判断は推奨を自動選択し、要件判断は選択肢をIssueやPRコメントへ残して、次の返答を待つ
- **決定済みを聞き直さない**: Issueの本文に「決定（日付）」節があり、決定内容と完了条件が書かれている場合は、その節を優先して読む。節より前の「判断が必要」等の表現だけを根拠に、判断待ち（`needs-human`）へ戻さない。戻すときは、理由（何が未決定か、何を聞きたいか）を、先にコメントする。理由の無いラベルだけの変更はしない（条件は[`needs-human-transition.md`](docs/ai-ops/auto-pickup/needs-human-transition.md)）
- **例外（自動選択しない）**: 「PR（MR）承認・マージ禁止」の節、および破壊的操作（削除・強制push・本番データの変更）は、推奨があっても自動実行しない

運転モード（自動開発モード・協業モード・自動フラグ付けモード）の使い分けは、[`operation-modes`](.claude/skills/operation-modes/SKILL.md) Skillに従う。上の方針は、どのモードでも守る。

背景: dev-standards#1733・#1949。

# PR（MR）承認・マージ禁止

本節の背景（なぜ変更を必ずPRとして出し、承認・マージを人間に委ねるのか）は[`docs/intro/claude-workflow-philosophy.md`](docs/intro/claude-workflow-philosophy.md)を参照する。

Claudeは以下を一切行ってはならない。

- `gh pr review --approve` 等によるPR（MR）の承認
- `gh pr merge` 等によるPR（MR）のマージ・自動マージ設定の変更
- レビュー結果として「承認（approve）」を選択するコメント・ステータスの付与

PR（MR）の作成およびコメント投稿までは許可される範囲だが、その先の承認・マージ判断は必ず人間（ユーザーやCI/自動マージの仕組み）に委ねること。CIでのテスト通過を条件に自動マージされる仕組みを採用しているリポジトリであっても、この制約は変わらない。ユーザーから明示的に「このPRを承認して」「マージして」と指示された場合でも、まず承認・マージの意図を1文で確認してから実行する。

Renovateが作成したPRのうち、安全な更新は、CIの成功後にRenovateが自動でマージする。安全な更新とは、パッチ・マイナー・digest・pinの更新と、`dev-standards`の版上げ（メジャー以外）である。それ以外のPR（メジャー更新、他のbotのPR等）は、通常のPRと同様に、人間による承認・マージが必要である。Claude自身は、どちらのPRも承認・マージしない。範囲と止め方は[`docs/ci-cd/cicd-security/renovate-automerge.md`](docs/ci-cd/cicd-security/renovate-automerge.md)を参照する。どのPRが自動でマージされ、どのPRが人の確認を残すか（作成者・変更パス・必須レビュー）は、[`docs/ai-ops/automerge/auto-merge-decision/README.md`](docs/ai-ops/automerge/auto-merge-decision/README.md)を正本とする。CI/CDパイプラインの詳細仕様は[`docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md`](docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照する。

# PR作成後の監視方針

PR作成後、CI状況やレビューコメントを監視するかどうかを`AskUserQuestion`等でユーザーに毎回確認することはしない。
デフォルトは「監視する」とし、PR作成後は`subscribe_pr_activity`を呼び、完了報告を行う。以降、CIの失敗・レビューコメント等のイベントには自律的に対応する。これはトップレベルのシステムプロンプトが定める責務に従うものである。PRを作成したセッションはそのPRの所有者として、CI失敗時に修正コミットか説明コメントのいずれかで応答する。

- ユーザーが当該PRについて明示的に「監視しなくていい」「放置していい」等と依頼した場合のみ監視しない
- 既存PRの監視中にユーザーから停止を指示された場合は、直ちに`unsubscribe_pr_activity`を呼び監視を終了する