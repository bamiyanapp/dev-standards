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
- E2E等でスクリーンショットによる視覚的な確認が必要な場合、Playwright HTMLレポート（アーティファクトzip）はスマートフォンからの閲覧が事実上困難なため避ける。代わりに`reusable-ci.yml`のE2Eスクリーンショット報告機能を使う。詳細は[`docs/cicd-pipeline-specification.md`](docs/cicd-pipeline-specification.md)「1. CIワークフロー」を参照。Job Summary・PRコメントへ画像として直接埋め込む
- Markdownドキュメントの1行が長すぎてスマートフォンでの閲覧（GitHubのdiffビュー・raw表示）が困難な場合、物理行を単純に折り返さない。日本語テキストの途中で改行すると、レンダリング時に改行位置へ不要な半角スペースが挿入されることを実機検証で確認している（issue #442）。読みにくさの実体は冗長な文（1文に複数の因果関係・手順を詰め込んでいる等）であることが多いため、文自体を短く分割・簡潔化して対処する
- Organizationレベルで設定済みのSecrets（`AWS_ACCESS_KEY_ID`・`AWS_SECRET_ACCESS_KEY`等）の準備を、ユーザーへ尋ねない・依頼しない。`secrets.<NAME>`で参照する前提で進める。存在や権限の確認は、値を表示しない一時workflowで自己解決する。詳細は[`docs/cicd-pipeline-specification.md`](docs/cicd-pipeline-specification.md)「共通の環境変数」を参照
- 検証端末はiPhone（iOS Safari）である。iOS SafariにはVibration API等、他のブラウザ・OSには存在するWeb APIが実装されていないことがある。そうしたAPIに依存する機能を設計・実装する際は、フィーチャー検出（`typeof`チェック等）を行う。非対応環境でも例外を投げず正常に動作すること（または対象外として設計上明示すること）を設計時点で考慮する。模範実装として`shared/hooks/useWakeLock.js`（[`docs/shared-ui-components.md`](docs/shared-ui-components.md)参照）がある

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

本節の背景（なぜ「残したいものは全てIssue化する」のか）は[`docs/claude-workflow-philosophy.md`](docs/claude-workflow-philosophy.md)を参照する。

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
- 実在の個人情報を扱うプロダクトの場合を考える。コミット対象・コミットメッセージ・PR/Issue本文に実在の個人情報がハードコードされていないか（[`docs/public-repo-no-pii-pattern.md`](docs/public-repo-no-pii-pattern.md)参照）。リポジトリは公開が前提であり、一度コミットした個人情報は事実上消せないため、コミット前に気づくことが唯一の対策
- `docs/`配下へ新規ドキュメントを追加した場合、「主要ドキュメント」索引への追記を忘れていないか
- 更新したドキュメントが肥大化していないか確認する。`textlint`の`max-lines`ルール（実効行数、既定200行）が通っていても、巨大な表セルへ詰め込んだ場合は検知をすり抜ける既知の限界がある（[`docs/documentation-format-conventions.md`](docs/documentation-format-conventions.md)「ドキュメント1本のボリューム上限」参照）。独立した話題として切り出せる内容があれば分割する
- 新規にmermaid図を追加した場合、`mermaid_doc_paths`（`.github/workflows/ci.yml`）への登録・画像埋め込みリンクの追加をしたか確認する。詳細は[`docs/documentation-format-conventions.md`](docs/documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照する。開発環境がスマホオンリーのためPRレビューは差分ビュー経由になり、未登録のままだと図として確認できない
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
- **pr-sweep**: 対象リポジトリのopen PRを横断的に巡回し、コンフリクトを解消し放置PRを報告する。Dependency Dashboardの「PR Closed (Blocked)」節（Renovateが恒久的に提案を止めた更新）も一覧化して報告する。さらに、抑制中パッケージへ後からCVEが検知されていないかを突き合わせて報告する。`/loop`での定期実行を想定する
- **systematic-debugging**: バグ・テスト失敗・想定外の挙動で、修正の前に、根本原因を調べる手順（外部: obra/superpowers）
- **test-driven-development**: 機能・バグ修正の実装の前に、失敗するテストを先に書く手順（外部: obra/superpowers）
- **verification-before-completion**: 完了・修正済み・テスト通過と言う前に、検証コマンドを実行し、出力を確認する手順（外部: obra/superpowers）
- **receiving-code-review**: レビューの指摘を、実装する前に、技術的に検証して受け止める手順（外部: obra/superpowers）
- **dispatching-parallel-agents**: 共有状態・順序依存の無い、2つ以上の独立したタスクを、並列のエージェントへ振り分ける手順（外部: obra/superpowers）

# 主要ドキュメント

`docs/`配下の各ドキュメントは、CLAUDE.md・各Skillの本文中で文脈に応じて個別に参照される。特定のルールがどのドキュメントに書かれているかを横断的に調べたい場合は、[`README.md`](README.md)「ドキュメント目次」の索引を使う（本ドキュメントでは重複記載しない）。新規ドキュメントを`docs/`配下へ追加した場合、README.md側の索引への追記を忘れないこと（Reflectionのチェック項目も参照）。

# PR（MR）承認・マージ禁止

本節の背景（なぜ変更を必ずPRとして出し、承認・マージを人間に委ねるのか）は[`docs/claude-workflow-philosophy.md`](docs/claude-workflow-philosophy.md)を参照する。

Claudeは以下を一切行ってはならない。

- `gh pr review --approve` 等によるPR（MR）の承認
- `gh pr merge` 等によるPR（MR）のマージ・自動マージ設定の変更
- レビュー結果として「承認（approve）」を選択するコメント・ステータスの付与

PR（MR）の作成およびコメント投稿までは許可される範囲だが、その先の承認・マージ判断は必ず人間（ユーザーやCI/自動マージの仕組み）に委ねること。CIでのテスト通過を条件に自動マージされる仕組みを採用しているリポジトリであっても、この制約は変わらない。ユーザーから明示的に「このPRを承認して」「マージして」と指示された場合でも、まず承認・マージの意図を1文で確認してから実行する。

Renovate等のbotが作成したPR（`dev-standards` submodule参照コミット更新PRを含む）も、通常のPRと同様に人間による承認・マージが必要な運用の対象とする。本ルールの例外にしない。CI/CDパイプラインの詳細仕様は[`docs/cicd-pipeline-specification.md`](docs/cicd-pipeline-specification.md)を参照する。

# PR作成後の監視方針

PR作成後、CI状況やレビューコメントを監視するかどうかを`AskUserQuestion`等でユーザーに毎回確認することはしない。
デフォルトは「監視する」とし、PR作成後は`subscribe_pr_activity`を呼び、完了報告を行う。以降、CIの失敗・レビューコメント等のイベントには自律的に対応する。これはトップレベルのシステムプロンプトが定める責務に従うものである。PRを作成したセッションはそのPRの所有者として、CI失敗時に修正コミットか説明コメントのいずれかで応答する。

- ユーザーが当該PRについて明示的に「監視しなくていい」「放置していい」等と依頼した場合のみ監視しない
- 既存PRの監視中にユーザーから停止を指示された場合は、直ちに`unsubscribe_pr_activity`を呼び監視を終了する