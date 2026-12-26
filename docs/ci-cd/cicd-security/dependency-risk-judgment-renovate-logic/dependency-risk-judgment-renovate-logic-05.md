# 依存更新Risk判定：Renovateの判断ロジック（5 / 9）

## deprecated（サポート終了）検知（[#945](https://github.com/bamiyanapp/dev-standards/issues/945)）

CVE/CVSS/KEV/EPSSは「既知の脆弱性が公表されているか」を見る指標である。aws-sdk（v2系）のようにメンテナンスモード・サポート終了（EOL）となり、今後の脆弱性の修正が出なくなったパッケージがある。このようなパッケージは、CVEが公表されない限り検知できない（karuta#1656・#1658の調査で判明）。npm registryの各バージョンレスポンス（`GET /{name}`）が持つ`deprecated`フィールドを見ることで、この状態を機械的に検知する。この検知は`scripts/dependency-deprecation-info.js`が担う。

- 旧バージョン（更新前、現行バージョン）がdeprecatedの場合: 維持リスク（`classifyStaleRisk()`）をKEVと同様にhighへ昇格する。サポート終了したバージョンに留まり続けること自体が危険であるため
- 新バージョン（更新後）がdeprecatedの場合: 適用リスク（`classifyRisk()`）はエスカレーションしない。deprecatedはパッケージの運用状態を示すのみで、PRの内容自体が危険であることを意味しないため。Risk Summary上のreasonにのみ表示し、自動マージはブロックしない

**既知の限界（[#969](https://github.com/bamiyanapp/dev-standards/issues/969)で対応）**: 上記はいずれも更新PR（`package-lock.json`の変更）が存在する場合にのみ動作する。aws-sdk（v2系）のように後継バージョン自体が存在しないまま非推奨化されたパッケージは、Renovateが更新PRを作らないため一度も評価されない。この限界は[`dependency-risk-judgment-periodic-scans.md`](../dependency-risk-judgment-periodic-scans/README.md)の定期スキャンで別途補う。


## 放置検知（[#1076](https://github.com/bamiyanapp/dev-standards/issues/1076)）

サポートが脆弱・利用者が少ないマイナーなパッケージの場合、メンテナが明示的にdeprecated化しないまま単に更新が止まっている状態がある。この場合、脆弱性が見つかってもCVEとして報告されず、修正版も出ないまま放置されるリスクがあるが、deprecated検知（上記）・CVE/KEV検知のいずれにも引っかからない。

npm registryの各パッケージレスポンス（`GET /{name}`）は`time.modified`（そのパッケージの最新バージョンが公開された日時）を持つ。これを見て、直近2年間（既定値）新バージョンが一度も公開されていないパッケージを機械的に検知する（`scripts/dependency-staleness-info.js`）。現行バージョン（旧バージョン）のみを対象にする（維持リスクの判定に使うため）。

これは、メンテナによる明示的な意思表示ではなく単に更新が無いという事実のみであり、deprecated検知より弱い信号として扱う。このため、維持リスクへの昇格は**low→mediumのみ**に限定する（下記「維持リスク判定マトリクス」参照）。放置の事実はあっても脆弱性の深刻度自体は不明なため、highへの昇格はCVE/KEV・deprecated検知のみを根拠とする既存設計を維持する。

`dependency-update-info.js`の`diffPackageLocks()`は、各変更に`production`フィールド（`!lockEntry.dev`）を付与する。放置検知・Scorecard確認は`production: false`（devDependency経由のみで到達し、本番コードに含まれないパッケージ）を対象外にする（issue #1156）。ビルド・テスト・リリース作業にのみ使うパッケージが古くなっていても実害が無く、対象に含めると本番コードの依存（`dependencies`経由）が埋もれるためである。CVE/KEV検知（既知の脆弱性）は`production`フィールドの影響を受けず、direct/transitiveを問わず全件を対象とする従来の挙動を維持する。


## OpenSSF Scorecardによる質的評価（[#1077](https://github.com/bamiyanapp/dev-standards/issues/1077)）

放置検知（上記）は「更新が止まっているか」という一次シグナルのみを見る。コントリビューター数・CI/テストの有無・ブランチ保護設定等、パッケージの質的なメンテナンス状態まで含めた評価には、[OpenSSF Scorecard](https://github.com/ossf/scorecard)のスコアを使う。

scorecard CLIを自前で実行する方式ではなく、認証不要の公開データセットAPIを使う。APIのURLは`https://api.securityscorecards.dev/projects/github.com/{owner}/{repo}`である。npm registryの`repository`フィールドからGitHubのowner/repoを特定する。これにより、Scorecardスコア（10点満点）を取得する（`scripts/dependency-scorecard-info.js`）。GitHub以外（GitLab等）のパッケージ、Scorecard未評価のプロジェクトは対象外とする。これらは判定不能として「不明」扱いし、昇格の根拠にしない。

スコアが閾値未満（既定3点、OpenSSF Scorecardの一般的な「懸念あり」水準）の場合は、放置検知と同様に扱う。すなわち、維持リスクへの昇格は**low→mediumのみ**に限定する。これは、質的評価が既知のCVE/KEV・deprecated検知と同じ確度を持たないためである。
