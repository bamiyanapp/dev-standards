# 自動着手の導入手順と運用（スマホで完結）（4 / 4）

### 「エラー」で止まったときの読み方

Claudeのコメントが「encountered an error」になっても、途中までの作業は、消えない。push済みのブランチと、作ったPRは、残る。

1. イシューに、PRが紐づいているかを見る。PRがあり、CIが成功していれば、作業は済んでいる
2. コメントの「View job」から、実行の画面を開く。下の「Annotations」（注釈）で、原因を読む
3. 注釈で分からないときは、失敗したジョブを開き、記録を読む
4. PRが無いときは、`needs-human`を外し、`ready-for-auto`を付け直す。新しいブランチで、やり直す

注釈に「exceeding the configured maximum of」とあれば、ターンの上限（`max_turns`）を超えている。
作業が終わっていても、エラーと表示されることがある（例: [#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)）。扱いは、[ターンの上限を超えたとき](../claude-auto-pickup/README.md#ターンの上限を超えたとき)にある。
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
| 始まらず、実行の記録かイシューのコメントに「認証情報がありません」と出る | Secretが未登録。または、登録した場所・名前・リポジトリが違い、workflowから見えていない | [確認手順](../claude-auto-pickup-missing-credentials.md)で直し、ラベルを付け直す |
| 401で失敗する | トークンが、認証コード（`#`入り）になっている | 2のとおり、`sk-ant-oat01-`のトークンを、登録し直す |
| 「待機します」と出る | 依存先が開いている、他のイシューを作業中、上限に達した、のどれか | 待つ。拾い直しが無いときは、ラベルを付け直す |
| 拾い直しが動かない | `BOT_TOKEN`が無い | 実行の記録の「付け直さない」の理由を読む |
| 1件が終わっても、次が始まらない | 共通の版が古い。または、`actions: write`が無い | 「連鎖が止まったとき」を見る |
| 「エラー」で止まる | ターンや時間の上限を超えた、など | 「『エラー』で止まったときの読み方」を見る |
| PRのCIが、失敗したまま放置される | 見届けのworkflowが、入っていない | [`claude-pr-watch.md`](../claude-pr-watch.md)の手順で、入れる |
| PRのCIが、動かないまま止まる | 承認待ち（`action_required`）になっている | 「CIが承認待ちで止まったとき」を見る |
| CIが成功したPRに、「許可リストにありません」と付き、マージされない | 許可リストに、`claude[bot]`が無い | 「自動マージの許可リストを使う参照側」を見る |
| 共通のルールやスキルが、効いていない | サブモジュールを取得していない | 「サブモジュールを使う参照側」を見る |
| Actionsに、スキップの実行が並ぶ | 正常である。Claude自身のコメントでも起動し、判定で除外される | 対応は要らない |
| PRが作られず、`needs-human`が付く | 完了条件が曖昧。または、判断が要る | コメントの質問に答える。ラベルを付け直す |
| 導入後に、mainの`standards-check`が、版の不一致で失敗する | 導入PRを開いている間に、Renovateが既存のworkflowの版を上げた | 新しいファイルの`uses:`を、既存のworkflowと同じ版にするPRを出す（Claudeに頼む） |
| PRが英語になる。検査が動かない | 古い版を使っている | リリースv2.229.0以降へ、更新する |
