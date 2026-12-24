# 自動着手のPRを、CIが正常になるまで見届ける

自動着手（[`claude-auto-pickup.md`](claude-auto-pickup.md)）が作ったPRを、CIが正常になるまで見届ける仕組みである。
失敗したら、Claudeが直す。直せなければ、人の判断（`needs-human`）に回す。
失敗したまま、完了として放置されることを防ぐ（Issue #2154）。

## なぜ要るか

自動着手の作業中のClaudeは、PRのあとも、CIの完了まで待って、失敗を直す。
ただし、その見届けは、作業の上限（時間・ターン）の中だけである。
上限で終わったあとに、完了・失敗したCIは、誰も見ない。
長いCI（参照側検証・スキャンなど）や、直しの後のCIが、この穴に落ちる。

## 動き

CIの完了のイベントで起動する。待たない。定期実行にも頼らない。
1回の起動で、そのPRの最新のコミットの状態を、1つ判定する。

| 判定 | 条件 | 動き |
|---|---|---|
| `pending` | 実行中のチェックがある | 何もしない。次の完了を待つ |
| `success` | 全チェックが、成功かスキップ | 成功を1回だけ書く。マージは、しない |
| `fix` | 失敗があり、直す回数に余りがある | Claudeが、原因を読み、同じブランチへ直しをpushする |
| `giveup` | 失敗があり、回数を使い切った | `needs-human`を付け、失敗の内容を書いて止まる |
| `hold` | 失敗は無いが、取り消し・承認待ちがある | 何もしない。人が見る |
| `skip` | そのコミットは、処理済み | 何もしない |

- 判定は、[`scripts/pr-watch-judge.js`](../scripts/pr-watch-judge.js)で行う。単体テストがある
- 実行中のチェックが残るあいだは、失敗があっても待つ。全部そろってから、まとめて直す
- 直しのpushで、CIが再び走る。その完了で、また起動する。成功するか、上限に達するまで続く
- 直す回数の上限は、既定で3回である。コミットごとに1回と数える

## 対象のPR

次のどちらかである。
- ブランチが`claude/issue-`で始まる、開いているPR（自動着手が作る）
- ラベル`claude-watch`が付いたPR（手で作った、自動着手の続きのPRなど）

同じリポジトリのブランチだけを対象にする。フォークのPRは、動かさない。
最新のコミットでないCIの完了は、見ない。新しいコミットのCIが、別に起動する。

## 二重の処理と、止め方

- 同じPRでは、同時に動かさない（ブランチごとの直列化）
- 処理したコミットには、PRのコメントに、目印を残す（`claude-pr-watch:成功・直し・諦め`）。同じコミットを、2回処理しない
- 直しがpushされなかったときは、`needs-human`を付けて止まる
- Claudeの認証情報が無いときは、直さず、`needs-human`を付ける
- 承認・マージ・クローズは、しない。テストのスキップ・無効化で通すことも、しない

## 参照側への入れ方

1. 次のworkflowを、`.github/workflows/claude-pr-watch.yml`として足す。`workflows:`は、参照側のCIの名前に合わせる
2. `self_ref`と`uses:`のタグは、同じ値にする（`check-dev-standards-refs.js`が見る）
3. 自動着手と同じ認証情報（`ANTHROPIC_API_KEY`または`CLAUDE_CODE_OAUTH_TOKEN`）を、使う

```yaml
on:
  workflow_run:
    workflows: ["CI"]
    types: [completed]
permissions:
  contents: write
  pull-requests: write
  issues: write
  actions: read
  checks: read
  id-token: write
jobs:
  watch:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude-pr-watch.yml@vX.Y.Z
    with:
      self_ref: vX.Y.Z
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

- 直しのpushは、Claudeのアプリのトークンで行う。`GITHUB_TOKEN`のpushは、CIを起動しない
- 検査のコマンドは、`check_tools`で渡す。自動着手と同じ値にする
- 上限は、`max_fix_attempts`・`max_turns`・`timeout_minutes`で変える

## 困ったとき

| 症状 | 原因 | 対処 |
|---|---|---|
| 何も起きない | 参照側のCIの名前が、`workflows:`と違う。またはworkflowが、デフォルトブランチに無い | 名前を合わせる。PRをマージする |
| 失敗しても、直さない | 対象のPRではない。または、最新のコミットではない | ブランチ名か、ラベル`claude-watch`を確認する |
| 成功のコメントが出ない | 実行中のチェックが残っている。または取り消し・承認待ち（`hold`） | 実行の記録の判定を読む |
| `needs-human`が付いた | 回数を使い切った。または、直しがpushされなかった | PRのコメントの失敗の内容を読む |
