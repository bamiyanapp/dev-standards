# テスト戦略と、CIのジョブの対応

参照側リポジトリで、どのテストを、どの層で書くかの考え方を共有する。
あわせて、`reusable-ci.yml`のジョブが、どの構成で動き、どの構成でスキップされるかを示す。
スキップは、故障ではない。条件を満たさないジョブは、設計どおりにスキップされる。
経緯は、[#1880](https://github.com/bamiyanapp/dev-standards/issues/1880)である。

## テストの層

| 層 | 確かめること | 道具の例 | 基準 |
|---|---|---|---|
| 単体 | 判定・計算・保存の規則、画面部品の振る舞い | `node --test`、`vitest`、Testing Library | カバレッジの閾値。フロントはビルドも通す |
| 結合 | 実際のハンドラと保存層が、本物に近い基盤で動くこと | DynamoDB Local | 数か所に絞って通る。失敗でマージを止める（[#1884](https://github.com/bamiyanapp/dev-standards/issues/1884)） |
| E2E | 画面の流れ（開始から完了まで） | Playwright | 主要な流れが通る |
| 構造 | 循環依存、層をまたぐimport | アーキテクチャの検査 | 違反で失敗 |
| 静的 | lint、文章、重複、IaC、IAM | CIの各ジョブ | 違反で失敗 |
| 計測 | バンドルサイズ、表示の性能 | Lighthouse | しきい値 |
| 実機での確認 | 位置、音、端末ごとの差 | スマホでの操作 | Job Summaryなどで記録 |

## ジョブ名の付け方

ジョブ名は、先頭に層を置く。層の次に、半角スペースと、対象を書く。

| 先頭 | 意味 | 例 |
|---|---|---|
| `単体` | 単体テスト | `単体 (frontend)`、`単体 (backend)` |
| `結合` | 結合テスト | `結合` |
| `E2E` | E2Eテスト | `E2E (e2e)`、`E2E 対象の選択` |
| `構造` | 構造の検査 | `構造 アーキテクチャ` |
| `静的` | 静的な検査 | `静的 文章`、`静的 IaC`、`静的 シークレット` |
| `計測` | 計測と、しきい値の判定 | `計測 バンドルサイズ`、`計測 Lighthouse` |
| `規約` | リポジトリの規約の検査 | `規約 コミットメッセージ`、`規約 標準化` |
| `制御` | 後続ジョブの実行を決める | `制御 変更検出` |
| `依存` | 依存更新の判定の要約 | `依存 Riskサマリー` |

- 必須のチェックは、`チェックの集約`の1つだけである。この名前は変えない
- `自動マージ`も、名前を変えない
- 層を、名前で絞れる。たとえば「単体」を含むジョブだけを、一覧で見られる

## 方針

- 純粋な判定は、単体テストで厚く書く。画面の流れは、E2Eで薄く書く
- E2Eは、実際のハンドラを使う。モックだけで、通った気にならない
- テストを、スキップ・無効化して、CIを緑にしない。原因を直す
- 実機でしか確かめられないものは、スマホで完結する手順にして、結果を記録する
- カバレッジは、パッケージごとに閾値を決める。閾値が0なら、判定のステップ自体を実行しない

## 構成ごとの、動く単体のジョブ

| 構成 | 動くジョブ | スキップされるジョブ |
|---|---|---|
| 単一構成（`packages`が空） | `単体 (frontend)`、`単体 (backend)` | `単体 (パッケージ名)` |
| 複数パッケージ（`packages`を指定） | `単体 (パッケージ名)`（パッケージごと） | `単体 (frontend)`、`単体 (backend)` |

- 括弧の中は、ディレクトリ名である。単一構成では、`frontend_dir`と`backend_dir`の値になる
- 複数パッケージの構成では、`packages`の要素ごとに、`単体 (…)`が動く
- 要素には、ディレクトリ、Nodeのバージョン、カバレッジの閾値、ビルドの有無を書く
- 空の配列（`[]`）の場合は、パッケージごとの`単体 (…)`も動かない
- 見かけのジョブ名が違うだけで、やっている検査（lint・テスト・カバレッジ・ビルド）は同じである

## スキップされる条件（ジョブ別）

| ジョブ | 動く条件 | スキップされるとき |
|---|---|---|
| 単体 (frontend) | `packages`が空 | `packages`を指定している |
| 単体 (backend) | `packages`が空 | `packages`を指定している |
| 単体 (パッケージ名) | `packages`が空でない配列 | `packages`が空、または`[]` |
| 制御 変更検出 | `enable_path_filtering`が有効で、`packages`が空 | それ以外 |
| 結合 | `enable_integration_test`が有効 | スイッチが切れている |
| 計測 バンドルサイズ | `enable_bundle_size_check`が有効 | スイッチが切れている |
| 計測 Lighthouse | `enable_lighthouse_ci`が有効 | スイッチが切れている |
| 静的 mermaid図 | `enable_mermaid_render`が有効 | スイッチが切れている |
| E2E 対象の選択 | PRで、E2Eのパス選択が有効 | 対象の条件を満たさない |
| 静的 AI設定ファイルの変更 | `enable_agent_config_check`が有効 | スイッチが切れている、または`self_ref`が空 |

- どのジョブも、`規約 コミットメッセージ`が成功していることが前提である
- `enable_path_filtering`が有効なときは、変更が無い領域のジョブもスキップされる
- `skip_verification_on_push`が有効なときは、`push`イベントでテストをスキップする

## スキップを見たときの確かめ方

1. 実行のジョブ一覧で、対応するジョブが成功しているかを見る
   - 例: `単体 (frontend)`がスキップなら、パッケージごとの`単体 (…)`を探す
2. 見当たらないときは、参照側の`ci.yml`の`packages`と、`enable_*`の指定を確認する
3. 条件を満たすのにスキップされるときは、[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)の仕様と、`reusable-ci.yml`の`if`を見る
4. ジョブが無いまま、チェックの集約が成功している場合は、集約の対象から漏れていないかを確認する

## 結合テストを有効にする

参照側は、次の3つを用意する。

1. `integration_test_dir`の`package.json`に、`test:integration`を書く（コマンド名は、`integration_test_command`で変えられる）
2. 本物のDynamoDBに近い動作を見るときは、`integration_test_dynamodb_local: true`にする
3. `ci.yml`で`enable_integration_test: true`にする

- DynamoDB Localの接続先は、環境変数`DYNAMODB_ENDPOINT`と`AWS_ENDPOINT_URL_DYNAMODB`で渡る
- 認証情報は、ダミーである。実際のAWSには、つながらない
- テストは、1回ごとに、テーブルを作り、終わったら消す。他のテストとの共有は、しない
- 数か所に絞る。条件付き書き込み、TTL、GSIのように、偽物では見えないものを選ぶ

## 関連

- CIの仕様: [`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)
- E2Eのカバレッジ: [`e2e-coverage-pattern.md`](e2e-coverage-pattern.md)
- 認可の漏れを確かめるテストの型: [`authorization-test-pattern.md`](authorization-test-pattern.md)
