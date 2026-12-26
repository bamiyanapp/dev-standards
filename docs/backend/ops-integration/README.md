# 運用・外部連携

[バックエンド実装パターン](../README.md)の小分類である。

- [`daily-rate-limit-pattern.md`](daily-rate-limit-pattern.md): 日次利用回数の上限カウンタ（`shared/lambda/dailyRateLimit.js`）
- [`ops-alert-guide-pattern.md`](ops-alert-guide-pattern.md): 運用アラームの日本語通知パターン。原因・影響・対応に分けた通知と、AWSの英語の理由の日本語化（`shared/lambda/opsAlertNotifier.js`）
- [`line-login-liff-pattern.md`](line-login-liff-pattern.md): LINEログイン（LIFF）によるスタッフ・参加者認証パターン
- [`line-rich-menu-pattern.md`](line-rich-menu-pattern.md): LINEリッチメニューの冪等な登録パターン（`shared/lambda/lineRichMenu.js`）
- [`line-push-budget-pattern.md`](line-push-budget-pattern.md): LINEプッシュ配信の通数設計パターン。棚卸し・上限・最悪値の式・通数に入らない代替・管理者通知の間引き
- [`staff-setup-window-pattern.md`](staff-setup-window-pattern.md): 初期管理者の登録口を短時間だけ開く、時間制限付きスタッフ登録ウィンドウ
- [`traffic-source-measurement-pattern.md`](traffic-source-measurement-pattern.md): 個人と結びつけず集計だけで見る、流入経路計測パターン
- [`error-message-catalog-pattern.md`](error-message-catalog-pattern.md): エラーメッセージ一覧の文書パターン。出どころごとの表（ステータス・文言・原因・対応）と、文言の書き方・更新の手順
- [`ops-monitoring-pattern/`](ops-monitoring-pattern/README.md): 運用監視（サイレント障害検知）パターン。CloudWatch Alarm→SNS→運用監視専用LINE Bot（`shared/lambda/opsAlertNotifier.js`）。アプリ側で捕まえたエラーの管理者通知（`shared/lambda/adminAlertNotifier.js`）
- [`ops-health-check-pattern.md`](ops-health-check-pattern.md): 定期の健康チェックを作るパターン。全アラームの名前と状態の表示・0件と取得失敗の検知・疑似の異常による通知の確認
- [`ops-test-flag-pattern.md`](ops-test-flag-pattern.md): 本番でのテスト用フラグの外し忘れを検知するパターン。既定オフ・常時の表示・健康チェックとIssue通知・オンとオフ両方のE2E・切り替え手順
