# バッチの呼び出し回数と利用費を抑える実験（#2397）

自動着手とCI失敗の自動修正は、Claudeの呼び出し回数と利用費が多い。
まず開発共通プロジェクト（dev-standards）で小さく試し、効果があれば他へ適用する。
環境は現状通りGitHub Actionsを使う。この実験ではローカルLLMは使わない。

## 実験前の実績（比較の基準）

2026-12-24昼〜25朝の約19.5時間で、自動着手は約162回開始した。
合計の実行時間は約18.7時間、平均は約8分だった。
API換算の中央見積もりは約480ドルだった（当時はOpus既定）。
現行の既定はSonnet（`claude-sonnet-5-6`）である。
着手はターン上限100・45分・1日100件、修正はターン上限60・30分である。

## 実験の設定（dev-standardsのみ）

呼び出し側で上限を半分にし、1日の件数を5件までに絞る。月200ドルの個人上限に収めるためである（#2699）。

| 対象 | モデル | ターン上限 | 時間上限 | 1日の上限 |
|---|---|---:|---:|---:|
| 自動着手 | Sonnet明示 | 50 | 30分 | 5件 |
| CI失敗修正 | Sonnet明示 | 30 | 15分 | 合算5件 |
| 拾い直し | — | — | — | 5件 |

設定は、呼び出し側のworkflow（`claude-pickup.yml`・`claude-pr-watch.yml`・`claude-repick.yml`）へ適用済みである。
適用のPRがマージされるまで、記録イシュー（#2285）の手動停止で自動バッチを止めておく。
月を跨いでも自動では再開しない。再開は #2285 を閉じることで行う。
再開してから、1週間または着手20件の実測で、効果を判断する。

## 計測と比較

実行ごとに `scripts/claude-usage.js` が利用量をJob Summaryへ書く。
呼び出し回数、ターン数、利用費、モデル別トークンを記録する。
表の前に、1行で「利用状況: 12ターン / 3分20秒 / 約 $0.45 / モデル名」を出す（#2445）。
費用は、結果の記録にある目安であり、請求の額とは一致しない。
目印のJSON（`claude-usage:`）を集めれば、実験の前後で比較できる。

```bash
node scripts/claude-usage.js summarize <execution_file> 着手
node scripts/claude-usage.js compare <前.json> <後.json>
```

軽量LLMの台帳（#2501のコメント）との突き合わせは、[実行器の文書](local-llm-runner.md)の
「#2397の計測との突き合わせ」にある（#2681）。
目印JSONを集め、ラベルを種別にそろえて基準分布として渡すと、台帳に回避量と純削減量の推定範囲が出る。
未測定の値は0として集計せず、実測と推定は分けて表示する。

期間は1週間または着手20件までとする。
指標はPR作成率、CI一発成功率、`needs-human`率である。
あわせて、1件あたりの呼び出し回数と利用費を見る。
成功率が大きく落ちず、利用費が下がれば、他プロジェクトへ適用する。
切り戻しは、呼び出し側の上書き行を消すだけである。

## 次の候補

トークンを減らす案の全体は、[一覧](token-reduction-ideas.md)にある。

- ラベルでモデルと上限を階層化する（難所だけOpus、定型は上限を下げる）。
- 読み込む文脈（CLAUDE.md・スキル）を、必要な分だけに絞る。
- 失敗したSonnet実行を、Opusで1回だけ再着手する。
- 軽量LLMで定型タスクを先に試す（#2402、[`local-llm-shadow.md`](local-llm-shadow.md)）。

関連: [`claude-auto-pickup-breaker.md`](../auto-pickup/claude-auto-pickup-breaker.md)・[`claude-auto-pickup/README.md`](../auto-pickup/claude-auto-pickup/README.md)

## 追跡の仕方

この仕組みの経緯は、次の場所をたどれば追える。

| 何を | どこに |
|---|---|
| 実験の目的・完了条件・判断 | Issue #2397 |
| 自動バッチの停止と再開 | 記録Issue #2285（手動停止。閉じると再開） |
| 実験設定 | `.github/workflows/claude-pickup.yml`・`claude-pr-watch.yml`・`claude-repick.yml` の `with:` |
| 実行ごとの利用量 | 各実行のJob Summaryの表と目印JSON（`claude-usage:`） |
| 集計と比較の道具 | `scripts/claude-usage.js`（`summarize`・`compare`） |
| 手動停止の判定 | `scripts/claude-breaker.js`（状態の目印の `"hold":true`） |

判断の記録は Issue #2397 のコメントに残す。
記録する項目は、期間、着手件数、PR作成率、CI一発成功率である。
あわせて、`needs-human`率と、1件あたりの呼び出し回数・利用費を書く。
実験前（基準）と実験後の数値を並べ、他へ適用するかの結論を明記する。
適用する場合は、適用先のイシュー番号を #2397 からたどれるようにする。
