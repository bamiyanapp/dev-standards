# 自動マージ前のコードスキャン確認

自動マージの前に、コードスキャン（CodeQL）の結果を確かめる仕組みである（[#1961](https://github.com/bamiyanapp/dev-standards/issues/1961)）。
重大度の高い新しい指摘が残っている間は、自動マージしない。
自動マージの判定の全体は、[`auto-merge-decision.md`](auto-merge-decision/README.md)にある。

## 背景

参照側のPRで、CodeQLが重大度「高」の新しい指摘を出した。
しかし、`チェックの集約`は成功のままで、自動マージがPRをマージした。
直しのコミットは、マージ後にpushされたため、mainには入らなかった。

CodeQLは、独立したworkflow（`reusable-codeql.yml`）である。
その結果は、`github-advanced-security`が付けるcheck runであり、ジョブの`needs`に入らない。
そのため、`チェックの集約`は、CodeQLの結果を見ていなかった。

## 仕組み

`reusable-ci.yml`の`merge` jobが、マージの直前に、PRの最新コミットのcheck runを読む。

1. CodeQLの解析（名前が`CodeQL`で始まるジョブ）と、結果（`github-advanced-security`のcheck run）が、完了するまで待つ。最長12分
2. 失敗・要対応（`action_required`）・タイムアウト・キャンセルが1件でもあれば、マージしない。jobは失敗になり、PRは残る
3. 解析は終わったが、結果のcheck runが出ないときは、3分待ってから、警告つきで通す
4. 結果が成功なら、通す

| 状況 | 動き |
|---|---|
| CodeQLを使っていない | 待たずに通る（従来どおり） |
| 指摘が無い | 通る |
| 高以上の新しい指摘がある | 自動マージしない |
| 12分待っても終わらない | 確認できないため、自動マージしない |
| check runを読めない（403・404） | 警告を出して通る |

「高以上」の線引きは、リポジトリのコードスキャンの設定（失敗にする重大度）に従う。
中・低の指摘は、結果のcheck runを失敗にしないため、自動マージを止めない。

## 権限

新しい権限（`checks: read`）は、要求しない。参照側の`permissions`を変える必要は無い。
読み取りには、`merge` jobがマージに使うトークン（`BOT_TOKEN`、無ければ`GITHUB_TOKEN`）を使う。

- 公開リポジトリ: どちらのトークンでも読める
- 非公開リポジトリ: `BOT_TOKEN`（repo権限）なら読める。`GITHUB_TOKEN`だけだと読めず、警告を出して通る

## 実装

- 判断の処理は、`.github/actions/lib/codeScanningGate.js`にある。単体テストがある
- `merge` jobは、このファイルを読み込めない（checkoutしないため）。`BEGIN`〜`END`の本文を、`reusable-ci.yml`へ複製している
- 複製が、ずれていないことは、`codeScanningGate.test.js`が確かめる。変更するときは、両方に同じ修正を入れる
- 複合action `merge-pr`も、同じファイルを読み込み、マージの前に確かめる
- 承認起点のマージ（`mergeOnApproval.js`、[`merge-on-approval-pattern.md`](merge-on-approval-pattern.md)）も、同じ判定（`evaluateCodeScanning`）を使う。待たずに、止める結果や未完了のときは、マージしない

## より強い防ぎ方

リポジトリのルールセットで「Require code scanning results」（ツール: CodeQL、重大度: 高以上）を、必須にする。
マージAPI自体が、結果の出るまで拒否する。この設定は、リポジトリの管理者が行う。
このworkflowの確認は、その設定が無い参照側でも、自動マージを止めるための仕組みである。
