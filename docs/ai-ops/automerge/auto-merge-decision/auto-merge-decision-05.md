# 自動マージとレビュー要否の判定（5 / 5）

## dev-standards自身の設定

2026-12-25に確認した。

| 項目 | 状態 |
| --- | --- |
| 自動マージの判定（#1870）・テスト失敗の集約（#1919の案A） | 適用済み |
| 認証・認可の変更で止める（#2180） | 適用済み。大文字で始まる名前・`oauth`・`authorize`の漏れは、#2201で直した |
| 許可リスト | `bamiyanapp`・`renovate[bot]`・`github-actions[bot]`・`claude[bot]` |
| 許可リストへの`claude[bot]`の追加（#2180） | 適用済み。自動着手のPRは、CIが成功すると、自動でマージされる。`risk: high`・workflow・インフラ・認証の変更は、人の確認を残す |
| 適用リスクの判定（summary・gating・auto_close） | すべて有効 |
| コードオーナーの承認 | 必須。対象は[`.github/CODEOWNERS`](../../../../.github/CODEOWNERS)のパス |
| 承認の必須人数 | 0人 |
| ルールセットの必須チェック | 指定なし。`merge` jobは、自分で`チェックの集約`を確かめる |
| 承認後のマージ | 導入済み（`merge-on-approval.yml`） |


## 実装の場所

判定を変えるときは、本書の表と図も直す。

| 判定 | 場所 |
| --- | --- |
| 図1の順序 | `.github/workflows/reusable-ci.yml`の`checks-gate`・`merge` job |
| ラベル・作成者・変更パス | `.github/actions/lib/autoMergePolicy.js` |
| workflowの差分の読み取り | `.github/actions/lib/workflowDiff.js`（版の数字の判定と共通） |
| workflowの変更の型の判定 | `.github/actions/lib/workflowChangePolicy.js` |
| コードスキャン | `.github/actions/lib/codeScanningGate.js` |
| 承認待ちの見分け方 | `.github/actions/lib/mergePrWithRetry.js`（`merge` jobには、同じ処理を複製している） |
| 図2 | `.github/actions/lib/mergeOnApproval.js` |
| 図3 | `default.json` |
