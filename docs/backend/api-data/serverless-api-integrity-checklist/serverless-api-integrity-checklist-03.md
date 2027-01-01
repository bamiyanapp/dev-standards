# サーバーレスAPIのデータ整合性・運用チェックリスト（3 / 3）

## 5. IAMとデプロイ

| 観点 | 内容と確認方法 |
|---|---|
| IAM権限と実際に使うAPIの不一致 | コードが使う`*Command`に対応するActionが実行ロールに無い状態。テストはDynamoDBをモックするため検知できない。`*Command`の使用箇所とIAMステートメントを突き合わせる。CIでは`enable_iam_actions_check`で検知できる（[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)参照） |
| 依存更新後の起動可否 | CIとLambdaで、モジュールの読み込み規則が違いうる。例えば、Lambdaは`require(esm)`が既定で無効である。ESM専用の依存を持つ更新（`firebase-admin` 14等）は、CIで通り、全関数が起動に失敗する。`verify-package`で、Lambdaと同じ規則で読み込む（[`lambda-api-firebase-auth-pattern.md`](../../../infra-auth/lambda-api-firebase-auth-pattern/README.md)） |
| デプロイパッケージの中身 | `package.patterns`未設定で、テストファイル・設定ファイルがzipに入っていないか。zipの中身を一覧する |
| CD内の補助スクリプトの失敗 | シード投入等が、失敗を握りつぶして終了コード0で終わっていないか。Lambda上で自動設定される`AWS_REGION`等が、CDのステップには無い点にも注意する |

## 実例

- Camp-Stock（`bamiyanapp/Camp-Stock`）の棚卸し（2026-11）。1〜4が該当した
- uchi-stock（`bamiyanapp/uchi-stock`）の棚卸し（2026-11、#715〜#741）。1・2が該当した。履歴のキーの不一致（[#717](https://github.com/bamiyanapp/uchi-stock/issues/717)）、存在しない品目への更新・負の在庫（[#721](https://github.com/bamiyanapp/uchi-stock/issues/721)）、招待の期限と受諾（[#722](https://github.com/bamiyanapp/uchi-stock/issues/722)）、ゲストの書き込み（[#730](https://github.com/bamiyanapp/uchi-stock/issues/730)）が見つかった
- Electric-Chair-Arena（`bamiyanapp/Electric-Chair-Arena`）の棚卸し（2026-11）。1〜5が該当した。運用監視・エラー報告の導入が本番停止の原因にもなった（symlink共有したファイルがデプロイパッケージから欠落。#1386と同じ事象）
- 操作ごとの権限と連動削除（1・2の観点）の標準は、[共有リソースの権限と連動削除](../../../infra-auth/shared-resource-permission-pattern.md)を参照する
