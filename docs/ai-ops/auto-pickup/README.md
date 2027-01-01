# イシューの自動着手

[AIエージェント運用](../README.md)の小分類である。
ラベル`ready-for-auto`を付けると、Claudeが着手してPRを作る仕組みの文書を置く。初めての人は、「仕組み」の先頭から読む。
小さな定型の作業は、ラベル`local-llm-ok`で、軽量LLMが先に試す。ラベルの全体は、[`labels.md`](labels.md)を読む。

## 仕組み

- [`claude-auto-pickup/`](claude-auto-pickup/README.md): ラベル`ready-for-auto`を付けると、Claude Codeが自動で着手し、PRまで作る仕組みと、状態ラベル・上限・待機分の拾い直し
- [`labels.md`](labels.md): 自動着手まわりのラベルの入口（着手フラグは2種類・全ラベルの意味と動き）
- [`issue-status-transitions.md`](issue-status-transitions.md): イシューのラベル（状態）の遷移を、1枚の状態遷移図と表で示す（だれが・いつ動かすか、併用の禁止、閉じ方）
- [`claude-auto-pickup-architecture.md`](claude-auto-pickup-architecture.md): イシュー自動消化の構成・ラベルの状態遷移・1件の着手の流れを、mermaid図で示す（構成図・状態遷移図・シーケンス図）
- [`claude-pr-watch.md`](claude-pr-watch.md): 自動着手のPRを、CIが正常になるまでセッションの外で見届け、失敗したらClaudeが直し、直せなければ`needs-human`に回す仕組み。判定の表と、参照側への入れ方

## 導入と依頼

- [`claude-auto-pickup-setup/`](claude-auto-pickup-setup/README.md): 自動着手と`@claude`応答を、参照側へ入れる手順（スマホで完結）と、日々の運用・困ったときの対処
- [`claude-auto-pickup-issue-writing.md`](claude-auto-pickup-issue-writing.md): 自動着手向けのイシューの書き方の型。見出しごとに書くこと、完了条件の書き方、決めて進めることと止まって聞くことの分け方（テンプレートつき）
- [`claude-auto-pickup-workflow-issues.md`](claude-auto-pickup-workflow-issues.md): workflowの変更を含むイシューを、自動着手へ渡すときの分担。差分をパッチで残し、あとから適用する流れと、順番の付け方
- [`claude-auto-pickup-missing-credentials.md`](claude-auto-pickup-missing-credentials.md): 自動着手が「認証情報がありません」で止まったときの確認手順。登録先と受け渡しの見方、値を出さずに有無だけを確かめる一時workflow、ラベルの付け直し（スマホで完結）

## 運用と復旧

- [`stop-resume-recover.md`](stop-resume-recover.md): 自動着手を、止める・再開する・復旧する手順の入口（やりたいことから、読む文書を選ぶ）
- [`claude-auto-pickup-breaker.md`](claude-auto-pickup-breaker.md): 基盤の失敗（利用枠・認証・障害）が連続3回続いたら、翌月まで自動処理を止める仕組み。手動停止・再開・止まった分の自動復旧
- [`needs-human-transition.md`](needs-human-transition.md): イシューを`needs-human`へ移す条件と、理由コメントの必須、決定節の扱い
- [`claude-auto-pickup-resume.md`](claude-auto-pickup-resume.md): `needs-human`で止まったイシューを、回答のコメントで再開する方法
- [`claude-timeline.md`](claude-timeline.md): 自動着手の、着手・PR作成・2回目以降のコミットの日時を、イシューのコメント1つで追えるようにする仕組みと、参照側への展開手順
- [`status-digest.md`](status-digest.md): 開いているPR・止まっているもの・返事待ち・候補の数・バッチの結果を、1日1回、固定の1イシューへまとめる仕組み
- [`operation-modes-flag-mode.md`](operation-modes-flag-mode.md): 運転モードの第3のモード「自動フラグ付けモード」（人が居ない間に、精査とフラグ付与だけを進める）と、協業での「進めて」の扱い、自動開発が止まっているときの動き。協業モードの詳細（調査の打ち切り、`ready-for-auto`を付ける前の確認）は、[`operation-modes-collaboration.md`](operation-modes-collaboration.md)にある
- [`close-without-verification-criteria.md`](close-without-verification-criteria.md): 結果確認を省略して閉じる場合の、証拠の基準（証拠の種類・省略してはいけない場合・根拠コメントの型）
