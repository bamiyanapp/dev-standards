# 運用監視（サイレント障害検知）パターン（shared/lambda/opsAlertNotifier.js）

バックエンド以外の実行環境（自宅Raspberry Pi等）が完全に停止・クラッシュした場合を考える。AWS側には一切ログもリクエストも残らないため、通常のエラーログ監視では気づけない（youtube-radar issue #122由来）。CloudWatch Alarmで「想定間隔以上、期待するリクエスト/イベントが発生していない」こと自体を異常として検知する。SNS経由でLambdaを起動する。運用監視専用のLINE Bot（各プロダクトのユーザー向け通知Botとは別に、全プロダクト共通で1つ新規開設したもの）へ通知する。

本文は長さのため、見出し単位で3件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 3：使い方](ops-monitoring-pattern-01.md)
- [2 / 3：導入時の確認事項（デプロイ側）](ops-monitoring-pattern-02.md)
- [3 / 3：通知先](ops-monitoring-pattern-03.md)
