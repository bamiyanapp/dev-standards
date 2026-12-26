# CLAUDE.mdとスキル

`CLAUDE.md`（リポジトリ直下）と`.claude/skills/`配下のスキルは、ツール規約上の置き場所のため移動しない。`.claude/skills/`は参照側リポジトリへsymlinkで配布する対象でもある。この索引で、Web版ドキュメントと同じ分類・小分類の階層を示す。

## 開発の進め方

- [`CLAUDE.md`](../../CLAUDE.md): Claude Codeが常に守るべき恒久的なルール・制約
- [`development-loop`](../../.claude/skills/development-loop/SKILL.md): 開発をGoal達成まで進める基本ループ
- [`operation-modes`](../../.claude/skills/operation-modes/SKILL.md): エージェントの運転モード（自動運行・協業）
- [`planning-and-task-breakdown`](../../.claude/skills/planning-and-task-breakdown/SKILL.md): 作業を順序付きタスクへ分解する
- [`minimal-fix`](../../.claude/skills/minimal-fix/SKILL.md): 範囲が明確な問題への最小限の修正
- [`dispatching-parallel-agents`](../../.claude/skills/dispatching-parallel-agents/SKILL.md): 独立した複数タスクの並行実行
- [`dev-standards-adoption`](../../.claude/skills/dev-standards-adoption/SKILL.md): dev-standards更新への参照側の対応洗い出し
- [`safe-bash-commands`](../../.claude/skills/safe-bash-commands/SKILL.md): 入力待ちで止まらないBashコマンドの使い方

## Git・PR・レビュー

- [`commit`](../../.claude/skills/commit/SKILL.md): コミット作成の前提条件と必須項目
- [`git-conventions`](../../.claude/skills/git-conventions/SKILL.md): ブランチ名とコミットメッセージの規約
- [`git-workflow`](../../.claude/skills/git-workflow/SKILL.md): Gitブランチ戦略と基本操作フロー
- [`pr-sweep`](../../.claude/skills/pr-sweep/SKILL.md): open PRの巡回とコンフリクト解消
- [`code-review`](../../.claude/skills/code-review/SKILL.md): 差分の自己レビュー
- [`receiving-code-review`](../../.claude/skills/receiving-code-review/SKILL.md): コードレビュー指摘の受け止め方

## 調査・検証

- [`systematic-debugging`](../../.claude/skills/systematic-debugging/SKILL.md): バグ・テスト失敗の体系的な調査
- [`condition-based-waiting.md`](../../.claude/skills/systematic-debugging/condition-based-waiting.md): 条件待ちによるflaky test対策
- [`defense-in-depth.md`](../../.claude/skills/systematic-debugging/defense-in-depth.md): 多層防御による検証の置き方
- [`root-cause-tracing.md`](../../.claude/skills/systematic-debugging/root-cause-tracing.md): 根本原因の追跡手順
- [`condition-based-waiting-example.ts`](../../.claude/skills/systematic-debugging/condition-based-waiting-example.ts)
- [`find-polluter.sh`](../../.claude/skills/systematic-debugging/find-polluter.sh)
- [`test-driven-development`](../../.claude/skills/test-driven-development/SKILL.md): テスト駆動開発の進め方
- [`writing-good-tests.md`](../../.claude/skills/test-driven-development/writing-good-tests.md): 良いテストの書き方
- [`verification-before-completion`](../../.claude/skills/verification-before-completion/SKILL.md): 完了を主張する前の検証
- [`verifier`](../../.claude/skills/verifier/SKILL.md): 成果物の品質保証プロセス
- [`sandbox-unreachable-investigation`](../../.claude/skills/sandbox-unreachable-investigation/SKILL.md): サンドボックスから届かない対象の調査

## Cline向けルール

- [`01-development-process.md`](../../.clinerules/01-development-process.md): Cline向けの開発プロセスのルール
- [`02-git-conventions.md`](../../.clinerules/02-git-conventions.md): Cline向けのGit規約
- [`03-safe-bash-commands.md`](../../.clinerules/03-safe-bash-commands.md): Cline向けの安全なコマンド実行のルール

## ループ運用

- [`loop-budget`](../../.claude/skills/loop-budget/SKILL.md): ループ実行のトークン予算確認
- [`loop-triage`](../../.claude/skills/loop-triage/SKILL.md): 変更・CI失敗・Issueのトリアージ
- [`loop-verifier`](../../.claude/skills/loop-verifier/SKILL.md): ループ生成変更の独立検証
