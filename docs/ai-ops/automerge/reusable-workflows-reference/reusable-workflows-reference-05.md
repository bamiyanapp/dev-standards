# reusable workflow 導入・入力リファレンス（5 / 23）

## `reusable-ci.yml`

参照側の `.github/workflows/ci.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。

**`self_ref`の指定は不要である**（issue #2651）。dev-standards自身をチェックアウトする箇所は、参照中の版を`job.workflow_sha`から自動で特定する。オプション機能を有効化しても、`self_ref`を書く必要はない。
対象は、カバレッジ閾値・E2Eカバレッジ表示・mermaidレンダリングなどである。
Lighthouse CI・依存更新Risk Summary・メールアドレス検知・各種の静的検査も同じである。空指定で機能が無言にスキップされる経路は無い。

互換のため`self_ref`入力は残している。明示した場合はその値を優先するが、非推奨の警告が出る。既存の呼び出し側は、`with:`から`self_ref:`の行を外すこと。

```yaml
uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0
with:
  # self_refは書かない。参照中の版を自動で特定する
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
