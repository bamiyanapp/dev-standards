# 参照側への取り込み一覧

参照側のリポジトリが、dev-standardsの仕組みを、漏れなく取り込むための一覧である。
取り込みの方式ごとに、何を、どこへ置くかを示す。
詳細は、各文書へ案内する。

## 確かめ方

`node dev-standards/scripts/bootstrap.js --check`で、symlinkの欠落・リンク切れ・`.gitignore`の乖離を検知する。
CIで自動に検知するには、`reusable-ci.yml`の入力`enable_standards_check`を`true`にする。
既定は`false`である。自動修復のpushに書き込み権限が要るため、選んで有効にする。

## 1. symlink（`bootstrap.js`で自動）

`sync-manifest.json`が正である。次の対象が、参照側へ張られる。

- `.clinerules/01-development-process.md`
- `.clinerules/02-git-conventions.md`
- `.clinerules/03-safe-bash-commands.md`
- `commitlint.config.cjs`
- `stylelint.config.cjs`
- `textlint.config.cjs`
- `.textlintignore`
- `dependency-cruiser.config.cjs`
- `.clineignore`
- `.claude/settings.json`
- `.claude/skills`: 全Skillを、まとめて張る。Skillを足しても、一覧の更新は要らない
- `textlint-rules`: 全ルールを、まとめて張る

## 2. コピー

- `.gitignore`: コピーして、乖離を検知する。参照側の固有の行は、足してよい

## 3. 呼び出しworkflow

参照側は、`uses:`で、再利用workflowを呼ぶ。入力の正は、[`reusable-workflow-contract.json`](../generated/reusable-workflow-contract.json)である。
導入と入力は、[入力リファレンス](../ai-ops/automerge/reusable-workflows-reference/README.md)を読む。

### CI・検査

- `reusable-ci.yml`・`reusable-cd.yml`
- `reusable-codeql.yml`
- `reusable-secret-full-scan.yml`
- `reusable-dependency-full-scan.yml`
- `reusable-dependency-deprecation-scan.yml`
- `reusable-runtime-version-scan.yml`
- `reusable-lambda-runtime-eol-scan.yml`
- `reusable-actions-log-scan.yml`

### デプロイの運用

- `reusable-canary-status.yml`・`reusable-promote-canary.yml`
- `reusable-rollback-to-stable.yml`
- `reusable-backup-dynamodb.yml`
- `reusable-cleanup-branches.yml`

### 自動着手

- `reusable-claude.yml`・`reusable-claude-pickup.yml`
- `reusable-claude-repick.yml`・`reusable-claude-pr-watch.yml`
- `reusable-claude-recover.yml`・`reusable-claude-resume.yml`

### 自動マージ・検証

- `reusable-merge-on-approval.yml`
- `reusable-scope-approval-record.yml`
- `reusable-consumer-check.yml`

## 4. 秘密・設定・ラベル

| 対象 | 置く場所 | 用途 |
| --- | --- | --- |
| `CLAUDE_CODE_OAUTH_TOKEN` | Actionsの秘密 | 自動着手とCIの失敗の直し |
| `ANTHROPIC_API_KEY` | Actionsの秘密 | Claudeの認証（`@claude`応答など） |
| `BOT_TOKEN` | Actionsの秘密 | 拾い直し・自動マージなど |
| `.github/labels.json`のラベル | リポジトリのラベル | 自動着手の状態の管理 |
| `@dev-standards/CLAUDE.md` | 参照側の`CLAUDE.md` | 共通のルールの読み込み |

秘密は、[`bot-token-setup.md`](../ai-ops/automerge/bot-token-setup.md)と、[自動着手の導入手順](../ai-ops/auto-pickup/claude-auto-pickup-setup/README.md)を読む。
ラベルの意味は、[ラベルの入口](../ai-ops/auto-pickup/labels.md)を読む。

## 5. 参照側の改修が要るもの

- dev-standardsの取り込み: git submoduleを追加し、版は、Renovateで更新する
- 版の追従の手順は、[dev-standards-adoption](../../.claude/skills/dev-standards-adoption/SKILL.md)のSkillを読む
- 取り込み状況の一覧は、[参照側の取り込み状況](shared-adoption-status/README.md)を読む
