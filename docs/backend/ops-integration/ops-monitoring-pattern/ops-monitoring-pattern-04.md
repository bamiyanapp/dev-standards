# 運用監視（サイレント障害検知）パターン（shared/lambda/opsAlertNotifier.js）（4 / 4）

## アプリ側で捕まえたエラーの管理者通知（`shared/lambda/adminAlertNotifier.js`）

CloudWatch Alarm 経由の監視とは別に、アプリ自身が例外を捕まえた時点で管理者へ知らせる部品である。machiasobi の backend・bot 複製を一般化した（issue #1832 候補17）。

- `createAdminNotifier({ repo, push, mailer, appName, gapSec, now })` が、`(kind, where)` を受け取る通知関数を返す
- 同じ種別・場所は既定で10分に1回まで（`repo.claimAlert(key, nowSec, gapSec)` で間隔を原子的に取る。DynamoDB の条件付き書き込み等で実装する）
- 経路は LINE push・メール・両方から、実行時の設定（`repo.getAlertSettings()`）で選べる。設定が無い・不正なときは LINE だけに倒す
- 通知先は実行時のDBにだけ保存し、リポジトリには置かない。本文には種別・場所・時刻だけを載せ、エラー本文や個人情報は載せない
- 通知の失敗や通知先の未登録で、本来の処理は止めない。経路ごとの失敗は、他の経路に影響しない
- LINE push とメール送信の実体は参照側から注入する（このファイルは npm パッケージを require しない）
