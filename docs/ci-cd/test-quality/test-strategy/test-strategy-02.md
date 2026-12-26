# テスト戦略と、CIのジョブの対応（2 / 3）

## スキップされる条件（ジョブ別）

| ジョブ | 動く条件 | スキップされるとき |
|---|---|---|
| 制御 単体テストの対象 | 常に動く | `skip_verification_on_push`が有効な`push` |
| 単体 (パッケージ名) | 対象が1件以上ある | `packages`が`[]`、または、どの領域にも変更が無い |
| 制御 変更検出 | `enable_path_filtering`が有効で、`packages`が空 | それ以外 |
| 結合 | `enable_integration_test`が有効 | スイッチが切れている |
| 計測 バンドルサイズ | `enable_bundle_size_check`が有効 | スイッチが切れている |
| 計測 Lighthouse | `enable_lighthouse_ci`が有効 | スイッチが切れている |
| 静的 mermaid図 | `enable_mermaid_render`が有効 | スイッチが切れている |
| E2E 対象の選択 | PRで、E2Eのパス選択が有効 | 対象の条件を満たさない |
| 静的 AI設定ファイルの変更 | `enable_agent_config_check`が有効 | スイッチが切れている、または`self_ref`が空 |

- どのジョブも、`規約 コミットメッセージ`が成功していることが前提である
- `enable_path_filtering`が有効なときは、変更が無い領域のジョブもスキップされる。`単体`は、変更が無い領域の行が、表示されない
- `skip_verification_on_push`が有効なときは、`push`イベントでテストをスキップする
- `単体`の全体がスキップされると、名前の式が、そのまま1行だけ表示される（`単体 (${{ … }})`）。GitHubの仕様である


## スキップを見たときの確かめ方

1. 実行のジョブ一覧で、対応するジョブが成功しているかを見る
   - 例: `単体 (frontend)`が無いときは、`制御 単体テストの対象`のログで、対象を確認する
2. 見当たらないときは、参照側の`ci.yml`の`packages`と、`enable_*`の指定を確認する
3. 条件を満たすのにスキップされるときは、[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)の仕様と、`reusable-ci.yml`の`if`を見る
4. ジョブが無いまま、チェックの集約が成功している場合は、集約の対象から漏れていないかを確認する
5. テストが失敗しているのに、チェックの集約が緑のときは、集約の`needs`にテストjobが入っているかを確認する。`scripts/checks-gate-needs.test.js`が、入れ忘れを検知する（[#1919](https://github.com/bamiyanapp/dev-standards/issues/1919)）。対象が0件の`package-test`は、スキップになり、集約を失敗にしない


## 結合テストを有効にする

参照側は、次の3つを用意する。

1. `integration_test_dir`の`package.json`に、`test:integration`を書く（コマンド名は、`integration_test_command`で変えられる）
2. 本物のDynamoDBに近い動作を見るときは、`integration_test_dynamodb_local: true`にする
3. `ci.yml`で`enable_integration_test: true`にする

- DynamoDB Localの接続先は、環境変数`DYNAMODB_ENDPOINT`と`AWS_ENDPOINT_URL_DYNAMODB`で渡る
- 認証情報は、ダミーである。実際のAWSには、つながらない
- テストは、1回ごとに、テーブルを作り、終わったら消す。他のテストとの共有は、しない
- 数か所に絞る。条件付き書き込み、TTL、GSIのように、偽物では見えないものを選ぶ


## E2Eで、アニメーションの終わりを待つ

メニューの開閉の途中で入力欄に触れると、`overflow: hidden`の枠の中身が上へずれることがある。固定の待ち（`waitForTimeout`）は、`sonarjs/no-fixed-wait-in-tests`が禁じている。次の書き方で、動きの終わりを待つ。

```js
await page.evaluate(async () => {
  // 2フレーム待ち、クリックで始まる動きが登録されてから調べる
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await Promise.all(document.getAnimations().map((a) => a.finished));
});
```

- 対象は、CSSのアニメーション・トランジションと、Web Animations APIである。`requestAnimationFrame`で自作した動きは待てない
- 無限に繰り返す動き（読み込み中の表示など）が画面にあると、終わらない。`document`の代わりに、対象の要素の`getAnimations({ subtree: true })`を使う
- 途中で取り消された動きは、`finished`が失敗になる。取り消しが起きる画面では、`Promise.all`を`Promise.allSettled`にする
