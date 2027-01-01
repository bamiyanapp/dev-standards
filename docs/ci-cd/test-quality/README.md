# テスト・コード品質

[CI/CD・品質](../README.md)の小分類である。

## テストの設計

- [`test-strategy/`](test-strategy/README.md): テスト戦略と、CIのテストジョブの対応。構成ごとの動くジョブ・スキップされる条件（`packages`指定時の`package-test`など）。E2Eでのアニメーションの待ち方
- [`e2e-concurrency-pattern.md`](e2e-concurrency-pattern.md): 本番APIを叩くE2Eが同時に動く数を、リポジトリ全体で抑えるパターン（Lambdaの呼び出しの拒否対策）
- [`e2e-coverage-pattern/`](e2e-coverage-pattern/README.md): PlaywrightのE2Eテストのカバレッジ収集パターン（`monocart-reporter`）
- [`python-coverage-threshold-pattern.md`](python-coverage-threshold-pattern.md): Pythonのカバレッジ閾値を、参照側のCIで判定する書き方（`pytest --cov-fail-under`。#1934）
- [`symlink-shared-commonjs.md`](symlink-shared-commonjs.md): symlink共有のCommonJSを、`--preserve-symlinks`環境で使うときの注意（#1297）
- [`consumer-repositories/`](consumer-repositories/README.md): 参照側リポジトリの登録簿

## 品質と予算

- [`code-quality-conventions/`](code-quality-conventions/README.md): lintルール規約（複雑度チェック・sonarjs等）
- [`eslint-shared-config/`](eslint-shared-config/README.md): ESLintの共有設定（sonarjs・必須ルール）を参照側で読み込む手順と、dev-standards自身の検査（#2106）
- [`production-data-cleanup-pattern.md`](production-data-cleanup-pattern.md): 本番データの後片付けを、数えるだけから始める一時workflowパターン（件数の記録・期待件数の照合・0件の確認）
- [`sandboxed-agent-production-data-pattern.md`](sandboxed-agent-production-data-pattern.md): 実認証情報の無いサンドボックスからの本番データ調査・修正
- [`cicd-pipeline-specification-history/`](cicd-pipeline-specification-history/README.md): CI/CD仕様の過去の失敗・教訓・検証経緯（#1107）
- [CIの所要時間の予算](ci-budget.md)
- [Pythonの標準](python-standard.md)
- [カバレッジの閾値と契約テスト](coverage-contract.md)
