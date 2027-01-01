# 依存更新Risk判定：Renovateの判断ロジック（9 / 9）

## merge gateとの連携（`enable_dependency_risk_gating`）

適用リスク（risk_level、Low/Medium/High）がHighのPRでは、`merge` jobによる自動マージを行わない。この仕様は[bamiyanapp/dev-standards#647](https://github.com/bamiyanapp/dev-standards/issues/647)「Phase 2」Task 3による。対象をHighのみへ縮小した経緯は[#685](https://github.com/bamiyanapp/dev-standards/issues/685)を参照。

判定の順序と、止まったあとの扱いは、[自動マージの判定](../../../ai-ops/automerge/auto-merge-decision/README.md#条件ごとの扱い)の図1と表を見る。ここでは、Highでも止めない救済の条件だけを書く。

- `vulnerability_only_high`による救済は、放置（維持リスクHigh）の方が危険な場合に限る（[#690](https://github.com/bamiyanapp/dev-standards/issues/690)）。新旧どちらを選ぶかという比較が成り立たないmajor update・CI失敗・supply chain異常が理由のHighは対象外（[#700](https://github.com/bamiyanapp/dev-standards/issues/700)）。ブラスト半径はMedium止まりのためHighの理由にはならない（[#1040](https://github.com/bamiyanapp/dev-standards/issues/1040)）
- 上の救済に当たるPRにも、`risk: high`ラベルは付く。そのため、[自動マージ方針](../../../ai-ops/automerge/auto-merge-decision/README.md#条件ごとの扱い)が、`merge` jobの自動マージを止め、人の確認を残す（[#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)）
- `risk:`ラベル（`risk: high`・`risk: medium`・`risk: urgent to merge`）は、判定のたびに、最新の結果へ付け替える。古い判定のラベルは、外れる（[#2284](https://github.com/bamiyanapp/dev-standards/issues/2284)）。判定の結果が読めなかった軸は、前のラベルに触らない。`risk:`で始まらないラベルにも触らない。実装は`.github/actions/lib/riskLabels.js`である
- 人やClaudeが手で付けた`risk: high`は、判定がLow・Mediumでも外さない。依存更新でないPRでも、人の確認を残すためである（[#2633](https://github.com/bamiyanapp/dev-standards/issues/2633)）。外すのは、判定（`github-actions[bot]`）が付けたと確かめられるときだけである。別のworkflowが`GITHUB_TOKEN`で付けた`risk: high`は、区別できないため、外れる
- `enable_dependency_risk_summary`と`enable_dependency_risk_gating`は既定で有効である（#2652）。summaryが`false`でもgatingが有効なら、summaryを補完してrisk_level・stale_risk_levelを生成する。片方だけの指定は警告する。対象の変更が無い場合や`self_ref`未指定の場合は、失敗にせず警告してスキップする。`enable_dependency_risk_auto_close`は既定`false`のままである


## 適用リスクHigh・維持リスクLowのPRの自動クローズ（`enable_dependency_risk_auto_close`）

適用リスクHigh・維持リスクLow（このPRを適用するのは危険だが、適用せず現行バージョンに留まるのは安全）の組み合わせを考える。この場合、人間が確認するまでもなく「適用しない」が明確な結論である（[#746](https://github.com/bamiyanapp/dev-standards/issues/746)）。`enable_dependency_risk_auto_close`が`true`の場合、この組み合わせを検知したPRへ理由をコメントした上で自動的にクローズする（マージはしない）。

- 誤って人間作成のPRを自動クローズしてしまう事故を避けるため、PR作成者がbotアカウント（GitHub APIの`user.type === 'Bot'`、Renovate等）の場合のみ対象とする
- 判定が誤っていると思われる場合は、クローズされたPRを再オープンすれば従来どおり扱われる（再クローズする仕組みは無い）
- 本機能は`enable_dependency_risk_gating`（merge gateとの連携）とは独立している。gatingを無効化していても、auto_closeが有効であればこの組み合わせのPRはクローズされる


## プロダクト側（karuta等）での利用（issue #746 Phase 2b）

`chore(deps): update bamiyanapp/dev-standards action to vX.Y.Z`等、dev-standards自身への参照を更新するPRを考える。このPRでは`dependency-risk-summary` jobが`scripts/dependency-risk-history-lookup.js`を実行する。これはdev-standards自身が[`dependency-risk-judgment-periodic-scans.md`](../dependency-risk-judgment-periodic-scans/README.md)で生成する判定履歴を読み出す側の処理である。

- このスクリプトは新ref（タグ）時点の`docs/generated/dependency-risk-history.json`を`raw.githubusercontent.com`経由で取得する
- 旧refより新しくかつ新ref以下のバージョン（複数バージョンを一度に飛び越える更新PRも含む）に該当する履歴エントリを絞り込む
- 絞り込んだ結果をRisk Summaryコメントへ「dev-standards側で既に評価済みのRisk」セクションとして追記する。dev-standards自身が自らのリリース時点で下した判定結果を、プロダクト側でゼロから再評価する重複作業を避けるのが目的
- ネットワーク呼び出しを伴うため、このステップは`continue-on-error`にしている。履歴ファイルが存在しない場合（本機能導入前の古いタグ等）や取得に失敗した場合は、セクション自体を省略する安全側の動作とする
- dev-standards自身への参照更新を含まないPRでは、このステップは何も出力しない
