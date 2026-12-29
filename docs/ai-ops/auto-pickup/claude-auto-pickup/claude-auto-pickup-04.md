# イシューの自動着手（ready-for-auto）（4 / 4）

## 待機した分の拾い直し

上限（同時1件・1日の件数）で待機したイシューは、自動で拾い直される（[#2007](https://github.com/bamiyanapp/dev-standards/issues/2007)）。
共通workflowは、`reusable-claude-repick.yml`である。

- 24時間、毎時17分に動く。1回に1件だけ拾う。24時間にしても、1日の着手の件数は、1日の上限（`daily_limit`）で止まる
- 拾う順は、重要度（`priority: high`・`medium`・`low`・なし）の高い順である。同じなら、更新日時が新しい順にする（さらに同じなら、番号の小さい順）
- 作業中（`auto-running`）、要判断（`needs-human`）、上限に達した日は、拾わない
- 本文に`依存: #N`と書くと、#Nが開いている間は、拾わない。着手の判定も、同じ確認をする
- 拾うとは、`BOT_TOKEN`でラベルを外して付け直すことである。人が付けたのと同じイベントが起き、着手の判定が動く
- `BOT_TOKEN`は、`GITHUB_TOKEN`では代わりにならない。`GITHUB_TOKEN`で付けたラベルは、workflowを起動しない
- `BOT_TOKEN`が無いリポジトリでは、何もしない。待機した分は、手で付け直す
- 拾うのは、`BOT_TOKEN`の持ち主が投稿したイシューだけである。持ち主が管理者でなければ、付け直さない。着手の条件に、そろえている
- 上限の最終の判定は、着手側が行う。拾い直しは、きっかけを作るだけである

```yaml
# .github/workflows/claude-repick.yml
name: Claude Repick
on:
  schedule:
    - cron: "17 * * * *"
  workflow_dispatch:
permissions:
  issues: read
jobs:
  repick:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude-repick.yml@vX.Y.Z
    secrets:
      BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
```

入力`label`・`daily_limit`は、着手側と同じ値にする。導入の手順は、[`claude-auto-pickup-setup.md`](../claude-auto-pickup-setup/README.md)を参照する。


## 基盤の失敗が続いたとき

利用枠が尽きる・認証が切れるなど、基盤の失敗が連続3回続いたら、翌月1日0時（日本時間）まで、自動で止める。
止めた記録は、イシューに残り、閉じると、すぐ再開する。
基盤の失敗では、イシューを`needs-human`にせず、待機に戻す。
仕組みと、スマホでの再開の手順は、[サーキットブレーカー](../claude-auto-pickup-breaker.md)を参照する。


## 止まり方の確認の記録

次の2つの止まり方は、2026-12-24の実際の実行で確かめた（[#2026](https://github.com/bamiyanapp/dev-standards/issues/2026)）。

| 場面 | 確かめた動き | 実行の記録 |
| --- | --- | --- |
| PRが作られなかった | `auto-running`が外れ、`needs-human`と理由のコメントが付いた | [#1973](https://github.com/bamiyanapp/dev-standards/actions/runs/51535937460)・[#1724](https://github.com/bamiyanapp/dev-standards/actions/runs/51536296111) |
| 1日の上限に達した | 理由のコメントが付き、Claudeの作業のjobは動かなかった | [#1927](https://github.com/bamiyanapp/dev-standards/actions/runs/51501433527)・[#1957](https://github.com/bamiyanapp/dev-standards/actions/runs/51501471804)・[#1948](https://github.com/bamiyanapp/dev-standards/actions/runs/51501512353) |

- 上限の確認は、既定が5件だったときの記録である。今の既定の100件に達した記録は、まだ無い
- その後、件数の数え方を直した（[#2027](https://github.com/bamiyanapp/dev-standards/pull/2027)）。上限と比べて止める処理は、同じである


## 制限

- 待機した分の拾い直しは、`BOT_TOKEN`があるリポジトリだけで動く。無いときは、手で付け直す
- 一度に待機できる数に、上限はない
- 日次の件数は、リポジトリのイベントを、本日の開始までさかのぼって数える（最大1000件）
- Claudeのトークンは、workflowファイルをpushできない。差分をパッチで残す（[扱い方](../claude-auto-pickup-workflow-issues.md)）
- CIの失敗を自動で直すのは、PR1本につき2回までである。見届けのworkflowが無いリポジトリでは、直さない
