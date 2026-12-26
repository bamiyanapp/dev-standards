# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン（5 / 5）

## CI/CD連携（`reusable-ci.yml`）

[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)の機能を、このアーキテクチャ向けに以下の入力で有効化する。

| 入力 | 値の目安 | 理由 |
|---|---|---|
| `frontend_dir` / `backend_dir` | `frontend` / `backend` | 2ワークスペース構成であることを伝える |
| `workspaces` | `true` | 依存インストールをリポジトリルートで一括実行する |
| `enable_e2e_test` | `true` | Playwright E2E（実バックエンド直結）を実行する |
| `coverage_threshold` + `coverage_metrics` | 実測値をベースラインにしたラチェット方式 | `@vitest/coverage-v8`の`branches`指標はCI実行のたびに不安定になりやすいため、`statements,functions,lines`の3指標に限定するのが安定する |
| `e2e_coverage_threshold` | 同上 | PlaywrightのJSカバレッジ（`build.sourcemap: true`が前提）をユニットテストと同じゲートへ合流させる |
| `enable_duplication_check` + `duplication_threshold` | 実測値ベース | jscpdによるコード重複検知 |
| `enable_standards_check` | `true` | `sync-manifest.local.json`のsymlink整合性を検証する |
| `skip_verification_on_push` | `true`（up-to-date required + Squash merge運用の場合） | push-to-mainのツリーは直前のPRで検証済みのため、lint/test/buildの再実行を省略できる |

**実バックエンド直結のE2Eが外部要因（バックエンドのコールドスタート等）で既知のflakyになる場合**、キャッシュのウォームアップやCI側の自動リトライは一般に費用対効果が見合わないことが多い。該当箇所を`try/catch`で囲む。タイムアウト時に`test.skip(true, reason)`でそのテストのみskip扱いにする（テスト内容自体は60秒等の許容時間内に収まった実行では引き続き全て検証される）。この運用上の割り切りが有効な場合がある。


## ドキュメント自動生成（`serverless.yml`駆動）

`backend/serverless.yml`は環境変数・APIルート・DynamoDBテーブル定義等、プロダクトの構成情報を集約した単一の正（source of truth）である。これを手動でドキュメントへ転記すると、`serverless.yml`の変更に追従できず実態と乖離する（ドキュメントドリフト）。`serverless.yml`をパースしてMarkdownを自動生成し、`docs/generated/`へ出力する仕組みを設けると、この乖離を構造的に防げる。

- **共通ローダー**: `js-yaml`の`CORE_SCHEMA`にカスタムスキーマを追加する。CloudFormation組み込み関数（`!GetAtt`・`!Sub`・`!Ref`等）のタグを`{ "Fn::<Tag>": <値> }`として素通しするだけの最小限のものである。これを使ってパースする（値の解決は行わない。静的なルート・テーブル定義の抽出が目的のため）。`${self:custom.xxx}`変数参照は`custom`セクションの実値へ解決する
- **個別の生成スクリプト**: 共通ローダーが返したオブジェクトから、用途ごとに必要な情報だけを抽出する。環境変数の一覧・HTTP APIルート一覧・WebSocketルート一覧・DynamoDBテーブル定義（属性・キースキーマ・GSI・TTL）等をMarkdownへ整形する。テーブル形式が向くもの（環境変数の一覧等）がある。Mermaid図（ER図・シーケンス図・フロー図）が向くもの（テーブル関連・API呼び出しフロー・アーキテクチャ図）もある。両者は[`documentation-format-conventions.md`](../../intro/documentation-format-conventions.md)の基準で使い分ける
- **出力先とワークフロー**: 生成先の`docs/generated/`配下に「手動編集禁止・再生成コマンドで上書きされる」旨を明記したREADMEを置く。`npm run docs:generate`のような単一コマンドで全生成スクリプトを実行できるようにする。`serverless.yml`を変更したPRではこのコマンドを実行してから生成物ごとコミットする運用にする

コード自体はプロダクトごとに`serverless.yml`の構成（リソース名・関数名等）が異なるため、共通ローダー・生成スクリプトのsymlink共有はせず、このパターン記述と実装例の参照にとどめる。


## 実例

karuta（`bamiyanapp/karuta`）の`frontend/`・`backend/serverless.yml`が本パターンの実装例である。`.github/workflows/ci.yml`・`cd.yml`も同様に完全な実装例である。ドキュメント自動生成は`scripts/docs/serverless-yaml.js`（共通ローダー）が実例である。`scripts/docs/generate-env-vars.js`等の各生成スクリプト・`docs/generated/`も実例である。
