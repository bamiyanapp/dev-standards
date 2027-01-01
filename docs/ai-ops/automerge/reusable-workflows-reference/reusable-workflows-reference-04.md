# reusable workflow 導入・入力リファレンス（4 / 22）

## `self_ref`の手渡しは不要である（参照中の版の自動特定）

各`reusable-*.yml`は、dev-standards自身のスクリプト・複合actionをチェックアウトする。
その際、参照中の版を`job.workflow_sha`から自動で特定する（issue #2645・#2651）。呼び出し側の`with:`に`self_ref:`を書く必要はない。`uses:`のタグを更新すれば、チェックアウトする版も自動でそろう。

`self_ref`入力を持つすべてのworkflowに共通する。各workflowの入力表と説明には、改めて書かない。

互換のため、`self_ref`入力自体は残している（型は文字列、既定は空）。明示した場合は、その値を優先して使う。ただし非推奨であり、実行時に警告が出る。既存の呼び出し側は、`with:`から`self_ref:`の行を外すこと。外しても、参照中の版で動く。

以前は、`uses:`行と同じ値を`self_ref:`へ手渡しする必要があった。
Renovateの`github-actions`マネージャーは`uses:`行のみを追跡する。
そのため、`self_ref:`だけが古いまま取り残される事故が繰り返し起きた（karuta#1924・#2001・#2040、issue #1316）。自動特定により、この事故の入口自体が無くなる。

残っている`self_ref:`のずれは、`enable_standards_check: true`のstandards-checkジョブが引き続き検知する（issue #1459）。

- 検証対象は、呼び出し元の`.github/workflows/`全体である。
- `uses:`の`reusable-*.yml@<ref>`と、残っている`self_ref:`が、1種類のバージョンに揃っているかを見る。
- コメント行の記述は無視する。
- 失敗時のメッセージには、ファイル名・種別（`uses`・`self_ref`）・各バージョンが出る。
- 実行するスクリプトは`dev-standards/scripts/check-dev-standards-refs.js`である。標準モジュールだけで動くため、参照側にactionlintの依存は要らない。

共有プリセット（`default.json`）の`self_ref`検知・束ね方は、残っている手渡しを移行期間中もそろえるためのものである。新規導入では、`self_ref:`を書かない。
