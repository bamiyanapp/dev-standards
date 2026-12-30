# イシューの自動着手

[AIエージェント運用](../README.md)の小分類である。

## 自動着手の仕組み

- [`claude-auto-pickup/`](claude-auto-pickup/README.md): ラベル`ready-for-auto`を付けると、Claude Codeが自動で着手し、PRまで作る仕組みと、状態ラベル・上限・待機分の拾い直し
- [`claude-auto-pickup-setup/`](claude-auto-pickup-setup/README.md): 自動着手と`@claude`応答を、参照側へ入れる手順（スマホで完結）と、日々の運用・困ったときの対処
- [`claude-auto-pickup-missing-credentials.md`](claude-auto-pickup-missing-credentials.md): 自動着手が「認証情報がありません」で止まったときの確認手順。登録先と受け渡しの見方、値を出さずに有無だけを確かめる一時workflow、ラベルの付け直し（スマホで完結）
- [`claude-auto-pickup-issue-writing.md`](claude-auto-pickup-issue-writing.md): 自動着手向けのイシューの書き方の型。見出しごとに書くこと、完了条件の書き方、決めて進めることと止まって聞くことの分け方（テンプレートつき）
- [`claude-pr-watch.md`](claude-pr-watch.md): 自動着手のPRを、CIが正常になるまでセッションの外で見届け、失敗したらClaudeが直し、直せなければ`needs-human`に回す仕組み。判定の表と、参照側への入れ方
- [`status-digest.md`](status-digest.md): 開いているPR・止まっているもの・返事待ち・候補の数・バッチの結果を、1日1回、固定の1イシューへまとめる仕組み。
- [`claude-timeline.md`](claude-timeline.md): 自動着手の、着手・PR作成・2回目以降のコミットの日時を、イシューのコメント1つで追えるようにする仕組みと、参照側への展開手順
- [`claude-auto-pickup-architecture.md`](claude-auto-pickup-architecture.md): イシュー自動消化の構成・ラベルの状態遷移・1件の着手の流れを、mermaid図で示す（構成図・状態遷移図・シーケンス図）
- [`local-llm-in-auto-pickup.md`](local-llm-in-auto-pickup.md): 自動着手の中で、一部のイシューを先に軽量LLMへ回す仕組みの、全体の流れ。ラベル`local-llm-ok`から、PR・自動修復・Claudeへの引き継ぎまでの概要と、詳細へのリンク。

## 運用と復旧

- [`claude-auto-pickup-breaker.md`](claude-auto-pickup-breaker.md): 基盤の失敗（利用枠・認証・障害）が連続3回続いたら、翌月まで自動処理を止める仕組み。スマホでの再開の手順
- [`operation-modes-flag-mode.md`](operation-modes-flag-mode.md): 運転モードの第3のモード「自動フラグ付けモード」（人が居ない間に、精査とフラグ付与だけを進める）と、協業での「進めて」の扱い、自動開発が止まっているときの動き。
- [`claude-batch-cost-experiment.md`](claude-batch-cost-experiment.md): バッチの呼び出し回数と利用費を抑える実験。計測と比較、手動停止、追跡の仕方
- [`claude-auto-pickup-workflow-issues.md`](claude-auto-pickup-workflow-issues.md): workflowの変更を含むイシューを、自動着手へ渡すときの分担。差分をパッチで残し、あとから適用する流れと、順番の付け方
- [質問への回答で再開する](claude-auto-pickup-resume.md)
- [自動着手の運用管理](claude-auto-pickup-operations.md)
- [基盤の失敗からの自動復旧](claude-auto-pickup-recover.md)
