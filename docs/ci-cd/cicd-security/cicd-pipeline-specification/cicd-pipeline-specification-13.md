# CI/CD Pipeline Specification（共通）（13 / 20）

  - GitHub Pagesへのデプロイに限っては、`.github/actions/deploy-github-pages`を利用できる。これはsetup-node→npm ci→build→upload-pages-artifact→deploy-pagesの定型パターンを共通化した複合actionである。呼び出し側の`cd.yml`は`environment: { name: github-pages }`をjob単位で指定する。あわせて`permissions: { pages: write, id-token: write }`も指定する。その上で、このactionを`with: working-directory / node-version / build-command / artifact-path`付きで呼び出す。`page-url`をoutputする。参照側がnpm workspaces構成（[bamiyanapp/karuta#608](https://github.com/bamiyanapp/karuta/issues/608)）の場合は`workspaces: true`も併せて渡す。この場合`working-directory`はビルドコマンドの実行先ディレクトリのみを指す。依存インストール（`npm ci`）はリポジトリルートで行われる（`reusable-ci.yml`の同名inputと同じ意味）
    - **失敗したdeploy-github-pagesジョブは、「失敗ジョブの再実行」でやり直せる**。
      - 以前は、再実行すると同じ実行内に同名のartifact（`github-pages`）が2つできた。
      - その結果、`deploy-pages`が`Multiple artifacts named "github-pages" were unexpectedly found`で失敗した。
      - 実例は、bamiyanapp/dev-standards#636のPR #637と、bamiyanapp/shock-labである（issue #1458）。
      - 現在のactionは、artifact名を`github-pages-<run_id>-<run_attempt>`にしている。`upload-pages-artifact`の`name`と`deploy-pages`の`artifact_name`へ、同じ値を渡す。
      - 再実行（`run_attempt`が増える）のたびに名前が変わるため、重複しない。一時的なネットワークエラーで失敗した場合は、そのまま再実行してよい。
      - この変更より前のタグ（`deploy-github-pages@v…`）を使う参照側では、従来どおり再実行できない。その場合は、`workflow_dispatch`（`cd.yml`に用意してあれば）や新しいpushで、新規のワークフロー実行を発生させる。
    - **`deploy-pages`は、アップロード直後の取得の競合で、散発的に失敗しうる**（`No artifacts named ... were found`、#1604）。このactionは、失敗したら15秒待って、1回だけ再試行する。1回目が成功したときは、待ちは入らない。
  - Serverless Framework（osls等のCLIフォーク含む）を使ったAWSデプロイに限っては、`.github/actions/deploy-serverless`を利用できる。これはsetup-node→npm ci→デプロイコマンド実行の定型パターンを共通化した複合actionである。この`with:`には`working-directory`・`node-version`・`deploy-command`を渡す。加えて`workspaces`・`aws-access-key-id`・`aws-secret-access-key`も渡す。長期キーの代わりに、OIDCで認証する`role-to-assume`・`aws-region`も渡せる（[`aws-oidc-deploy-pattern.md`](../../../infra-auth/aws-oidc-deploy-pattern.md)、[#1363](https://github.com/bamiyanapp/dev-standards/issues/1363)）。npm workspaces構成かつ`package.individually: true`で多数のLambda関数を個別packagingする場合がある。この場合、`EMFILE: too many open files`が発生し得る（[bamiyanapp/karuta#608](https://github.com/bamiyanapp/karuta/issues/608), [#663](https://github.com/bamiyanapp/karuta/issues/663)）。この対策として、デプロイコマンド実行前にファイルディスクリプタのソフトリミットをハードリミットまで引き上げる処理をデフォルトで行う。`raise-fd-limit: false`で無効化可能である。上記2つ以外のデプロイ先は現状対象外で、参照側の`cd.yml`に個別実装する

入力パラメータとして`enable_release` / `semantic_release_node_version` / `enable_shared_release_config`がある。加えて`enable_changelog_json` / `changelog_source_path` / `changelog_json_output_path`もある。詳細は docs/ai-ops/automerge/reusable-workflows-reference/README.md を参照。

semantic-release本体および一部プラグイン（`@semantic-release/npm`、`semantic-release`本体など）が要求するNode.jsのバージョンに注意する。frontend/backendのビルド・テストに使うNode.jsのバージョン（多くの場合プロダクトのランタイムに合わせて20系などを指定）よりも新しいNode.jsを要求することがある。そのため`release` job内のsemantic-release実行専用に`semantic_release_node_version`（デフォルト`"26"`）を別途用意している。
