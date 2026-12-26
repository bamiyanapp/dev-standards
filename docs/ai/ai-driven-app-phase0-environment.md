# フェーズ0: 環境準備チェックリスト

[AI駆動アプリ開発カリキュラム](ai-driven-app-curriculum.md)のフェーズ0の詳細である。

次: [フェーズ1](ai-driven-app-phase1-idea.md)

本カリキュラムは、スマートフォンのみでClaude Code on the webを使って進める前提で書く（CLAUDE.md「開発環境の制約（スマホオンリー）」）。ターミナル（CLI）・デスクトップアプリで進める場合も内容自体は同じだが、以降の手順説明はスマートフォン＋Claude Code on the webを前提に記述する。

| 項目 | 内容 |
|---|---|
| GitHubアカウント・新規リポジトリ | アイデアごとに1リポジトリを作る（既存プロダクトへの機能追加ではなく、新規アイデアを試す場合）。作成方法は[GitHub公式のクイックスタート](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories)を参照 |
| GitHub公式モバイルアプリ | PRのレビュー・マージ判断（CI結果の確認、Job Summary確認等）はブラウザのみでも可能だが、モバイルアプリの方が通知を受け取りやすく体験として現実的である。App Store・Google Playで「GitHub」公式アプリを検索してインストールしておく |
| Claude Code on the webの利用環境 | スマートフォンのブラウザからclaude.ai/codeを開き、上記GitHubリポジトリを対象にセッションを開始できる状態にしておく。利用方法は[Claude Code on the web公式クイックスタート](https://code.claude.com/docs/en/web-quickstart)を参照 |
| Claude公式モバイルアプリ | Claude Code on the webのセッション進捗確認・プッシュ通知の受け取りに使う。App Store・Google Playで「Claude」公式アプリを検索してインストールしておく |
| AWSアカウント・認証情報 | AWSの鍵（`AWS_ACCESS_KEY_ID`・`AWS_SECRET_ACCESS_KEY`）は、Organizationレベルのシークレットとして設定済みである。各プロダクトでの用意・登録は不要で、ユーザーへ尋ねない。フェーズ2は最も簡単な配信先（GitHub Pages等）で足りるため、AWSを使うのは、バックエンドAPIが必要と分かった場合、またはフェーズ3で技術選定を見直した場合である。設定済みのSecretsの扱いは[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」を参照 |
| Google OAuth・LLM API等の認証情報 | Google Sign-In（Cognito連携）やLLM APIキーが必要な場合、新規に作成する前に**Organizationレベルの既存Secrets一覧**を確認する（`GEMINI_API_KEY`・`GOOGLE_OAUTH_CLIENT_ID`・`GOOGLE_OAUTH_CLIENT_SECRET`・`GOOGLE_OAUTH_REFRESH_TOKEN`は既存の他プロダクトが登録済み）。登録済みなのに新規プロダクト側で気づかず再作成・再登録を求めてしまう事象を避けるため。詳細は[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」を参照 |
| 費用の目安 | Claude Codeは最初はProプランで十分である。月次払いは$20/月、年次払いは$200/年（月あたり約$17相当）が目安（2026年時点、変動するため[claude.com/pricing](https://claude.com/pricing)で最新を確認する）。AWS側は、個人の試作程度のアクセス量であればS3 + CloudFront・Lambda等は無料利用枠内、または月あたり数百円程度に収まることが多い。アクセスが増えた場合やPollyの音声合成等、課金が大きくなりうる機能を使う場合は、AWSの料金ページで事前に確認する |

dev-standardsの取り込み（`git submodule add`・`bootstrap.js`実行・`CLAUDE.md`作成）はユーザーが準備する項目ではない。**Claudeへ最初のプロンプトで依頼する作業**である。詳細は、[リンク集のフェーズ2のプロンプト](ai-driven-app-curriculum.md#フェーズ2のプロンプト)を参照。この作業はClaude Code on the webのセッション（Claudeの仮想環境）内で完結し、スマートフォン側で何かを操作する必要は無い。また、dev-standardsは公開リポジトリであり`git submodule add`は読み取り専用のcloneにすぎない。そのため、dev-standards自体への書き込み権限・フォークは一切不要である。書き込み権限が必要なのは、ユーザー自身が新規に作成したリポジトリ側のみである。
