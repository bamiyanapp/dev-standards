# 標準技術スタック（新規プロジェクトのクイックスタート）（4 / 5）

## 4. ホスティング（全プロジェクトで採用）

S3 + CloudFront。ログイン・バックエンドAPIの有無によらず共通。詳細は[`static-hosting-pattern.md`](../../infra-auth/static-hosting-pattern.md)を参照。


## 5. PWA: 必要な場合のみ採用

初期ローディング表示は[`pwa-initial-loading-indicator.md`](../../frontend/pwa-initial-loading-indicator.md)を参照。Service Workerのキャッシュ更新・反映パターンは[`service-worker-update-pattern.md`](../../frontend/service-worker-update-pattern.md)を参照。ホーム画面アイコンの生成手順は[`pwa-icon-generation-pattern.md`](../../frontend/pwa-icon-generation-pattern.md)を参照。


## 6. CI/CD（全プロジェクトで採用）

reusable-ci.yml（lint/test/build/自動マージ）+ reusable-cd.yml（semantic-release）。詳細な入力・仕様は[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照。

<details>
<summary>CI/CDの流れ（mermaid図）</summary>

```mermaid
graph TD
    PR[PRを作成] --> CI[reusable-ci.yml<br/>lint・test・build]
    CI --> Merge[人間がマージ]
    Merge --> CD[reusable-cd.yml<br/>semantic-releaseでバージョンを決める]
    CD --> Deploy[S3 / CloudFront・Lambdaへ<br/>デプロイ]
```

</details>

![CI/CDの流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-04.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


## 7. コミット規約・開発フロー（全プロジェクトで採用）

コミット規約はConventional Commits・commitlintに従う。詳細はリポジトリルート`commitlint.config.cjs`・`.claude/skills/git-conventions`を参照。開発フロー（Issue駆動、Git運用、コードレビュー観点等、Claude Code向け）はリポジトリルート`CLAUDE.md`・`.claude/skills/`を参照。


## 新規プロジェクトの立ち上げ手順（最短ルート）

1. **リポジトリ作成・dev-standardsの取り込み**（共通）

   ```sh
   git submodule add -b main https://github.com/bamiyanapp/dev-standards.git dev-standards
   node dev-standards/scripts/bootstrap.js
   ```

   `CLAUDE.md`を新規作成する。先頭で`@dev-standards/CLAUDE.md`をインポートする（[`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md)「参照側リポジトリでの導入」参照）。

   GitHubリポジトリのSettings > General > Pull Requestsで「Automatically delete head branches」を有効化する。この設定が無効だと、マージ済みPRのブランチが削除されずに残り続け、後から大量の不要ブランチを手動整理する手間が生じる。この設定はClaude Codeの利用するプロキシ経由でのリポジトリ設定変更がブロックされているため、人間が直接設定する必要がある。

   あわせて、[`repository-security-settings.md`](../../ci-cd/cicd-security/repository-security-settings/README.md)の基準を、リポジトリ作成時に一度確かめる。AIコーディングツールの設定ファイルを守る設定は、次の2つである（#1760）。
   - [`templates/CODEOWNERS`](../../../templates/CODEOWNERS)を`.github/CODEOWNERS`へコピーし、`@OWNER`を管理者のアカウントへ置き換える
   - Settings > Rules > Rulesetsで、mainのルールセットの「Require review from Code Owners」を有効にする。この設定は人間が行う。スマホのブラウザから設定できる

2. **フロントエンドの雛形を用意**

   [`client-only-vite-spa-pattern.md`](../../frontend/client-only-vite-spa-pattern/README.md)「新規プロジェクトでの始め方」に沿って構築する。現時点ではコピー可能な雛形ディレクトリは無く、ドキュメント記載の設定を手動で組み立てる。

3. **横断的UIコンポーネント・PWAパターンの適用**（「1. フロントエンド」共通規約・「5. PWA」が必要な場合のみ）
