# reusable workflow 導入・入力リファレンス（5 / 22）

## `reusable-ci.yml`

参照側の `.github/workflows/ci.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。

`self_ref`は書かない（[参照中の版の自動特定](reusable-workflows-reference-04.md)）。

```yaml
uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0
with:
  # ...他の入力
```

以下、入力を機能ごとに章立てする。各表のセルは1文程度の要約とし、複数の観点（背景・経緯・デフォルト以外の挙動）を持つ入力は表の直後に箇条書きで補足する。


### テスト・ビルド対象

| 入力 | 説明 | デフォルト |
|---|---|---|
| `frontend_dir` | frontendパッケージのディレクトリ名（`packages`指定時は無視される） | `frontend` |
| `backend_dir` | backendパッケージのディレクトリ名（`packages`指定時は無視される） | `backend` |
| `packages` | frontend/backendの固定2パッケージ構成の代わりに、matrix構成でlint/test/buildするパッケージ一覧をJSON配列で指定する | `""`（`frontend_dir`・`backend_dir`の2つを対象にする） |
| `node_version` | frontend/backendのビルド・テストに使うNode.jsのバージョン。既定値は、サポート中の版へ追従する（#1621で、20から24へ変更。参照側は、明示することを推奨する） | `24` |
| `workspaces` | npm workspaces構成（ルート直下に単一のpackage-lock.jsonのみ）かどうか。`false`でも、ルートの`package.json`に`workspaces`があれば自動判定する（#2655） | `false` |
| `enable_e2e_test` | frontendのE2Eテスト（Playwright）ジョブを実行するかどうか | `false` |

- `packages`: 例 `[{"dir":"frontend","build":true},{"dir":"backend"}]`。各要素は`dir`のみ必須、`build`・`node_version`・`coverage_threshold`は省略可。どの構成でも、`package-test`ジョブがmatrixで実行する。空の場合は、`frontend_dir`・`backend_dir`を、この形に変換する
- `workspaces`: `true`の場合、依存インストールをリポジトリルートで行う。未指定でも、ルートの`package.json`の`workspaces`から自動判定する（#2655）
- `enable_e2e_test`: 実行する場合、`frontend_dir`配下に`test:e2e`スクリプトが必要

### カバレッジ閾値

| 入力 | 説明 | デフォルト |
|---|---|---|
| `coverage_threshold` | ユニットテストカバレッジ閾値（%） | `0` |
| `e2e_coverage_threshold` | `frontend-e2e-test`のE2EテストJSカバレッジ閾値（%） | `0` |
| `e2e_coverage_metrics` | `e2e_coverage_threshold`のゲート判定対象指標（カンマ区切り、例: `"statements,functions,lines"`） | `""`（lines/statements/functions/branchesの全4種） |

- いずれも**開発共通標準の目標値は80%以上**。新規導入時は実測値が無いため0から開始してよい。ただし、その値のまま据え置かずテストケースを追加して段階的に80%へ近づける（詳細は[`cicd-pipeline-specification.md`](../../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)参照）
- `coverage_threshold`: 0以下（既定）の場合、`vitest run --coverage`に`--coverage.reporter=json-summary`を追加する。これにより`coverage/coverage-summary.json`を生成する。ただし`.github/actions/check-coverage-threshold`による閾値判定・Job Summaryへの表示ステップ自体はスキップする。0より大きい値を指定するとこのステップが実行される。`packages`のmatrix構成では各要素の`coverage_threshold`で上書きできる。この入力はJS向けである。Pythonでは`pytest --cov=<パッケージ> --cov-fail-under=<値>`を使う（書き方は[`python-coverage-threshold-pattern.md`](../../../ci-cd/test-quality/python-coverage-threshold-pattern.md)参照）
- `e2e_coverage_threshold`: `coverage_threshold`と同じ`check-coverage-threshold`複合アクションを使う。対象はPlaywright（monocart-reporter）が出力するE2E実行時のカバレッジである。これは`coverage_threshold`（ユニットテストカバレッジ）とは独立している（[bamiyanapp/karuta#576](https://github.com/bamiyanapp/karuta/issues/576)、[bamiyanapp/dev-standards#422](https://github.com/bamiyanapp/dev-standards/issues/422)）
