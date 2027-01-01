# Renovateで、dev-standardsの参照を1つのPRにまとめる

共有プリセットは、次の3か所を、同じブランチ`renovate/dev-standards`で更新する（[#1674](https://github.com/bamiyanapp/dev-standards/issues/1674)・[#2634](https://github.com/bamiyanapp/dev-standards/issues/2634)）。
参照側は、プリセットを継承するだけでよい。

| 参照 | 場所 | Renovateのマネージャー |
|---|---|---|
| submodule | `dev-standards/` | `git-submodules` |
| `uses:`のタグ | `.github/workflows/` | `github-actions` |
| `self_ref:`の版 | `.github/workflows/`の`.yml`・`.yaml`（引用符の有無は問わない） | `custom.regex`（プリセットの`customManagers`） |

`self_ref:`は、新しくは書かない（[参照中の版の自動特定](../../ai-ops/automerge/reusable-workflows-reference/reusable-workflows-reference-04.md)）。3か所目は、行が残っている参照側だけが対象である。
束ね方と検知の範囲は、`scripts/renovate-preset-policy.test.js`で固定する。

## ほかの仕組みとの関係

- **版上げの自動マージ**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: 束のPRが変えるのは、版の数字とサブモジュールのコミットである。どちらも、[自動マージの判定](../../ai-ops/automerge/auto-merge-decision/README.md)の例外の対象で、条件は変わらない。メジャー更新を含む束は、承認待ちに残る
- **lockfileの再生成**（[#2618](https://github.com/bamiyanapp/dev-standards/issues/2618)）: 定期更新（`lockFileMaintenance`）は、別のブランチのPRになる。束のPRは、`package-lock.json`を再生成しない。#2618の失敗は、この束ね方では直らない

## 参照側の個別設定を消せる条件

次のすべてを満たすときに、消せる。

- `renovate.json`の`extends`に、`github>bamiyanapp/dev-standards`がある。`#vX.Y.Z`で固定している場合は、固定した版の`default.json`に、上の表の検知がある
- submoduleを使う場合は、パスが`dev-standards`である。別のパスは、束ねる対象にならない

消すのは、次の設定である。

- `self_ref:`を検知する`customManagers`。残すと、プリセットの分と合わせて、同じ行が二重に検知される
- dev-standardsを束ねるための`packageRules`。`matchDatasources`で書いた、一致しないルールも消す

`extends`の後の設定は、プリセットより優先される。dev-standardsに別の`groupName`を付けるルールが残ると、PRが分かれる。
プロダクト固有の設定は、残す。

## 移行手順

1. 参照側の`renovate.json`から、上の設定を消すPRを作る
2. PRの内容を確認して、マージする
3. 分かれていた古いPRは、Renovateの次の実行を待つ。手で閉じると、その版が提案されなくなることがある
4. 次の版上げのPRで、ブランチ名が`renovate/dev-standards`であることを確認する。「Files changed」に3か所がそろい、`standards-check`が成功していればよい

## 適用状況

2027-01-01に、各参照側の`renovate.json`を読んで調べた。消す作業は、[#2773](https://github.com/bamiyanapp/dev-standards/issues/2773)で追跡する。

| リポジトリ | 残っている設定 | 状況 |
|---|---|---|
| bamiyanapp/karuta | `customManagers` | 対応が必要 |
| bamiyanapp/Camp-Stock | `customManagers`・`packageRules` | 対応が必要 |
| bamiyanapp/examination | `customManagers` | 対応が必要 |
| bamiyanapp/uchi-stock | `customManagers`・`packageRules` | 対応が必要 |
| bamiyanapp/Electric-Chair-Arena | `customManagers`・`packageRules` | 対応が必要 |
| bamiyanapp/hanko-master-kentei | `customManagers`・`packageRules` | 対応が必要 |
| bamiyanapp/shock-lab | `customManagers`・`packageRules` | 対応が必要 |
| bamiyanapp/suku2park | `customManagers`・`packageRules` | 対応が必要 |
| uchi-stock/opinion-map | `packageRules` | 対応が必要 |
| uchi-stock/bird-finder | `customManagers`・`packageRules` | 対応が必要 |
| uchi-stock/machiasobi | `customManagers`・`packageRules` | 対応が必要 |
| uchi-stock/youtube-radar | `customManagers`・`packageRules` | 対応が必要 |
| uchi-stock/kingyo | なし | 対応不要 |
| uchi-stock/toio-Racing-Lab | なし | 対応不要 |
| uchi-stock/AutoPalette | なし | 対応不要 |
| uchi-stock/Kids-game | Renovateの設定ファイルが見つからない | 未確認 |
