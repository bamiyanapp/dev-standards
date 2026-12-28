# 参照側リポジトリ一覧（3 / 3）

## 一覧の更新

新しい参照側リポジトリでdev-standardsの利用を開始した場合を考える。具体的には`git submodule add`・`reusable-ci.yml`/`reusable-cd.yml`の呼び出しである。この一覧に追記する。既知のリポジトリが参照をやめた場合は削除する（削除の判断がつかない場合は残したまま「参照終了・要確認」等の注記を添える）。


## startup_failureの定期検知

`.github/workflows/consumer-ci-health.yml`が、この一覧の全リポジトリを毎日調べる（#1546）。
直近7日のrunのうち、`startup_failure`のものを探す。
壊れたworkflow自身は、1件も起動しないため、自分では検知できない。
一覧は、この表から機械的に読む。二重管理はしない。

1件でもあれば、dev-standardsのIssueを1つ作る。同じタイトルのopenなIssueがあれば、本文を更新する。
検知されなくなれば、自動でクローズする。結果は、Job Summaryにも出る。
リポジトリ設定と、必須チェックの警告は、別のIssueに載せる（下の節・#2461）。警告だけで、このIssueは開かない。

読めないリポジトリは、失敗させない。「読めなかった」と、表とIssueへ明記する。
これは、運用の安全網である。dev-standardsのIssueの完了条件にはしない（#1527）。


## 必須チェック名の不一致の定期検知

同じworkflow（`consumer-ci-health.yml`）が、ルールセットの必須チェック名と、実際に報告されたチェック名を突き合わせる（#2099）。
ジョブ名が変わったあとも旧名が必須のまま残ると、PRは「報告なし」で止まる（#2097）。次のどちらかなら、警告する。

- 既定ブランチの直近のCIでも、直近のマージ済みPRでも、報告されていない
- 開いているPR（更新の新しい順に5件まで）のCIが終わったのに、報告されていない。版上げのPRが止まっている間は、既定ブランチが旧名を報告し続けるため、こちらで気づく

警告は、リポジトリ設定の警告と同じ、別のIssue（「参照側のリポジトリ設定・必須チェックに警告がある」・情報）に載せる。startup_failureのIssueとは、分ける（#2461）。workflowは失敗させない。
取得できないリポジトリは、「取得できません」と書くだけにする。CIが実行中・承認待ち・取り消しのPRは、判定しない。
直し方は、[`dev-standards-adoption`](../../../../.claude/skills/dev-standards-adoption/SKILL.md) Skillの手順5を参照する。
古いブランチ保護（ルールセットではない設定）の必須チェックは、対象外である。


## 取り込み状況の定期検知

同じworkflow（`consumer-ci-health.yml`）の`consumer-adoption-health` jobが、毎日、調べる（#1600）。
対象は、この一覧の全リポジトリである（dev-standards自身を除く）。
見る項目は、2つである。

- Renovateの設定ファイルの有無と、共有プリセット（`github>bamiyanapp/dev-standards`）の継承
- `.github/workflows/`の、dev-standardsへの参照（`uses:`の`@タグ`と`self_ref`）の版と、最新との差

Renovateの設定が無い、または、最新から30版（マイナーバージョン）以上遅れていれば、dev-standardsのIssueを1つ作る（重要度`low`）。
検知されなくなれば、自動でクローズする。結果は、Job Summaryにも出る。

これは、気づくための情報である。取り込みは、各プロダクトの管理で、dev-standardsのIssueの完了条件にしない（#1527）。
submoduleの参照は、タグでなくコミットで固定されるため、見ない。
非公開のリポジトリは、このworkflowの権限では読めない。「読めなかった」と、表へ明記する。
