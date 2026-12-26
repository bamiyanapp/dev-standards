# reusable workflow 導入・入力リファレンス（11 / 23）

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_eslint_rules_check` | 参照側のESLint設定が、規約の必須ルールをerror重要度で有効にしているかを検査する（`eslint-rules-check` job。`self_ref`も必要） | `false` |
| `eslint_rules_check_mode` | `warn`は警告のみ、`fail`は不足があれば失敗にする | `warn` |
| `enable_email_scan` | PR差分の追加行に実在のメールアドレスらしき文字列が無いかを検知する（`secret-scan` job内。`enable_secret_scan`と`self_ref`も必要） | `false` |
