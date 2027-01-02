---
name: git-conventions
description: 新しい作業ブランチを作成する時、またはコミットメッセージを作成する時に使う。ブランチ名の命名規則（type/description形式）と、コミットメッセージのsubject/body（設計・影響・テストの構造、ヒアドキュメントの使い方）のフォーマット詳細を提供する。コミット前提条件（静的チェック・レビュー0件）などのゲート判断自体はCLAUDE.mdを参照し、本スキルはフォーマットの細部のみを扱う。
---

# Git命名・コミットメッセージのフォーマット規約

## ブランチ命名規則

- 形式: `{type}/{description}`
- type: `feat`, `fix`, `refactor`, `docs`, `chore`, `test`
- description: 簡潔な内容をケバブケースで記述（例: `add-user-auth`）

例: `feat/add-user-auth`, `fix/resolve-memory-leak`

## コミットメッセージのフォーマット

コミットメッセージは必ずヒアドキュメントで渡す（フォーマット崩れを防ぐため）。

### subject

- Conventional Commits 形式を厳守する。
- 必ず1行（100文字以内、`type(scope): `を含めた全体の文字数）で記述する。この上限は`commitlint.config.cjs`が使う`@commitlint/config-conventional`の`header-max-length`既定値である。実際にCIで機械的に検証される（issue #492）。
- 日本語で記述する。
  例: `feat(auth): 認証機能の追加`

### body

- 必ず空行を1行挟んでから記述する。
- 以下の構造を必ず含める。該当しない場合は `N/A` と記載する。
- 日本語で記述する。

```text
設計:
- 選定内容:
- 却下内容:
- 理由:

影響:
- 影響モジュール:
- 振る舞いの変更:

テスト:
- 追加済み:
- 未追加:
```

レビューで得られた知見は必ず「設計」または「影響」に反映する。

CIを飛ばす指定（角括弧で囲んだ`skip ci`、`ci skip`、`no ci`、`skip actions`、`actions skip`）の文字列を、説明のためでも、コミットメッセージ（件名・本文）に書かない。
GitHubは、先頭コミット（PRでは先頭のコミット）の全文にこの文字列があると、CIを起動しない。PRのチェックが0件のまま残り、原因に気づきにくい。
説明が要るときは「CIスキップ指定」のように言い換える（#1513で発生）。

## コミット前チェック（必須）

`git commit` を実行する直前に、自分がこれから渡すコミットメッセージの本文（body）を見て、以下の3見出しがすべて含まれているか確認すること。

- `設計:`
- `影響:`
- `テスト:`

マージコミット（件名が `Merge … into …` の形）は、この確認の対象外である。件名はgitの既定のままにし、設計・影響・テストの3見出しは付けない。

1つでも欠けている場合は、そのまま `git commit` を実行してはならない。本文を補ってから再度確認すること。「軽微な変更だから」「設定ファイルのみの変更だから」等を理由にbody自体を省略してはならない。該当項目が無い場合は本文中で `N/A` と書くことで対応する。bodyそのものを書かないことの言い訳にはならない。

## subjectのtype選定（dev-standards固有）

種別とリリースの対応は、次の表が正本である（`scripts/check-commit-type-mismatch.test.js`で固定）。

| 種別 | 新しいタグ |
| --- | --- |
| `feat` | 切る（minor） |
| `fix`・`perf` | 切る（patch） |
| `ci` | dev-standardsだけ、切る（patch） |
| `docs`・`chore`・`refactor`・`style`・`test`・`build` | 切らない |

| 変更の種類 | 使う種別 |
| --- | --- |
| `docs/`配下の文書だけ | `docs` |
| `.claude/skills/`・`CLAUDE.md`（エージェントの動きが変わる） | `feat(skills)`・`fix(skills)` |
| スクリプト・workflow・共有設定（参照側へ届く） | `feat(ci)`・`fix(ci)`・`fix` |
| 参照側に届かない内部の整備 | `chore`・`ci` |

食い違いは、CIが警告で知らせる（報告のみ。#2575）。

`release-config.cjs`の`BASE_RELEASE_RULES`は`docs`・`Docs`を`release: false`（新タグを切らない）としている。`textlint.config.cjs`・`eslint.config.js`等、参照側リポジトリへsymlinkで配布する共有設定ファイルの変更は見た目には設定ファイルの編集である。しかし実際には、参照側リポジトリのCIで強制される判定基準を変える**振る舞いの変更**である。このため`docs:`ではなく`fix:`（破壊的変更を伴う場合は`fix!:`/`feat!:`）を使い、新タグを確実に切ること。`docs:`を使うと新タグが切られない。その結果、参照側リポジトリが`uses: ...@vX.Y.Z`で新しい挙動を取り込めない事故につながる。実際にbamiyanapp/dev-standards#1133で発生し、bamiyanapp/karuta#1189のクローズが一時ブロックされた。

`reusable-ci.yml`・複合action・スクリプトなど、参照側へ届ける変更は、`feat(ci)`か`fix(ci)`で出す。新しい入力やジョブ名を足したら、`feat(ci)`にする。dev-standards自身は、`ci:`もパッチ版を切る（#2663）。外れても、公開漏れにならない。`chore:`・`docs:`は、新しいタグを切らない。切られないと、参照側は、その変更を使えない（#1885・#1886を`ci:`で出し、リリースされなかった。#1887）。
