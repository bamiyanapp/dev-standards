# 費用とモデルの選定

[AIエージェント運用](../README.md)の小分類である。
バッチの呼び出し回数と利用費を抑える実験は、自動着手の小分類にある。
こちらは、その次の候補として、モデル側の選定と下請けの仕組みを置く。
自動着手の側から読む、軽量LLMの全体の流れは、[`local-llm-in-auto-pickup.md`](../auto-pickup/local-llm-in-auto-pickup.md)にある。

- [`token-reduction-ideas.md`](token-reduction-ideas.md): Claudeのトークンを減らす案（A〜H）の一覧。実装済み・測ってから・見送りの状況と、やらないと決めたもの。
- [`local-llm-shadow.md`](local-llm-shadow.md): GitHub Actions上の軽量LLMで定型タスクを先に試し、失敗時だけClaudeへ回す仕組み。シャドーモードの指標と本投入の判断（#2402）
- [`local-llm-runner.md`](local-llm-runner.md): 軽量LLMの実行器（1件を通しで動かす）と、失敗時にSonnetへ渡す引き継ぎデータ。Claudeはまだ呼ばない。
- [`local-llm-ledger.md`](local-llm-ledger.md): 軽量LLMの結果の台帳と、実測・推定を分けた純削減量の集計（#2681）。
- [`local-llm-issues.md`](local-llm-issues.md): 軽量LLMで先に試すイシューに付けるラベル（`local-llm-ok`）と、付ける条件・本文の書き方・候補の洗い出し。
- [`local-llm-ci-repair.md`](local-llm-ci-repair.md): 軽量LLMのPRでCIが失敗したとき、軽量LLM自身が10回まで直し、直せなければClaudeへ渡す仕組み。
- [`local-llm-compare.md`](local-llm-compare.md): 軽量LLMのモデル・量子化・生成設定を同じケースで比べる条件・結果表・採用判定（#2683）。
- [`local-llm-budget.md`](local-llm-budget.md): 軽量LLMの出力予算。文脈量・出力上限・時間上限の決め方と、打ち切り・時間切れの分離記録（#2682）。
- [`local-llm-success.md`](local-llm-success.md): 軽量LLMの成功の判定。重複追加・無関係な変更・実質差分なしを弾き、PR作成の直前に再確認する（#2684）。
