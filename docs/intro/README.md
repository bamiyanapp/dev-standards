# 入門・全体像

入門・全体像のドキュメントを置く。

## 進め方と標準

- [`doc-split-criteria.md`](doc-split-criteria.md): 長い文書を、分割する・まとめ直す基準（1ページの重み・統合の手順・確かめ方）
- [`claude-workflow-philosophy.md`](claude-workflow-philosophy.md): Claudeはこのリポジトリ群で「残したいものは全てIssue化し、変更は必ずPRとして出す」という方針で動く。本書はその理由を初学者向けに俯瞰する入口である
- [`standard-tech-stack/`](standard-tech-stack/README.md): 標準技術スタックの索引・新規プロジェクトの立ち上げ手順
- [`repository-contents/`](repository-contents/README.md): このリポジトリに含まれるファイル・ディレクトリの一覧
- [`topic-entry-convention.md`](topic-entry-convention.md): 散らばる話題に入口を決め、1ホップでたどれるようにする決まり
- [`documentation-format-conventions.md`](documentation-format-conventions.md): ドキュメントの表現形式（文章・表・mermaid図）の選び方
- [インセプションデッキ](inception-deck.md)
- [インセプションデッキの雛形](inception-deck-template.md)
- [`product-readme-structure-guideline.md`](product-readme-structure-guideline.md): 参照側リポジトリ（アプリ本体）のトップレベルREADME.mdが備えるべき記載観点（必須項目・該当時のみ記載する項目）
- [`external-skills.md`](external-skills.md): 外部のスキル集（superpowers等）から、共通スキルを取り込む方針・取り込み済みの一覧・除外の理由・更新の手順。プラグインの有効化を共通設定へ入れない理由もまとめる

## ハブと運用

- [`adoption-checklist.md`](adoption-checklist.md): 参照側が、取り込み漏れを確かめる一覧（symlink・コピー・再利用workflow・秘密・ラベル）
- [`docs-site-generator.md`](docs-site-generator.md): 参照側のリポジトリの`docs/`を、スマホで読みやすい静的サイトにする生成処理（設定のJSON・使い方・制約。issue #2518）
- [`hub-page-fetch-apps.md`](hub-page-fetch-apps.md): ハブページに載せるアプリの概要・アイコンを、定期・手動で取得し直すworkflowの動かし方（スマホから動かす手順）
- [`hub-page-add-product/`](hub-page-add-product/README.md): プロダクトをハブページに載せ、技術タグを付け・直す手順（スマホで完結）
- [`cleanup-branches-pattern.md`](cleanup-branches-pattern.md): 不要なブランチを一覧にして、まとめて削除する再利用workflowの使い方
- [`claude-code-github-actions/`](claude-code-github-actions/README.md): IssueやPRのコメントで`@claude`と書くと、Claude Codeが応答・実装する構成と、参照側への展開手順
- [`claude-code-github-actions-operations/`](claude-code-github-actions-operations/README.md): `@claude`応答の導入後の運用（モデル・トークンの期限・費用・停止と撤去）
- [`shared-adoption-status/`](shared-adoption-status/README.md): 共通部品の採用状況（自動生成）。未採用の理由は `scripts/shared-adoption-exceptions.json` に記録する
- [依存の版ずれ](dependency-alignment.md)
