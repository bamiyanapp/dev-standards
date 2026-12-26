# Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDBによるバックエンドAPIパターン（3 / 4）

## CIのNode.jsバージョンとLambdaランタイムを一致させる

`reusable-ci.yml`の`node_version`（lint/testで使うNode.jsバージョン）がある。これとLambdaの`provider.runtime`（`serverless.yml`）は、意図的に同じメジャーバージョンへ揃える運用にする。

- CIで検証したNode.jsバージョンと実際のデプロイ先ランタイムが乖離すると、CIでは検知できないランタイム差異のリスクが生まれる。例えば、新しいNode.jsバージョンでのみ利用可能なビルトインAPIを使ったコードが、CIでは通るのに実際のLambda実行環境では動かないことがある
- AWS Lambdaは定期的に古いランタイム（例: `nodejs18.x`）のサポートを終了する。依存パッケージ側が`engines.node`で新しいNode.jsバージョンを要求するようになった場合（`npm warn EBADENGINE`が出る）も含め、両者を同時に見直すタイミングの合図にする
- 見直す際は、`ci.yml`の`node_version`と`serverless.yml`の`runtime`を同一PRで一緒に変更する。CIの単体テスト（`package-test`）が新バージョンで成功することを確認してからマージする

### 揃える範囲と、ロックファイルを作ったnpmとの関係

揃えるのは、**Lambdaの実行環境と、デプロイのzipを作るステップの間**である。デプロイツール（ルートの`npm ci`等）のNode.jsまで、同じ値へ下げるものではない（[#1573](https://github.com/bamiyanapp/dev-standards/issues/1573)）。

- ルートの`package-lock.json`は、Renovateが作る。Renovateが使うnpm（npm 11。Node.js 26に付属）が、ロックファイルの形式を決める
- CDのNode.jsを、Lambdaと同じ22へ下げると、npm 10が使われる
- npm 10の`npm ci`は、npm 11が作ったロックファイルを、同期していないと判定し、失敗することがある。例: `Missing: conventional-commits-filter@6.0.1 from lock file`
- 下げる前に、`npm ci --dry-run`を、下げた後のNode.jsで実行して、成功することを確かめる
- 失敗するなら、デプロイツールのNode.jsは、ロックファイルを作るnpmに合わせたままにする。Lambdaの実行環境は、`serverless.yml`の`runtime`で決まるため、これで揃えたことになる


## Lambdaでは`require(esm)`が既定で無効である（`firebase-admin` 14以降）

`firebase-admin` 14以降は、次の設定が必須である。`serverless.yml`の`provider.environment`へ、`NODE_OPTIONS: --experimental-require-module`を書く（[#1485](https://github.com/bamiyanapp/dev-standards/issues/1485)）。

依存の連鎖は、`firebase-admin` 14 → `jwks-rsa` 4.x → `jose` 6（ESM専用）である。`jwks-rsa`は、CommonJSから`require("jose")`で読み込む。Node.js本体は、v22.12以降で`require(esm)`が既定で有効である。しかし、Lambdaのマネージドランタイムは、Node 22・24とも既定で無効である。ランタイムを上げても直らない。

実際のLambdaで、デプロイ済みと同じzipを、使い捨ての関数に載せて検証した結果は、次のとおりである。

| ランタイム | 環境変数 | 結果 |
|---|---|---|
| nodejs22.x | なし | `ERR_REQUIRE_ESM`で起動失敗 |
| nodejs24.x | なし | `ERR_REQUIRE_ESM`で起動失敗 |
| nodejs22.x | `NODE_OPTIONS=--experimental-require-module` | 正常に動作 |
| nodejs26.x | なし | `ERR_REQUIRE_ESM`で起動失敗（2026-11-25、v26.13.1。#1621） |
| nodejs26.x | `NODE_OPTIONS=--experimental-require-module` | 正常に動作（同上） |

`nodejs26.x`でも、同じ設定が必須である。新しいランタイムへ移すときも、`NODE_OPTIONS`を外してはならない。`nodejs24.x`＋環境変数は、未検証である（24でも、同じ結果になる見込み）。

CIでは見つからない。CIのNode.js（22.12以上）は、`require(esm)`が有効で、テストが通る。`serverless package`も成功する。「CIのNode.jsとLambdaランタイムのバージョンを揃える」指針でも防げない。バージョンが同じでも、`require(esm)`の既定値が違うためである。

検知には、`deploy-serverless`の`verify-package`を使う。`scripts/verify-lambda-package.js`は、CommonJSのハンドラを、子プロセスで読み込む。このとき、Lambdaと同じ規則（`--no-experimental-require-module`）にする。`serverless.yml`に`NODE_OPTIONS`の指定があれば、Lambdaと同じく、そのフラグを付ける（[`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md)）。
