# 依存更新Risk判定：定期リスクチェック（3 / 4）

## 推奨するcron頻度と、導入状況（[#1369](https://github.com/bamiyanapp/dev-standards/issues/1369)）

定期スキャンは、再利用ワークフローが`workflow_call`のみのため、`schedule`トリガーを、呼び出し側が用意する。頻度は、検知までの許容ラグで決める。

| スキャン | 推奨の頻度 | 理由 |
|---|---|---|
| `reusable-dependency-full-scan.yml` | 毎日 | 新規CVEの公開から、検知までの遅れを、最大1日にする |
| `reusable-dependency-deprecation-scan.yml` | 週次 | deprecatedは、緊急性が低い。通知の量も抑える |
| `reusable-secret-full-scan.yml` | 週次 | 過去の履歴に残るシークレットの検知で、変化が遅い |
| `reusable-runtime-version-scan.yml` | 週次 | Lambdaのランタイムの期限は、数か月単位で変わる |
| `reusable-lambda-runtime-eol-scan.yml` | 週次 | サポート終了までの日数は、数か月単位で変わる。警告は、90日前から出す |

ランタイムの期限は、endoflife.dateのaws-lambdaから取る。載っている最新のNode.jsより新しいランタイム（例: AWSが公開した直後の`nodejs26.x`）は、期限の掲載待ちとして、問題なしにする（#1621）。載っている版の間にある、載っていないランタイムは、従来どおり、期限を確認できない警告にする。

- **cronの分は、0にしない**: GitHubのscheduleは、毎時0分に集中して遅れる。分をずらす（例: `17 21 * * *`）
- **UTCで書く**: `cron`は、UTCである。日本時間の朝に結果が届くよう、前日の夜（UTC）に動かす
- **複数のscheduleは、`github.event.schedule`で分ける**: 1つのworkflowに、頻度の違うcronを書く。各jobの`if:`で、動かすcronを指定する

dev-standards自身は、`periodic-scans.yml`で、3つのスキャンを動かしている。依存フル脆弱性スキャンは毎日、依存deprecatedスキャンとシークレット遡及スキャンは週次である。ランタイムのスキャンは、検査するエンドポイントが無いため、対象外である。


## dev-standards自身のリリースにおけるRisk判定履歴の生成（issue #746 Phase 2）

dev-standards自体の依存更新を考える。Renovate等によるPRがmainへマージされ、semantic-releaseが新バージョンをリリースする際のRisk判定結果を記録したい。各プロダクトリポジトリ（karuta等）が参照できるよう`docs/generated/dependency-risk-history.json`へ機械可読な形で残す。プロダクト側がこの履歴を読み出して利用する処理は[`dependency-risk-judgment-renovate-logic.md`](../dependency-risk-judgment-renovate-logic/README.md)「プロダクト側（karuta等）での利用」を参照する。

- `reusable-cd.yml`の`release` jobへステップを追加した。dev-standards自身（`github.repository == 'bamiyanapp/dev-standards'`）の場合のみ実行される
- このステップは前回リリースタグとの`package-lock.json`差分から判定材料を再計算する。判定材料とはupdate type・install script異常・メンテナ変化・CVE/CVSS/EPSS/KEVである。これらはPR作成時の`dependency-risk-summary` jobと同じ材料である
- 外部API呼び出し（OSV.dev・CISA KEV・npm registry）を含むため、一時的な障害でリリース自体を失敗させないようこのステップ全体を`continue-on-error`にする
- 計算結果は`scripts/append-dependency-risk-history.js`が`docs/generated/dependency-risk-history.json`へ追記する。この追記はリリースコミットへ含める
- このスクリプトはsemantic-releaseの`changelogPrepareCmd`から`${nextRelease.version}`付きで呼ばれる
- このスクリプトはどのような内部エラーが起きても必ず正常終了する。`changelogPrepareCmd`の失敗は`@semantic-release/git`によるコミット自体を止めてしまうため、安全側に倒す
- ファイルの形式: `{ version, date, riskLevel, riskReasons, staleRiskLevel, staleRiskReasons }`の配列。同一`version`への再追記は上書きする（リトライ時の重複防止）
- 初回リリース等、比較対象となる前回タグが存在しない場合は追記自体をスキップする
