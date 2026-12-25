# 自動着手の導入手順と運用（スマホで完結）

自動着手と`@claude`応答を、参照側のリポジトリへ入れる手順と、日々の運用をまとめる。
仕組みの詳細は、[`claude-auto-pickup.md`](claude-auto-pickup.md)と[`claude-code-github-actions.md`](claude-code-github-actions.md)を参照する。
以降の操作は、すべて、スマホのブラウザ（GitHubのWeb・モバイルアプリ）で行える。

## 全体の流れ

| 段階 | 内容 | 誰が |
| --- | --- | --- |
| 1 | Claudeのアプリを、リポジトリへ入れる | 利用者 |
| 2 | 認証情報（トークン）を、Secretsへ登録する | 利用者 |
| 3 | 状態を表すラベルを、3つ作る | 利用者 |
| 4 | 呼び出しworkflowを、4つ置く | Claude（PRで出す） |
| 5 | 動作確認をする | 利用者・Claude |
| 6 | 完了条件を書いたイシューに、ラベルを付けて運用する | 利用者 |

## 1. Claudeのアプリを入れる

1. [Claudeのアプリのインストール画面](https://github.com/apps/claude/installations/select_target)を開く
2. 対象のアカウントまたは組織を選ぶ
3. 入れたいリポジトリを選び、インストールする

アプリが無いと、`@claude`にも、自動着手にも、応答が付かない。

## 2. 認証情報を登録する

1. リポジトリの Settings → Secrets and variables → Actions を開く
2. 「New repository secret」で、名前を`CLAUDE_CODE_OAUTH_TOKEN`にする
3. 値は、`sk-ant-oat01-`で始まる**トークン**を貼る

注意する点は、次のとおりである。

- `claude setup-token`は、途中で「認証コード」を出す。`#`を含む文字列で、トークンではない。登録すると、401で失敗する
- スマホでは、端末の操作が難しい。トークンは、CLIが使えるPCで一度だけ作り、スマホのSecrets画面へ貼る
- トークンは、チャット・イシュー・PRに貼らない
- APIキーを使えるときは、`ANTHROPIC_API_KEY`でもよい。どちらか1つで足りる

### 拾い直し用のトークン（任意）

待機した分の自動の拾い直しには、`BOT_TOKEN`（repo権限のPAT）が要る。
`BOT_TOKEN`の持ち主は、リポジトリの管理者（admin）で、イシューを投稿するアカウントと、同じにする。違うと、拾い直しは、何も付け直さない。
CIの自動マージで、すでに登録していれば、そのまま使える。
無いときは、拾い直しだけが動かない。待機した分は、手でラベルを付け直す。

## 3. ラベルを作る

Issues → Labels → New label で、次の3つを作る。

| ラベル | 意味 |
| --- | --- |
| `ready-for-auto` | 準備が終わり、自動で着手してよい |
| `auto-running` | 作業中。着手時に、自動で付き、終わると外れる |
| `needs-human` | 人の判断が要る。PRが作られなかったときと、CIの失敗が自動で直らなかったときに付く |

## 4. 呼び出しworkflowを置く

次の4つを、`.github/workflows/`へ置く。ひな形は、[`claude-auto-pickup.md`](claude-auto-pickup.md)・[`claude-pr-watch.md`](claude-pr-watch.md)・[`claude-code-github-actions.md`](claude-code-github-actions.md)にある。

| ファイル | 役割 |
| --- | --- |
| `claude.yml` | コメントの先頭の`@claude`に、応答・実装する |
| `claude-pickup.yml` | ラベル`ready-for-auto`を付けると、着手してPRを作る |
| `claude-repick.yml` | 待機したイシューを、毎時、拾い直す |
| `claude-pr-watch.yml` | 作られたPRのCIが失敗したら、直す（2回まで）。無いと、CIの失敗は、自動で直らない |

`@vX.Y.Z`は、dev-standardsのリリースのタグである。Renovateが、更新のPRを出す。
導入PRのマージの前に、mainを取り込み、`uses:`と`self_ref:`の版を、既存のworkflowと同じにする。
基盤の失敗が続いたら、翌月まで止める場合は、`claude-pickup.yml`と`claude-repick.yml`の`with:`に、`self_ref:`を足す（[サーキットブレーカー](claude-auto-pickup-breaker.md)）。
`node dev-standards/scripts/check-dev-standards-refs.js`で確認できる。理由と手順は、[版を揃える手順](renovate-automerge.md#新しいworkflowを足すprはマージの前に版を揃える)を参照する。
[イシューのテンプレート](../.github/ISSUE_TEMPLATE/auto-pickup.md)を、参照側の`.github/ISSUE_TEMPLATE/`へコピーする（Claudeに、PRで頼む）。デフォルトブランチに入ると、[選べるようになる](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates)。書き方は、[`claude-auto-pickup-issue-writing.md`](claude-auto-pickup-issue-writing.md)を参照する。
Claudeに検査をさせるときは、`claude.yml`と`claude-pickup.yml`に、次の入力を足す。

```yaml
    with:
      node_version: "26"
      setup_command: npm ci
      check_tools: Bash(npm run lint:text:*),Bash(node --test:*)
```

`check_tools`は、許可する検査のコマンドである。任意のシェルは、許可しない。

設定の指定が要る検査は、設定を含めたコマンドを`package.json`の`scripts`に書き、その名前で許可する。
`npx --no-install textlint`だけを許可すると、Claudeが設定を付け忘れて、失敗することがある（[#2031](https://github.com/bamiyanapp/dev-standards/issues/2031)）。
textlintの例は、次のとおりである。対象のファイルは、`ci.yml`の`text_lint_paths`とそろえる。

```json
"lint:text": "textlint --rulesdir textlint-rules --config textlint.config.cjs \"docs/*.md\" README.md"
```

この例では、`textlint`と`textlint-rule-preset-ja-technical-writing`を、`devDependencies`に入れておく。無いと、`npm ci`のあとも動かない。

### サブモジュールを使う参照側

dev-standardsをサブモジュールで持つ参照側では、取得の工程が要る。無いと、共通の`CLAUDE.md`とスキルが読めない（[#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)）。
今の共通workflowは、サブモジュールを取得しない。`claude.yml`と`claude-pickup.yml`の`setup_command`の先頭で、取得する。

```yaml
      setup_command: git submodule update --init --depth 1 && npm ci
```

#2093のパッチが適用され、リリースされると、入力`submodules`（既定は`true`）が、自動で取得する。その版へ更新したあとは、上の取得は要らない。

### 自動マージの許可リストを使う参照側

`ci.yml`に`auto_merge_allowed_authors`を書いている参照側では、`claude[bot]`を足す。足さないと、バッチのPRが、自動マージされない（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）。書き方の例は、[自動マージの判定](auto-merge-decision.md#設定)の「設定」にある。

- 書いていない参照側では、作成者で止めないため、対応は要らない
- `claude[bot]`は、`@claude`への依頼で作ったPRの作成者でもある。足すと、そのPRも、自動マージの対象になる
- `risk: high`ラベルや、workflow・インフラなどの変更は、足しても、人の確認が残る（[自動マージの判定](auto-merge-decision.md)）
- 認証・認可の変更も、既定で人の確認が残る。ただし、名前によっては当たらない（[対象のパス](auto-merge-decision.md#人の確認を残す変更)）。当たらない実装は、足す前に、`auto_merge_manual_review_paths`で指定する

## 5. 動作確認

1. 試験用のイシューを作る。完了条件に、「1文を足す」など、小さな作業を書く
2. 本文を、`@claude`で始まるコメントにして、返事が付くかを見る
3. 別のイシューに、ラベル`ready-for-auto`を付ける
4. 数秒後に、「自動で着手しました」とコメントが付く。数分後に、PRができる

実行の様子は、ActionsタブのClaude Pickupで見られる。
動かないときは、末尾の表を見る。

## 6. 日々の運用

イシューの準備は、次のとおりにする。

- 完了条件を、チェックリストで書く。曖昧なまま、ラベルを付けない
- 判断が要る点は、先に決めて、本文に書く
- workflowを変えるイシューは、差分をパッチで残す依頼を書く。書き方は、[`claude-auto-pickup-workflow-issues.md`](claude-auto-pickup-workflow-issues.md)を参照する
- インフラや認証を変えるイシューは、向かない
- 順番がある作業は、本文の行の先頭に`依存: #N`と書く。#Nが開いている間は、ラベルを付けても、着手しない（待機のコメントが付く）
- 準備が終わってから、ラベルを付ける。途中のイシューには、付けない

動きは、次のとおりである。

- 上限は、リポジトリごとに、1日100件・同時に1件である。超えた分は、待機する
- 1件が終わると、次の待機分が、自動で拾われる（連鎖）。呼び出し側の権限に`actions: write`を足し、`ci.yml`の`post_merge_workflows`に`claude-repick.yml`を書く。詳しくは、[`claude-auto-pickup.md`](claude-auto-pickup.md)の「次のイシューへ進む」を参照する
- 待機した分は、重要度の高い順に、毎時、1件ずつ拾い直される
- 作られたPRは、CIを通る。失敗したら、別の作業が、2回まで直す（[仕組み](claude-pr-watch.md)）。承認とマージは、Claudeがしない
- `needs-human`が付いたら、イシューのコメントを読む。答えたら、`needs-human`を外し、`ready-for-auto`を付け直す
- 直す箇所が無かったときも、`needs-human`が付く。実績を確かめて、イシューを閉じる（[読み方](claude-auto-pickup.md#直す箇所が無かったとき)）

止めたいときは、ラベルを外す。作業中なら、Actionsの実行を、キャンセルする。

### 進み具合の見方（スマホ）

| 見る場所 | 分かること |
| --- | --- |
| イシュー一覧を、ラベル`auto-running`で絞る | いま作業中のイシュー |
| イシュー一覧を、ラベル`needs-human`で絞る | 人の返事や確認を待っているイシュー |
| イシューのコメント「自動で着手しました」のリンク | その1件の実行の画面 |
| 同じコメントの「作業の日時」 | 着手・PR作成・2回目以降のコミットの日時（[仕組み](claude-timeline.md)。#2185のパッチの適用後） |
| イシューの、Claudeのコメントのチェックリスト | どこまで進んだか |
| Actionsタブの`Claude Pickup`・`Claude Repick` | 着手と拾い直しの履歴。動かなかった理由は、各実行のSummaryに残る |

### 「エラー」で止まったときの読み方

Claudeのコメントが「encountered an error」になっても、途中までの作業は、消えない。push済みのブランチと、作ったPRは、残る。

1. イシューに、PRが紐づいているかを見る。PRがあり、CIが成功していれば、作業は済んでいる
2. コメントの「View job」から、実行の画面を開く。下の「Annotations」（注釈）で、原因を読む
3. 注釈で分からないときは、失敗したジョブを開き、記録を読む
4. PRが無いときは、`needs-human`を外し、`ready-for-auto`を付け直す。新しいブランチで、やり直す

注釈に「exceeding the configured maximum of」とあれば、ターンの上限（`max_turns`）を超えている。
作業が終わっていても、上限を超えると、エラーと表示される（例: [#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)）。
[#2135](https://github.com/bamiyanapp/dev-standards/issues/2135)のパッチの適用後は、超過だけなら、実行は成功になる。PRがあれば、超過を知らせるコメントが付く（[扱い](claude-auto-pickup.md#ターンの上限を超えたとき)）。
何度も超えるときは、イシューを小さく分ける。または、`調べる範囲`を本文に書いて、ターンを節約する。

### CIが承認待ちで止まったとき

PRのCIが、`action_required`（承認待ち）のまま、動かないことがある（例: [#2119](https://github.com/bamiyanapp/dev-standards/pull/2119)）。

1. PRの画面を開く
2. 下のほうにある「Approve workflows to run」を押す。CIが動き始める

原因は、PRを作ったあとのpushに、`GITHUB_TOKEN`が使われることである。GitHubは、`GITHUB_TOKEN`によるPRの更新では、[承認を求める](https://docs.github.com/en/actions/concepts/security/github_token)。
PRを作った時点のCIは、Claudeのアプリの操作で起動するため、止まらない。

[#2136](https://github.com/bamiyanapp/dev-standards/issues/2136)のパッチの適用後は、次のように変わる。

- Claudeのpushに、アプリのトークンを使う。`BOT_TOKEN`は要らない
- それでも承認待ちになったときは、後片付けのジョブが、イシューに、承認待ちの実行へのリンクを書く
- 非公開のリポジトリでは、着手の準備（`git fetch`）が、認証できずに失敗する。公開のリポジトリだけで使う

### 連鎖が止まったとき

参照側が、古い共通の版のままだと、連鎖が動かない。toio-Racing-Labは、v2.238.0のまま、約3時間止まった。

1. 待機分を、先に動かす。Actionsタブの`Claude Repick`を開き、「Run workflow」を押す（`workflow_dispatch`）
2. `claude-pickup.yml`の`uses:`の版を見る。v2.238.1より古ければ、Renovateの更新のPRをマージする
3. `claude-pickup.yml`の権限に、`actions: write`があるかを見る
4. `ci.yml`の`post_merge_workflows`に、`claude-repick.yml`があるかを見る

手動の起動でも、拾うのは1件である。連鎖が直るまでは、1件が終わるたびに、起動する。

## 7. 困ったとき

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 何も起きない | アプリが未導入。または、workflowが、デフォルトブランチに無い | 1を確認する。workflowのPRを、マージする |
| 始まらず、実行の記録かイシューのコメントに「認証情報がありません」と出る | Secretが未登録。または、登録したがworkflowから見えていない | [確認手順](claude-auto-pickup-missing-credentials.md)で直し、ラベルを付け直す |
| 401で失敗する | トークンが、認証コード（`#`入り）になっている | 2のとおり、`sk-ant-oat01-`のトークンを、登録し直す |
| 「待機します」と出る | 依存先が開いている、他のイシューを作業中、上限に達した、のどれか | 待つ。拾い直しが無いときは、ラベルを付け直す |
| ラベルを付けても着手しない。注釈に「認証情報がありません」 | Secretsが、workflowから見えていない（登録した場所・名前・リポジトリの違い） | [`claude-auto-pickup-auth-troubleshooting.md`](claude-auto-pickup-auth-troubleshooting.md)の手順で、確かめる |
| 拾い直しが動かない | `BOT_TOKEN`が無い | 実行の記録の「付け直さない」の理由を読む |
| 1件が終わっても、次が始まらない | 共通の版が古い。または、`actions: write`が無い | 「連鎖が止まったとき」を見る |
| 「エラー」で止まる | ターンや時間の上限を超えた、など | 「『エラー』で止まったときの読み方」を見る |
| PRのCIが、失敗したまま放置される | 見届けのworkflowが、入っていない | [`claude-pr-watch.md`](claude-pr-watch.md)の手順で、入れる |
| PRのCIが、動かないまま止まる | 承認待ち（`action_required`）になっている | 「CIが承認待ちで止まったとき」を見る |
| CIが成功したPRに、「許可リストにありません」と付き、マージされない | 許可リストに、`claude[bot]`が無い | 「自動マージの許可リストを使う参照側」を見る |
| 共通のルールやスキルが、効いていない | サブモジュールを取得していない | 「サブモジュールを使う参照側」を見る |
| Actionsに、スキップの実行が並ぶ | 正常である。Claude自身のコメントでも起動し、判定で除外される | 対応は要らない |
| PRが作られず、`needs-human`が付く | 完了条件が曖昧。または、判断が要る | コメントの質問に答える。ラベルを付け直す |
| 導入後に、mainの`standards-check`が、版の不一致で失敗する | 導入PRを開いている間に、Renovateが既存のworkflowの版を上げた | 新しいファイルの`uses:`と`self_ref:`を、既存のworkflowと同じ版にするPRを出す（Claudeに頼む） |
| PRが英語になる。検査が動かない | 古い版を使っている | リリースv2.229.0以降へ、更新する |
