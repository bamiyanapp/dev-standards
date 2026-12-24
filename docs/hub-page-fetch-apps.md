# ハブページのアプリの概要・アイコンを取得し直す

[ハブページ](https://bamiyanapp.github.io/dev-standards/)に載せる概要とアイコンは、各アプリから取得した結果を使う。
取得は、workflow「Fetch Apps」（`.github/workflows/fetch-apps.yml`）が行う（[#2083](https://github.com/bamiyanapp/dev-standards/issues/2083)）。

## 動くとき

- **定期**: 毎週月曜の5:37（日本時間）。GitHubの混雑で、遅れることがある
- **手動**: アプリのアイコンや説明を変え、すぐに反映したいとき

新しいアプリの追加は、この取得では行わない。手順は、[`README.md`](../README.md)の「参照側アプリ一覧」を参照する。

## スマートフォンから動かす

1. ブラウザで、[Fetch Appsの画面](https://github.com/bamiyanapp/dev-standards/actions/workflows/fetch-apps.yml)を開く
2. 「Run workflow」を押し、ブランチは`main`のまま、緑の「Run workflow」を押す
3. 数分待ち、画面を更新して、実行の結果を開く
4. 結果の画面（Summary）に出た、PRのURLか「変更が無いため、PRを作りませんでした」を確認する

画面が見つからないときは、workflowがまだ適用されていない。#2083の状況を確認する。

## 動いたあと

- **変更があるとき**: `chore/fetch-apps`ブランチから、PRが出る。前回のPRが開いたままなら、そのPRの内容が最新の結果に置き換わる
- **変更が無いとき**: PRは出ない
- **PRのマージ**: 他のPRと同じ扱いである。CIが通ると、承認を待たずにマージされることがある。マージされると、ハブページへ自動で反映される
- **一部のアプリの取得に失敗したとき**: 失敗したアプリは、前回の結果を保つ。取れた分はPRになり、実行は失敗と表示される

## 取り込む内容

- 概要は、`site/apps.json`の手書きの説明を優先する。無いときだけ、GitHubの説明・READMEから引用する
- 非公開リポジトリの説明は、取り込まない
- READMEの「参照側アプリ一覧」も、同じPRで作り直す

`BOT_TOKEN`が無いときも、PRは出るが、CIが起動しない。PRを一度閉じて開き直すと、起動する。`BOT_TOKEN`の有無の確かめ方は、[`bot-token-setup.md`](bot-token-setup.md)を参照する。
