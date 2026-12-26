# reusable workflow 導入・入力リファレンス（5 / 23）

## `reusable-ci.yml`

参照側の `.github/workflows/ci.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。

**`self_ref`は任意入力である**（`required: false`、デフォルト`""`。issue #1261）。指定する場合は`uses:`行で指定したタグ・ブランチ・コミットSHAと同じ値を、`with:`ブロックで明示的に渡す。`github.workflow_ref`等の動的解決では代替できない（詳細は[「reusable workflowへ破壊的変更を加える際の手順」](reusable-workflows-reference-03.md#reusable-workflowへ破壊的変更を加える際の手順)参照）。

**機能を有効化したのに`self_ref`が空の場合は、該当のstep・jobが失敗する**（issue #1460の案A）。以前は、警告付きでスキップされ、ジョブ全体が緑のまま、機能が一度も働かない事故が起きた。次の機能が対象である。

- `coverage_threshold`（ユニットテストのカバレッジ閾値の判定）
- E2Eカバレッジの表示と、スクリーンショットのベースライン比較
- `enable_mermaid_render`・`enable_lighthouse_ci`・`enable_dependency_risk_summary`
- `enable_email_scan`（メールアドレスの直書き検知）

通常のステップ失敗であり、`startup_failure`（0 jobで原因が見えない。#1220・#1231）とは異なる。PRのチェック一覧に、失敗したstepと原因が表示される。Job Summaryにも、警告ボックスが出る。Renovateの更新PRも、「`self_ref`を直す」という明確なシグナルで止まる。
直し方は、`uses:`のタグと同じ値を、`with:`の`self_ref`へ指定することである。機能を有効化していなければ、`self_ref`が空でも、何も起きない。


当初（issue #1220）は`required: true`としていた。しかしRenovate経由のバージョン更新PRは`uses:`行のタグ文字列のみを書き換え、`with:`ブロックへは追従できない。この前提を見落としていた。新規必須入力の追加を跨いでマージされた参照側リポジトリでは、CIが`startup_failure`で無警告・全停止する実害が複数リポジトリで発生した（issue #1231・#1232）。

`self_ref`を使う8箇所は、以下いずれかのオプション機能フラグでゲートされるステップ・ジョブに閉じている。

- `coverage_threshold`（カバレッジ閾値チェック）
- `enable_e2e_test`（E2Eスクリーンショット比較）
- `enable_mermaid_render`（mermaidレンダリング）
- `enable_lighthouse_ci`（Lighthouse CIの詳細サマリ）
- `enable_dependency_risk_summary`（依存更新Risk Summary）

そのためissue #1261で、未指定時は該当機能のみを`::warning::`付きでスキップする設計へ変更した。省略しても他の機能・ジョブには影響しない。ただし上記の機能を使う場合は指定を推奨する。

```yaml
uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0
with:
  self_ref: v1.0.0 # uses:のrefと同じ値にする（オプション機能を有効化するなら必須。空だと、該当のstep・jobが失敗する）
  # ...他の入力
```

以下、`self_ref`以外の入力を機能ごとに章立てする。各表のセルは1文程度の要約とし、複数の観点（背景・経緯・デフォルト以外の挙動）を持つ入力は表の直後に箇条書きで補足する。


### テスト・ビルド対象

| 入力 | 説明 | デフォルト |
|---|---|---|
| `frontend_dir` | frontendパッケージのディレクトリ名（`packages`指定時は無視される） | `frontend` |
| `backend_dir` | backendパッケージのディレクトリ名（`packages`指定時は無視される） | `backend` |
| `packages` | frontend/backendの固定2パッケージ構成の代わりに、matrix構成でlint/test/buildするパッケージ一覧をJSON配列で指定する | `""`（`frontend_dir`・`backend_dir`の2つを対象にする） |
| `node_version` | frontend/backendのビルド・テストに使うNode.jsのバージョン。既定値は、サポート中の版へ追従する（#1621で、20から24へ変更。参照側は、明示することを推奨する） | `24` |
| `workspaces` | npm workspaces構成（ルート直下に単一のpackage-lock.jsonのみ）かどうか | `false` |
| `enable_e2e_test` | frontendのE2Eテスト（Playwright）ジョブを実行するかどうか | `false` |

- `packages`: 例 `[{"dir":"frontend","build":true},{"dir":"backend"}]`。各要素は`dir`のみ必須、`build`・`node_version`・`coverage_threshold`は省略可。どの構成でも、`package-test`ジョブがmatrixで実行する。空の場合は、`frontend_dir`・`backend_dir`を、この形に変換する
- `workspaces`: `true`の場合、依存インストールをリポジトリルートで行う
- `enable_e2e_test`: 実行する場合、`frontend_dir`配下に`test:e2e`スクリプトが必要
