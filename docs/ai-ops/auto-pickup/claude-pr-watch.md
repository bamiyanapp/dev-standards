# 自動着手のPRを、CIが正常になるまで見届ける

自動着手（[`claude-auto-pickup.md`](claude-auto-pickup/README.md)）が作ったPRを、CIが正常になるまで見届ける仕組みである。
失敗したら、Claudeが、新しい短い作業で直す。直せなければ、人の判断（`needs-human`）に回す。
失敗したまま、完了として放置されることを防ぐ（[#2154](https://github.com/bamiyanapp/dev-standards/issues/2154)・[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)）。

この文書は、#2137のパッチの適用後の動きを書く。

## なぜ、着手の外で見届けるか

着手の作業の中でCIを待つと、ターンが膨らみ、上限を超える（56〜115ターン。[#2135](https://github.com/bamiyanapp/dev-standards/issues/2135)）。
上限で終わったあとに失敗したCIは、誰も見ない。
このため、着手の作業は、PRを作るところで終わる。CIの結果は、この仕組みが、別の作業で受け持つ。

## 動き

CIの完了のイベントで起動する。待たない。定期実行にも頼らない。
1回の起動で、そのPRの最新のコミットの状態を、1つ判定する。

| 判定 | 条件 | 動き |
|---|---|---|
| `pending` | 実行中のチェックがある | 何もしない。次の完了を待つ |
| `success` | 全チェックが、成功かスキップ | 成功を1回だけ書く。マージは、しない |
| `fix` | 失敗があり、直す回数に余りがある | [失敗の種類](#失敗の種類と直し方)に合わせて直す |
| `giveup` | 失敗があり、回数を使い切った | `needs-human`を付け、失敗の内容を書いて止まる |
| `hold` | 失敗は無いが、取り消し・承認待ちがある | 何もしない。人が見る |
| `skip` | そのコミットは、処理済み | 何もしない |

- 判定は[`scripts/pr-watch-judge.js`](../../../scripts/pr-watch-judge.js)、直しの前後は[`scripts/pr-watch-steps.js`](../../../scripts/pr-watch-steps.js)で行う。どちらも、単体テストがある
- 実行中のチェックが残るあいだは、失敗があっても待つ。全部そろってから、まとめて直す
- 直しのpushで、CIが再び走る。その完了で、また起動する。成功するか、上限に達するまで続く
- 直す回数の上限は、既定で2回である。コミットごとに1回と数える
- `needs-human`と理由は、PRと、元のイシューの両方に付く

## 失敗の種類と直し方

| 種類 | 見分け方 | 動き |
|---|---|---|
| コードの失敗 | 下の2つ以外 | 失敗の要点（失敗したテスト名・エラーの行と前後3行・ログの末尾30行）を、ルールで絞って渡し、Claudeが直して、同じブランチへpushする。要点が見つからないときは、末尾の最大200行を渡す。全文は `gh run view <実行ID> --log-failed` で読める。渡した量は、Job Summaryの「ログ: 元 N バイト → 渡した M バイト」で見られる |
| mainとの競合 | PRの状態が、競合になっている | mainを取り込んで、競合だけを解消する。ほかの直しは、しない |
| インフラ起因 | 失敗したすべての実行のログの終わりに、権限・ネットワーク・実行環境のエラーがある | 直さない。CIの再実行を、1回だけする。直らなければ、`needs-human`に回す |

- 履歴は、書き換えない。新しいコミットを足す
- 競合だけでは、起動しない。CIが動かないためである。競合の巡回は、`pr-sweep` Skillで行う
- インフラ起因の再実行は、直す回数に数えない
- 関係しそうなファイルの候補も、ルールだけで挙げて、ログの後ろに足す（`candidateFiles`・#2553）
  - 取る場所: `path:行:列`・`at ... (path:行:列)`・失敗したテストのファイル。テストが出たら、対応する本体も足す
  - 整える: 実行環境の絶対パスを外す。`node_modules/` とリポジトリの外は除く
  - 選ぶ: PRのコミットに存在するものだけを、出てきた順に、最大8件。存在の確認は、APIで行う（この時点では、ブランチを取得していない）
  - 候補が無いときは、何も足さない。件数は、Job Summaryに出る
- ログを絞る案（案A）と、この候補を挙げる案（案B）は、トークンを減らす案の一覧の一部である。全体は、[`token-reduction-ideas.md`](../cost-model/token-reduction-ideas.md)にある

## 対象のPR

次のどちらかである。

- ブランチが`claude/issue-`で始まり、作成者がClaudeのアプリ（`claude[bot]`）の、開いているPR（自動着手が作る）
- ラベル`claude-watch`が付いたPR（手で作った、自動着手の続きのPRなど）

RenovateのPRと、ラベルの無い人のPRは、対象にしない。
同じリポジトリのブランチだけを対象にする。フォークのPRは、動かさない。
最新のコミットでないCIの完了は、見ない。新しいコミットのCIが、別に起動する。

## 同時に1件と、1日の上限

- 直しは、着手と同じ待ち行列に入る。着手と直しを合わせて、同時に動くのは1件である。待つ分は、取り消されない
- 直すあいだは、PRに`auto-running`が付く。終わると外れ、待機中のイシューの拾い直しを起動する
- 1日の上限（`daily_limit`。既定10件）にも、1回の直しを1件と数える
- 上限に達したときは、`needs-human`を付ける。明日以降に、失敗したCIの「Re-run failed jobs」を押すと、また直せる

## 二重の処理と、止め方

- 処理したコミットには、PRのコメントに、目印を残す（`claude-pr-watch:成功・直し・再実行・諦め`）。同じコミットを、2回直さない
- 目印は、この仕組みが書いたコメントだけを信じる
- 順番を待ったあとに、状態を読み直す。PRが閉じたか、新しいコミットがあれば、直さない
- 直しがpushされなかったときは、`needs-human`を付けて止まる
- Claudeの認証情報が無いときは、直さず、`needs-human`を付ける

## 守ること

- 承認・マージ・クローズは、しない。拒否のリストは、着手と同じである。テストのスキップ・無効化で通すことも、しない
- PRの題名・本文・コメントは、Claudeへ渡さない。渡すのは、チェックの名前と、失敗のログだけである
- pushできるのは、そのPRのブランチだけである。Claudeのアプリのトークンで行う。`GITHUB_TOKEN`のpushでは、CIが動かないか、承認待ちになる

## 参照側への入れ方

1. 次のworkflowを、`.github/workflows/claude-pr-watch.yml`として足す。`workflows:`は、参照側のCIの名前に合わせる
2. `self_ref`は書かない（[参照中の版の自動特定](../automerge/reusable-workflows-reference/reusable-workflows-reference-04.md)）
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
  actions: write
  checks: read
  id-token: write
jobs:
  watch:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude-pr-watch.yml@vX.Y.Z
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

- `actions: write`は、CIの再実行と、拾い直しの起動に使う。無いと、インフラ起因の失敗は、再実行せずに`needs-human`になる
- 検査のコマンドは、`check_tools`で渡す。文章の検査は、`enable_text_lint: true`で足す。どちらも、自動着手と同じ値にする
- 上限は、`max_fix_attempts`・`daily_limit`・`max_turns`・`timeout_minutes`で変える

## 困ったとき

| 症状 | 原因 | 対処 |
|---|---|---|
| 何も起きない | 参照側のCIの名前が、`workflows:`と違う。またはworkflowが、デフォルトブランチに無い | 名前を合わせる。PRをマージする |
| 失敗しても、直さない | 対象のPRではない。最新のコミットではない。または、ほかの作業の終わりを待っている | ブランチ名か、ラベル`claude-watch`を確認する。Actionsタブで、待機中かを見る |
| 成功のコメントが出ない | 実行中のチェックが残っている。または取り消し・承認待ち（`hold`） | 実行の記録の判定を読む |
| `needs-human`が付いた | 回数を使い切った。直しがpushされなかった。または、再実行でも直らなかった | PRのコメントの失敗の内容を読む |
