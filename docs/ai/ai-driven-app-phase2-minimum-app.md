# フェーズ2: アイデアをアプリにする

[AI駆動アプリ開発カリキュラム](ai-driven-app-curriculum.md)のフェーズ2の詳細である。このフェーズのプロンプトは、[リンク集のフェーズ2のプロンプト](ai-driven-app-curriculum.md#フェーズ2のプロンプト)にある。

前: [フェーズ1](ai-driven-app-phase1-idea.md)　／　次: [フェーズ3](ai-driven-app-phase3-refactoring.md)

## 進め方

1. リポジトリを作り、Claude Code on the webのセッションを開始する。最初のプロンプトは、[フェーズ2のプロンプト](ai-driven-app-curriculum.md#フェーズ2のプロンプト)を書き換えずに貼る。アイデアや想定ユーザーは事前に埋めず、AIからの質問に答えて決める。その後、このプロンプトでdev-standardsの取り込み（`git submodule add`・`bootstrap.js`実行・`CLAUDE.md`作成）をClaudeへ依頼する。これにより[`git-workflow`](../../.claude/skills/git-workflow/SKILL.md)・[`commit`](../../.claude/skills/commit/SKILL.md)等のSkillがフェーズ2から使える状態になる
2. **最小限のCIと自動マージを導入する**。`.github/workflows/ci.yml`が`reusable-ci.yml`を呼び出すだけでよく、lint厳格化・カバレッジ閾値等の品質基準そのものの厳格化はまだ行わない。`enable_auto_merge`（既定で有効）によりPRはCI通過後に自動マージされる。加えて、GitHub Settingsのブランチ保護ルールで必須ジョブ（`commitlint`等）をRequired status checksとして指定する。これを設定しないと、CI完了を待たずにマージされてしまうケースを防げない。コードを人間が読まずに進める運用のため、CI通過がPRに対する実質的な唯一のレビューになる。詳細は[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照
3. **最小限の内容（画面が1枚表示されるだけでよい）を、先にリモート環境へデプロイする**。この時点ではAWSアカウント等を用意せず、GitHub Pages等、最も簡単に用意できる配信先を選ぶ。具体的な設定手順は汎用的なGitHub操作のため、このドキュメントには書かず、Claude Codeとのセッション内で「どう進めればよいか」を相談しながら対話的に進めてもらう。目的は「実際のURLがスマートフォンのブラウザで開ける」状態を作ることであり、配信先自体の良し悪しは問わない。S3 + CloudFront（[`static-hosting-pattern.md`](../infra-auth/static-hosting-pattern.md)）等への移行は、フェーズ3の技術選定見直しで必要に応じて検討する。以降のステップは、ローカルではなくこのURLへの反映を都度確認しながら進める
4. 対話で決めたアイデアをもとに、最小限の画面・機能を一気に作ってもらう（[フェーズ2のプロンプト](ai-driven-app-curriculum.md#フェーズ2のプロンプト)を参照）。進める中で疑問が出たら、AIから確認されるので答える。ブランチ運用・コミットは[`git-workflow`](../../.claude/skills/git-workflow/SKILL.md)/[`commit`](../../.claude/skills/commit/SKILL.md)/[`git-conventions`](../../.claude/skills/git-conventions/SKILL.md) Skillに従って進む
5. 実装してもらったら、手順3のURLへ反映した上で実際にスマートフォンのブラウザで開いて触り、違和感のある部分を言葉で伝えて直してもらう。デプロイ前の実装内容を確認したい場合は、スクリーンショットで提示してもらう（スマートフォンの画面からはローカルで動かしたものが見えないため）。カバレッジ閾値・lint厳格化等の技術的なモダナイズ観点はこの段階では要求しない
6. 「人に見せられる」最小限の状態になったら、早期にフェーズ3へ進む判断をする。フェーズ2→3の移行コスト（ミニマム構成から標準構成へ移し替える作業量）は、フェーズ2に留まる期間・積み重ねた機能量に比例して増大する。機能を積み重ねすぎず、完了条件は意図的に低く置く
