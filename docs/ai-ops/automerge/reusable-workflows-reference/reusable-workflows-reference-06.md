# reusable workflow 導入・入力リファレンス（6 / 23）

### カバレッジ閾値

| 入力 | 説明 | デフォルト |
|---|---|---|
| `coverage_threshold` | ユニットテストカバレッジ閾値（%） | `0` |
| `e2e_coverage_threshold` | `frontend-e2e-test`のE2EテストJSカバレッジ閾値（%） | `0` |
| `e2e_coverage_metrics` | `e2e_coverage_threshold`のゲート判定対象指標（カンマ区切り、例: `"statements,functions,lines"`） | `""`（lines/statements/functions/branchesの全4種） |

- いずれも**開発共通標準の目標値は80%以上**。新規導入時は実測値が無いため0から開始してよい。ただし、その値のまま据え置かずテストケースを追加して段階的に80%へ近づける（詳細は[`cicd-pipeline-specification.md`](../../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)参照）
- `coverage_threshold`: 0以下（既定）の場合、`vitest run --coverage`に`--coverage.reporter=json-summary`を追加する。これにより`coverage/coverage-summary.json`を生成する。ただし`.github/actions/check-coverage-threshold`による閾値判定・Job Summaryへの表示ステップ自体はスキップする。0より大きい値を指定するとこのステップが実行される。`packages`のmatrix構成では各要素の`coverage_threshold`で上書きできる。この入力はJS向けである。Pythonでは`pytest --cov=<パッケージ> --cov-fail-under=<値>`を使う（書き方は[`python-coverage-threshold-pattern.md`](../../../ci-cd/test-quality/python-coverage-threshold-pattern.md)参照）
- `e2e_coverage_threshold`: `coverage_threshold`と同じ`check-coverage-threshold`複合アクションを使う。対象はPlaywright（monocart-reporter）が出力するE2E実行時のカバレッジである。これは`coverage_threshold`（ユニットテストカバレッジ）とは独立している（[bamiyanapp/karuta#576](https://github.com/bamiyanapp/karuta/issues/576)、[bamiyanapp/dev-standards#422](https://github.com/bamiyanapp/dev-standards/issues/422)）
