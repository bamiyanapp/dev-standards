# 外部スキルの取り込み方針

外部で公開されているスキル集から、有用なスキルを、共通スキル（`.claude/skills/`）として取り込む方針をまとめる。
取り込んだスキルは、`sync-manifest.json`により、参照側のリポジトリへ同期される。

## 取り込み方式

- スキルのファイルを、`.claude/skills/`へコピーし、**日本語に翻訳して差し替える**（#2321）
- 出典とハッシュを、`skills-lock.json`へ記録する
- `CLAUDE.md`の「Skills」節にも、他のスキルと同じく、載せる（`scripts/validate.js`が整合を検査する）
- ハッシュは、ファイルの内容と一致していなければならない。`scripts/validate.js`が、`scripts/skills-lock.js`でこれを検査する

翻訳後の内容をハッシュで固定するのは、意図しない変更を検知できるようにするためである。
上流との差は、更新時に上流の差分を読んで確認する。

## プラグインの有効化は、共通設定へ入れない

外部のスキル集は、Claude Codeのプラグインとしても配布されている（例: `/plugin install superpowers@superpowers-marketplace`）。
共通設定（`.claude/settings.json`）の`enabledPlugins`へ入れて、全参照側で有効にする方式は、採らない。

- プラグインは、セッション開始時のフックで、全参照側の全セッションに、外部のコードを実行させる
- 上流が更新されると、検証なしに、全参照側へ反映される（サプライチェーンの経路になる）
- バージョンを固定できない
- 「設計の承認を必ず取る」といった振る舞いが全体に及ぶ。自律ループ・スマホオンリーの運用と衝突しうる

コピーなら、内容をレビューしてから取り込める。バージョンも、ハッシュで固定される。
個人の環境でプラグインを入れて使うことは、妨げない。

## 取り込み済み: superpowers（obra/superpowers、MIT）

出典のコミットとライセンスは、[`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)にある。

| スキル | 内容 |
|---|---|
| `systematic-debugging` | バグ・テスト失敗で、修正の前に、根本原因を調べる |
| `test-driven-development` | 実装の前に、失敗するテストを先に書く |
| `verification-before-completion` | 完了と言う前に、検証コマンドを実行して、出力を確認する |
| `receiving-code-review` | レビューの指摘を、実装の前に、技術的に検証する |
| `dispatching-parallel-agents` | 独立した2つ以上のタスクを、並列のエージェントへ振り分ける |

### 読み替え

- 本文中の`superpowers:xxx`は、このリポジトリの、同じ名前のスキル（`xxx`）を指す。Skillツールで、名前だけで呼ぶ
- 外部スキルの記述が、`CLAUDE.md`のルールと食い違うときは、`CLAUDE.md`が優先する（例: PRの承認・マージ禁止、スマホオンリーの制約）

### 取り込まなかったもの

| スキル | 理由 |
|---|---|
| `finishing-a-development-branch` | ローカルでのマージ・pushを提案する。`CLAUDE.md`の「PR承認・マージ禁止」と衝突する |
| `brainstorming` | 補助のスクリプトが、外部サイトからロゴを読み込む（バージョンが送られる）。設計の承認を必須にする点も、自律ループと衝突しうる。必要なら、補助部分を除いて、別に取り込む |
| `using-superpowers`・`diagnosing-superpowers` | プラグインのフック用のメタスキル |
| `writing-plans` | 既存の`planning-and-task-breakdown`と重なる。保存先のパスも異なる |
| `requesting-code-review` | 既存の`code-review`と重なる |
| `subagent-driven-development`・`executing-plans`・`using-git-worktrees` | サブエージェントの定義・worktreeという実行基盤が前提。今回は見送った |

## 更新の手順

1. 上流を取得し、取り込み済みのスキルとの差分を確認して、変更分を日本語に翻訳して反映する
2. `node scripts/skills-lock.js hash <名前>`で、新しいハッシュを出し、`skills-lock.json`の`computedHash`へ書く
3. `THIRD_PARTY_NOTICES.md`のコミットとバージョンを更新する
4. `node scripts/validate.js`が通ることを確認する
5. 上流の変更が、`CLAUDE.md`のルールと衝突しないか、差分を読んで確認する

## 新しく取り込むときの基準

- 自己完結していて、実行基盤（サブエージェントの定義・フック）を前提にしない
- `CLAUDE.md`のルール（PRの承認・マージ禁止、Issue駆動、スマホオンリー）と衝突しない
- 外部への通信・テレメトリを含まない
- 既存のスキルと重ならない。重なるときは、違いを、この文書に書く
- ライセンスが、再配布を許す
