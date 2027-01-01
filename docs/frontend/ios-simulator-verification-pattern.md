# iOSシミュレーター検証の標準パターン

iOSシミュレーターで、Webアプリの起動と主要な操作を、確かめる方法の標準である。
実行の頻度・対象OS・結果の残し方を決める。
karuta #2294 の検討（2026-12-31）が出どころである。

数値（実行時間・消費量）は、この文書に書かない。
karuta #2294 の検証で得た値を、あとで、下の「測定結果」の表へ足す。

## 位置づけ

- シミュレーターは、実機の代わりではない。実機でしか確かめられないものは、残る
- 端末ごとの差は、[端末・ブラウザ能力差マトリクス](device-capability-matrix-pattern.md)に、表で残す
- この検証は、「iOSのSafariで、起動して、主要な画面が出る」ことを、早く知るためである

## 実行頻度の標準

macOSのランナーは、消費の倍率が高い。PRごとには、回さない。

- **定期実行（週次等）と手動実行（`workflow_dispatch`）を、基本にする**
- 例外: iOS固有の分岐（Safari専用の処理・Web APIの有無の判定）を変えるPRだけ、`paths`で絞って、PRでも回してよい
- 実行時間は、測ってから決める。測り方は、下の「実行時間の測り方」に書く

## 対象OSの絞り方

2環境を基本にする。

| 環境 | 選び方 |
|---|---|
| 最低対応OS | プロダクトの対応表で、最も古いOSと決めたもの |
| 最新OS | ランナーに入っている、最新のOS |

- 間のOSは、回さない。問題が出たときに、追加する
- 使えるOSは、ランナーの`xcrun simctl list runtimes`で確かめる

## 確認の内容

1. シミュレーターを起動する
2. 対象のURLを、Safariで開く
3. 主要な画面が、表示されるかを確かめる
4. 画面を、スクリーンショットに残す

```yaml
name: ios-simulator-check
on:
  schedule:
    - cron: "0 3 * * 1"
  workflow_dispatch:
jobs:
  simulator:
    runs-on: macos-latest
    timeout-minutes: 30
    steps:
      - name: Measure start
        run: echo "START=$SECONDS" >> "$GITHUB_ENV"
      - name: Boot and open
        env:
          TARGET_URL: ${{ vars.SIMULATOR_TARGET_URL }}
        run: |
          xcrun simctl list runtimes
          DEVICE="$(xcrun simctl list devices available -j | jq -r '[.devices[][] | select(.name | startswith("iPhone"))][0].udid')"
          xcrun simctl boot "$DEVICE"
          xcrun simctl openurl "$DEVICE" "$TARGET_URL"
          sleep 15
          mkdir -p out
          xcrun simctl io "$DEVICE" screenshot out/home.png
      - name: Report
        run: |
          echo "所要時間: $((SECONDS - START)) 秒" | tee -a "$GITHUB_STEP_SUMMARY"
```

**この例は、macOSのランナーでは、動かして確かめていない。** 最初の実行で、手順を直す。
操作の確認（ボタンを押す等）は、シミュレーターのSafariでは、自動化の手段が限られる。まず、起動と表示の確認だけから始める。

## 実行時間の測り方

- jobの先頭と末尾で、`$SECONDS`を取り、差をJob Summaryへ出す（上の例）
- 数回の実行の、中央値を取る。1回の値で決めない
- 実行時間が、週次の枠に収まるかを見てから、頻度を決める

## 結果の残し方

結果は、スマホで見られる形にする。Playwrightのレポート（zip）は、使わない。

- スクリーンショットを、Job Summaryへ、画像として出す。公開の方式は、[E2Eスクリーンショットの報告](../ci-cd/cicd-security/cicd-pipeline-specification/cicd-pipeline-specification-03.md)と同じにする（`e2e-screenshots`ブランチへ公開し、画像のURLを埋め込む）
- macOSのjobから、この公開の方式を使う手順は、まだ確かめていない
- 失敗したときだけ、通知する

## 測定結果

karuta #2294 の検証で得た値を、次の表へ足す。値は、出どころのrunへのリンクをそえる。

| 環境 | 所要時間（中央値） | 消費量の目安 | 出どころ |
|---|---|---|---|
| 最低対応OS | （未測定） | （未測定） | |
| 最新OS | （未測定） | （未測定） | |

## workflowの変更の扱い

- workflowを変えるPRは、自動マージされない。人の確認で、マージする
- 自動着手が、workflowのpushを、権限不足で拒否されたときは、`.github/pending-workflow-patches/<番号>.patch`として残す
