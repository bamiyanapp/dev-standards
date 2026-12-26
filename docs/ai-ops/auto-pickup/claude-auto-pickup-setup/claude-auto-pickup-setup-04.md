# 自動着手の導入手順と運用（スマホで完結）（4 / 5）

### 「エラー」で止まったときの読み方

Claudeのコメントが「encountered an error」になっても、途中までの作業は、消えない。push済みのブランチと、作ったPRは、残る。

1. イシューに、PRが紐づいているかを見る。PRがあり、CIが成功していれば、作業は済んでいる
2. コメントの「View job」から、実行の画面を開く。下の「Annotations」（注釈）で、原因を読む
3. 注釈で分からないときは、失敗したジョブを開き、記録を読む
4. PRが無いときは、`needs-human`を外し、`ready-for-auto`を付け直す。新しいブランチで、やり直す

注釈に「exceeding the configured maximum of」とあれば、ターンの上限（`max_turns`）を超えている。
作業が終わっていても、上限を超えると、エラーと表示される（例: [#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)）。
[#2135](https://github.com/bamiyanapp/dev-standards/issues/2135)のパッチの適用後は、超過だけなら、実行は成功になる。PRがあれば、超過を知らせるコメントが付く（[扱い](../claude-auto-pickup/README.md#ターンの上限を超えたとき)）。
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
