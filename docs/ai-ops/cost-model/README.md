# 費用とモデルの選定

[AIエージェント運用](../README.md)の小分類である。
Claudeの費用を減らす取り組みと、定型の作業を軽量LLM（ローカルLLM）へ回す仕組みの文書を置く。

## 費用を減らす

- [`token-reduction-ideas.md`](token-reduction-ideas.md): Claudeのトークンを減らす案（A〜H）の一覧。実装済み・測ってから・見送りの状況と、やらないと決めたもの
- [`claude-batch-cost-experiment.md`](claude-batch-cost-experiment.md): バッチの呼び出し回数と利用費を抑える実験。計測と比較、手動停止、追跡の仕方

## 軽量LLM

- [`local-llm-in-auto-pickup.md`](local-llm-in-auto-pickup.md): 入口。自動着手の中で、一部のイシューを先に軽量LLMへ回す全体の流れと、詳細へのリンク
- [`local-llm-issues.md`](local-llm-issues.md): 軽量LLMで先に試すイシューに付けるラベル（`local-llm-ok`）と、付ける条件・本文の書き方・候補の洗い出し・大きなイシューからの切り出し
- [`local-llm-shadow.md`](local-llm-shadow.md): 仕組み（カスケード方式）、対象外と変更禁止、モデルと上限、シャドーモードの指標と本投入の判断（#2402）
- [`local-llm-runner.md`](local-llm-runner.md): 軽量LLMの実行器（1件を通しで動かす）と、失敗時にSonnetへ渡す引き継ぎデータ
- [`local-llm-success.md`](local-llm-success.md): 軽量LLMの成功の判定。重複追加・無関係な変更・実質差分なしを弾き、PR作成の直前に再確認する（#2684）
- [`local-llm-ci-repair.md`](local-llm-ci-repair.md): 軽量LLMのPRでCIが失敗したとき、軽量LLM自身が10回まで直し、直せなければClaudeへ渡す仕組み
- [`local-llm-budget.md`](local-llm-budget.md): 軽量LLMの出力予算。文脈量・出力上限・時間上限の決め方と、打ち切り・時間切れの分離記録（#2682）
- [`local-llm-compare.md`](local-llm-compare.md): 軽量LLMのモデル・量子化・生成設定を同じケースで比べる条件・結果表・採用判定（#2683）
- [`local-llm-ledger.md`](local-llm-ledger.md): 軽量LLMの結果の台帳と、実測・推定を分けた純削減量の集計（#2681）
