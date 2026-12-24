# reusable workflow 導入・入力リファレンス

[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)はCI/CDパイプラインの仕様（各ジョブの実行内容・Architecture）を扱う。これに対し本ドキュメントは、参照側リポジトリでの**導入手順**を扱う。加えて、`reusable-ci.yml` / `reusable-cd.yml` / `reusable-codeql.yml`の**全入力パラメータのリファレンス**も扱う。不要なブランチをまとめて削除する`reusable-cleanup-branches.yml`は、手動実行の薄いワークフローから呼び出す。まず`dry_run: true`（既定）で候補を確認し、次に`dry_run: false`で削除する。呼び出し例・入力・削除する条件は、[`cleanup-branches-pattern.md`](cleanup-branches-pattern.md)を参照する。

## 参照側リポジトリでの導入

参照側リポジトリでは本リポジトリを git submodule として取り込む。取り込んだら、`BOT_TOKEN`が使えるかも確かめる。無いと動かない機能の一覧と確かめ方は、[`bot-token-setup.md`](bot-token-setup.md)を参照する。**別のOrganizationから呼び出すときは、`secrets: inherit`では渡らない。`secrets:`で、名前を指定して渡す**（[書き方](bot-token-setup.md#別のorganizationから呼び出すとき)）。

```
git submodule add -b main https://github.com/bamiyanapp/dev-standards.git dev-standards
```

- `CLAUDE.md`: 参照側の `CLAUDE.md` 先頭で `@dev-standards/CLAUDE.md` と記述してインポートする。プロジェクト固有のルール（対象パッケージ名、CI/自動マージ構成など）のみを参照側ファイルに追記する。
- `.clinerules/*.md` ・ `.claude/skills/` 配下の**全Skill** ・ `commitlint.config.cjs` が対象である。加えて `.clineignore` ・ `.claude/settings.json` ・ `.gitignore`も対象。下記の `scripts/bootstrap.js` を参照側リポジトリのルートで実行してセットアップする（手動でのシンボリックリンク作成・コピーは不要）。

  ```
  node dev-standards/scripts/bootstrap.js
  ```

  - `sync-manifest.json`（本リポジトリのルート）に、シンボリックリンク対象・コピー対象のファイル一覧を定義している。新規Skill追加等でこのマニフェストに変更があった場合も、参照側リポジトリで同スクリプトを再実行するだけで追従できる。
  - `--check` を付けると、実際にファイルを変更せずに欠落・リンク切れ・内容の乖離のみを検知する。問題があれば非0終了する（CIでのドリフト検知に利用可能。後述の `enable_standards_check` 入力を参照）。
  - 既存の実ファイル・ディレクトリ（シンボリックリンクではないもの）がリンク先に存在する場合は、誤って上書きしないよう検知のみ行い変更しない。
  - `.claude/settings.json` はプロジェクト固有の許可ルールを追加できない。そのようなルールは参照側リポジトリの `.claude/settings.local.json` に記載する。これはClaude Codeが `settings.json` と合わせてマージする、プロジェクト固有の追加設定ファイルである。
  - `.gitignore` はGitHub側の制約によりシンボリックリンクにできない。symlink化した `.gitignore`/`.gitattributes` はsubmodule経由の攻撃に使われた前例があり、pushしようとすると `gitignoreSymlink` 警告が出る。このため `bootstrap.js` は実体ファイルとしてコピーする。
    - 本リポジトリ側の `.gitignore` は**管理区間**を持つ。管理区間とは`# --- dev-standards managed: start ---` 〜 `# --- dev-standards managed: end ---` のマーカーで囲まれた区間を指す。`--check`/コピー元との一致判定はこの区間内のみが対象（issue #138）。
    - マーカーが無い場合はファイル全体の完全一致が要求される従来の挙動にフォールバックする
    - 区間外（前後）にはプロジェクト固有のignoreエントリを自由に追記できる。乖離検知の対象外のため、ルート直下の `.gitignore` に直接追記してよい
    - 管理区間内の差分（本リポジトリ側の`.gitignore`更新への追従）は、`bootstrap.js`（`--check` 無し）を再実行すると区間外の追記を保持したまま自動的に再同期される
  - `sync-manifest.json`（本リポジトリのルート）は、全参照側リポジトリで共通に成立するパス（`.clinerules/` 等）のみを収録する前提になっている。プロダクトごとにディレクトリ構成が異なる同期対象がある。例えば `shared/pwa/` 配下のPWAキャッシュ更新パターンである（詳細は [`service-worker-update-pattern.md`](service-worker-update-pattern.md) 参照）。これらは、参照側リポジトリ自身のルートに置く任意の `sync-manifest.local.json` に書く。同じ形式（`symlinks` / `symlinkAllInDir` / `copies`）で記述する。すると`bootstrap.js` が本リポジトリ側の `sync-manifest.json` とマージして同期する。このファイルが存在しないリポジトリの動作には影響しない。
- リポジトリのセキュリティ設定: 新規プロジェクトは、`SECURITY.md`を置き、設定の基準を確かめる。詳細は[`repository-security-settings.md`](repository-security-settings.md)を参照する。
- セキュリティ検査: 新規プロジェクトは、`ci.yml`で検査を最初から有効にする。有効にしない検査は、理由つきopt-outで明示する。入力の一覧と例は[`security-checks-default-on.md`](security-checks-default-on.md)を参照する。
- [`cicd-pipeline-specification.md`](cicd-pipeline-specification.md): Claude Codeの `@import` 構文で解決可能なMarkdownである。そのためシンボリックリンクではなく参照側リポジトリの同名ドキュメントから相対リンクで参照する。参照側には共通ドキュメントに書かれていないプロダクト固有の内容（デプロイジョブ・固有の環境変数など）のみを記載する。

## reusable workflowへ破壊的変更を加える際の手順

issue #1071での`self_ref`必須入力（デフォルト値なし）追加は、Renovateの自動バージョン更新PRが`uses:`行のタグ文字列のみを書き換えるという前提を見落としていた。`with:`ブロックへ新規必須入力は追記されない。`self_ref`導入を含むバージョンへRenovate経由で自動更新した参照側リポジトリ（karuta以外は未対応のまま放置された）がある。結果、`ci`ジョブが1件も起動しない`startup_failure`が多発した（issue #1231・#1232）。actionlintはリモート参照のreusable workflow呼び出しに対して必須入力の不足を検出できない（本リポジトリ自身で再現確認済み）。このため、ローカルの静的チェックでは事前に検知できない。

このため、**reusable workflow（`reusable-*.yml`）へ新規の必須入力（`required: true`かつデフォルト値なし）を追加する変更は、常に破壊的変更として扱う**。該当する変更の際は、以下を全て満たすこと。

- [ ] 可能な限り`required: false`＋妥当な`default`を設ける設計を優先検討する。必須化がどうしても必要な場合のみ、以下の手順に進む
- [ ] [`consumer-repositories.md`](consumer-repositories.md)に記載された**全参照側リポジトリ**について、追従対応（companion PR、`with:`ブロックへの新規入力追加）を同じ作業の中で行う。1リポジトリ（karuta等）のみの対応で完了とみなさない
- [ ] アクセスできないリポジトリがある場合、[`consumer-repositories.md`](consumer-repositories.md)自身の運用方針（「アクセスできないリポジトリは未確認と記載する」）に従う。当該リポジトリ側に追従issueを起票し、本リポジトリ側のissueに「未確認」と書くだけで終わらせない
- [ ] 変更を含むバージョンのリリースノート・該当reusable workflowの`description`に、破壊的変更である旨と対応方法を明記する
- [ ] 参照側リポジトリで、Renovateによるバージョン更新PRをマージする際は、新規必須入力が追加されていないかをリリースノートで確認する運用を徹底する。マージ後は、CIジョブが実際に1件以上起動していることも確認する（`startup_failure`はジョブ0件・ログに原因が出ないため、チェックを怠ると長期間気づかれないリスクが高い）

### 呼び出し側への要求が増える変更（契約ファイル）

任意の入力（`required: false`、既定`false`）でゲートされたjobでも、`permissions`を増やす変更は、破壊的変更である。GitHub Actionsは、jobの`if:`に関わらず、`permissions`を静的に検査する。許可していない呼び出し元は、`startup_failure`になる。jobが1件も起動しない（[#1334](https://github.com/bamiyanapp/dev-standards/issues/1334)）。

この変更を機械的に見えるようにするため、再利用ワークフローが呼び出し側へ要求するものを、`docs/generated/reusable-workflow-contract.json`へ記録している。記録するのは、`permissions`（ワークフローと全jobの和集合）、必須入力、必須secretである。

- `reusable-*.yml`を変えて、要求が変わると、`npm test`が失敗する。`node scripts/reusable-contract.js --write`で再生成する
- 再生成した差分に、権限・必須入力・必須secretの**追加**があれば、上記の手順の対象とする
- **PRのCIが、追加を検査する**（[#1545](https://github.com/bamiyanapp/dev-standards/issues/1545)）。`reusable-ci.yml`の`commitlint` jobが、baseの契約ファイルと比べる。追加があって、PRタイトルに`!`（例: `feat(ci)!: ...`）が無ければ、失敗にする
- 印をPRタイトルに限る理由は、squash mergeのコミットの件名が、PRタイトルになるためである。本文の`BREAKING CHANGE:`は、コミット本文へ入るかが、リポジトリ設定に依存する。`!`があれば、semantic-releaseがメジャーバージョンを上げる
- 参照側は、`enable_dependency_risk_gating: true`を使う。メジャー更新は、`dependency-risk-summary`がHighと判定し、自動マージされない。人が、リリースノートを確認してから、マージする
- メジャー更新を取り込む前に、呼び出し側のjobへ、新しい権限を足す。足さないと、`startup_failure`になる。権限を足す変更は、再利用workflowが要求する前でも、害は無い
- 権限を増やさずに済む設計を、先に検討する。
- 例えば、`issues: write`のjobは、`reusable-cd.yml`へ組み込まない。呼び出し元のjobとして書く（[`notify-cd-failure`](#githubactionsnotify-cd-failure複合action)）

## `self_ref`入力をRenovateの更新対象へ加える（参照側リポジトリのrenovate.json）

`self_ref`は各`reusable-*.yml`呼び出しの`with:`ブロックに書く、`uses:`行と同じdev-standardsバージョンを渡すプレーンな文字列入力である。Renovateの`github-actions`マネージャーは`uses:`行のみを依存として追跡し、`self_ref:`はテキストとしか認識しない。そのため、Renovateが`uses:`を自動更新するたびに`self_ref:`だけが古いまま取り残される。この事故は構造的に再発する（karuta#1924・#2001・#2040で3回発生、issue #1316）。

共有プリセット（`default.json`）が、この検知と束ね方を担う（issue #1674）。プリセットを継承していれば、参照側で書く必要はない。継承しない場合は、以下の`customManagers`を`renovate.json`へ追加する。

```jsonc
{
  "customManagers": [
    {
      "customType": "regex",
      "description": "self_refはuses:行と同じdev-standardsバージョンを指すべきだが、Renovateのgithub-actionsマネージャーはプレーンな文字列入力であるself_ref:を検知しない。正規表現で明示的に検知対象へ加える",
      "managerFilePatterns": ["/^\\.github/workflows/.*\\.yml$/"],
      "matchStrings": ["self_ref: v(?<currentValue>[\\d.]+)"],
      "depNameTemplate": "bamiyanapp/dev-standards",
      "datasourceTemplate": "github-tags",
      "extractVersionTemplate": "^v(?<version>.*)$"
    }
  ]
}
```

`managerFilePatterns`の正規表現は、`/`で囲む。囲まない文字列はglobとして扱われ、何にも一致せず、検知されない（issue #1522）。導入後は、Dependency Dashboardの「Detected Dependencies」にregexマネージャーの欄が出ることを確認する。出ていなければ書式を疑う（issue #1675）。`enable_standards_check`でも、囲まない正規表現らしい書式は警告する。

束ねるルールは、`matchManagers`と`matchDepNames`で指定する。前者は3つのマネージャー、後者は`dev-standards`と`bamiyanapp/dev-standards`である。`matchDatasources`へマネージャー名を書くと一度も一致しない。検証は、変更前後の設定を別ディレクトリに置き、`renovate --platform=local --dry-run=lookup`でブランチ名を比べる。

このグループ化は任意の予防策ではなく、そろわない更新が必ず失敗するための標準である。ずれたときは、`enable_standards_check: true`のstandards-checkジョブが検知して失敗する（issue #1459）。

- 検証対象は、呼び出し元の`.github/workflows/`全体である。
- `uses:`の`reusable-*.yml@<ref>`と`self_ref:`が、1種類のバージョンに揃っているかを見る。
- コメント行の記述は無視する。
- 失敗時のメッセージには、ファイル名・種別（`uses`・`self_ref`）・各バージョンが出る。
- 実行するスクリプトは`dev-standards/scripts/check-dev-standards-refs.js`である。標準モジュールだけで動くため、参照側にactionlintの依存は要らない。

## `reusable-ci.yml`

参照側の `.github/workflows/ci.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。

**`self_ref`は任意入力である**（`required: false`、デフォルト`""`。issue #1261）。指定する場合は`uses:`行で指定したタグ・ブランチ・コミットSHAと同じ値を、`with:`ブロックで明示的に渡す。`github.workflow_ref`等の動的解決では代替できない（詳細は[「reusable workflowへ破壊的変更を加える際の手順」](#reusable-workflowへ破壊的変更を加える際の手順)参照）。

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
| `packages` | frontend/backendの固定2パッケージ構成の代わりに、matrix構成でlint/test/buildするパッケージ一覧をJSON配列で指定する | `""`（既存の固定ジョブを使う） |
| `node_version` | frontend/backendのビルド・テストに使うNode.jsのバージョン。既定値は、サポート中の版へ追従する（#1621で、20から24へ変更。参照側は、明示することを推奨する） | `24` |
| `workspaces` | npm workspaces構成（ルート直下に単一のpackage-lock.jsonのみ）かどうか | `false` |
| `enable_e2e_test` | frontendのE2Eテスト（Playwright）ジョブを実行するかどうか | `false` |

- `packages`: 例 `[{"dir":"frontend","build":true},{"dir":"backend"}]`。各要素は`dir`のみ必須、`build`・`node_version`・`coverage_threshold`は省略可。指定した場合、`frontend-test`/`backend-test`固定ジョブは無効になり、代わりに`package-test`ジョブがmatrix実行される
- `workspaces`: `true`の場合、依存インストールをリポジトリルートで行う
- `enable_e2e_test`: 実行する場合、`frontend_dir`配下に`test:e2e`スクリプトが必要

### カバレッジ閾値

| 入力 | 説明 | デフォルト |
|---|---|---|
| `coverage_threshold` | ユニットテストカバレッジ閾値（%） | `0` |
| `e2e_coverage_threshold` | `frontend-e2e-test`のE2EテストJSカバレッジ閾値（%） | `0` |
| `e2e_coverage_metrics` | `e2e_coverage_threshold`のゲート判定対象指標（カンマ区切り、例: `"statements,functions,lines"`） | `""`（lines/statements/functions/branchesの全4種） |

- いずれも**開発共通標準の目標値は80%以上**。新規導入時は実測値が無いため0から開始してよい。ただし、その値のまま据え置かずテストケースを追加して段階的に80%へ近づける（詳細は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)参照）
- `coverage_threshold`: 0以下（既定）の場合、`vitest run --coverage`に`--coverage.reporter=json-summary`を追加する。これにより`coverage/coverage-summary.json`を生成する。ただし`.github/actions/check-coverage-threshold`による閾値判定・Job Summaryへの表示ステップ自体はスキップする。0より大きい値を指定するとこのステップが実行される。`packages`のmatrix構成では各要素の`coverage_threshold`で上書きできる。この入力はJS向けである。Pythonでは`pytest --cov=<パッケージ> --cov-fail-under=<値>`を使う（書き方は[`python-coverage-threshold-pattern.md`](python-coverage-threshold-pattern.md)参照）
- `e2e_coverage_threshold`: `coverage_threshold`と同じ`check-coverage-threshold`複合アクションを使う。対象はPlaywright（monocart-reporter）が出力するE2E実行時のカバレッジである。これは`coverage_threshold`（ユニットテストカバレッジ）とは独立している（[bamiyanapp/karuta#576](https://github.com/bamiyanapp/karuta/issues/576)、[bamiyanapp/dev-standards#422](https://github.com/bamiyanapp/dev-standards/issues/422)）

### 自動マージ

| 入力 | 説明 | デフォルト |
|---|---|---|
| `auto_merge_allowed_authors` | 自動マージを許すPR作成者のログイン名（カンマ区切り）。空のときは、制限しない。リストに無い作成者のPRは、人の確認を残す。`uses:`のタグを、この入力を含む版へ上げてから書く。先に書くと、CIが起動しない（`startup_failure`）。複合action `merge-pr`では`allowed-authors` | `""` |
| `auto_merge_manual_review_paths` | 人の確認を残す変更パスの正規表現（1行に1つ）。[既定の対象](auto-merge-decision.md#人の確認を残す変更)は、指定しなくてよい。書く順番の注意は、上と同じである。複合action `merge-pr`では`manual-review-paths` | `""` |
| `enable_auto_merge` | CI成功後に`merge` jobでPRを自動マージするかどうか。コードオーナー等の必須レビューの承認待ちでマージできない場合は、失敗にせず、警告とPRコメント（既存のコメントは更新）を残して終了する。承認後に、人手でマージする。[承認後のマージ](merge-on-approval-pattern.md)を入れていれば、自動でマージされる（[#1802](https://github.com/bamiyanapp/dev-standards/issues/1802)）。workflowファイルの変更を含み、トークンにworkflows権限が無くてマージできない場合も、同じ扱いにする（[#1876](https://github.com/bamiyanapp/dev-standards/issues/1876)） | `true` |
| `post_merge_workflows` | 自動マージ後に`workflow_dispatch`で起動するworkflowのファイル名（カンマ区切り）。`GITHUB_TOKEN`によるマージでは`on: push`が起動しないため、配信workflowを明示的に呼ぶ。対象のworkflowは、`on: workflow_dispatch`を持つこと。起動に失敗しても、マージは成功のままで、警告だけを出す。`BOT_TOKEN`が無いときは、呼び出し側の権限に`actions: write`が要る（[詳細](post-merge-workflows-pattern.md)） | `""` |

- `false`の場合`merge` job自体がスキップされ、マージは人手で行う。`true`のとき、どのPRに人の確認が残るかは、[`auto-merge-decision.md`](auto-merge-decision.md)にある

### 静的チェック

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_standards_check` | `scripts/bootstrap.js --check`によるsymlink欠落・リンク切れ・`.gitignore`内容乖離の検知（`standards-check` job）。`docs/retention.json`があれば、[キー接頭辞の検査](dynamodb-key-retention-check.md)も行う | `false` |
| `run_shared_checks` | コミットメッセージ検証・標準化チェックを実行するか。複数回呼ぶ構成の2回目以降を`false`にして、重複実行を省く（#1664） | `true` |
| `e2e_packages` | 複数アプリのE2Eを、1回の呼び出しで実行するmatrix（JSON配列。要素は`{dir, node_version, coverage_threshold, coverage_metrics}`）。空なら`frontend_dir`だけ実行し、ジョブ名も変わらない（#1665） | 空 |
| `e2e_max_parallel` | `e2e_packages`のmatrixで、同時に実行するE2Eジョブの上限（#1721）。`0`は制限なし。本番APIを叩くE2Eを多数のアプリで並列に実行し、AWS Lambdaの同時実行の上限（新しいアカウントは10）を超えて、5xxが出る場合に、小さい値（例: 3）を指定する | `0` |
| `e2e_repository_max_parallel` | リポジトリ全体で、同時に実行するE2Eジョブの上限（#2112）。`0`は制限なし。複数のPR・mainへのpushの実行が重なっても、合計をこの数までに抑え、超えた分は順番に待たせる。`uses:`のタグを、この入力を含む版へ上げてから書く。先に書くと、CIが起動しない（[動き方と値の決め方](e2e-concurrency-pattern.md)） | `0` |
| `enable_duplication_check` | `jscpd`によるコード重複検知（`duplication-check` job） | `false` |
| `duplication_threshold` | コード重複率のしきい値（%） | `0` |
| `enable_doc_duplication_check` | `jscpd`によるMarkdownドキュメント重複検知（`doc-duplication-check` job） | `false` |
| `doc_duplication_threshold` | Markdownドキュメント重複率のしきい値（%） | `0` |
| `doc_duplication_paths` | ドキュメント重複検知の対象パス（ディレクトリまたはファイル） | `""` |
| `enable_workflow_duplication_check` | `jscpd`による参照側workflow/action⇔dev-standards reusable workflow/actionの重複検知（`workflow-duplication-check` job） | `false` |
| `workflow_duplication_threshold` | workflow重複率のしきい値（%） | `0` |
| `enable_architecture_check` | `dependency-cruiser`によるアーキテクチャ違反検知（`architecture-check` job） | `false` |

- `enable_duplication_check`: SonarCloud相当の静的解析をCIネイティブなツールで代替する取り組みの一部（[bamiyanapp/karuta#806](https://github.com/bamiyanapp/karuta/issues/806)）。ESLintの`complexity`ルール・`eslint-plugin-sonarjs`はこのワークフローでは扱わない。参照側リポジトリのESLint設定へ直接追加する（推奨ルールセットは[`code-quality-conventions.md`](code-quality-conventions.md)参照）。`submodules: true`でcheckoutする。そのため、参照側リポジトリのproduct codeが`shared/`と重複（symlink化し忘れ）していないかも検知できる（[bamiyanapp/dev-standards#621](https://github.com/bamiyanapp/dev-standards/issues/621)）。`sync-manifest.json`等に列挙済みのsymlink/copyの組は、自動生成される除外リストにより誤検知しない
- `duplication_threshold`: 0以下（既定）の場合`jscpd`にゲート判定（`--threshold`）を渡さずJob Summaryへのレポート表示のみ行う。対象はリポジトリ全体のプロダクトコード（テストファイル・`e2e`ディレクトリ配下を除く）。**開発共通標準の目標値は5%以下**（[bamiyanapp/dev-standards#416](https://github.com/bamiyanapp/dev-standards/issues/416)）
- `enable_doc_duplication_check`: `duplication-check`（コード向け）とは別ジョブである。CLAUDE.md・`SKILL.md`間の丸ごとコピペ重複（drift事故の原因）を検知する（[bamiyanapp/dev-standards#586](https://github.com/bamiyanapp/dev-standards/issues/586)）
- `doc_duplication_threshold`: ドキュメント内の埋め込みコードサンプルも`jscpd`の自動判定により別フォーマットとして計上されうる。そのため、意図的に複数の完全なコード例を並べているドキュメントがある場合は、その分を許容できる値にすること
- `doc_duplication_paths`: `text_lint_paths`等と異なりglobパターンではなく`jscpd`へそのまま位置引数として渡す。カンマまたは改行区切りで複数指定できる（例: `"docs\nREADME.md\nCLAUDE.md\n.claude/skills"`）
- `enable_workflow_duplication_check`: 参照側リポジトリ独自のworkflowは、後から一般化されることがある。具体的には、dev-standards側のreusable workflow・composite actionへ一般化される。その際に追従されず、同じロジックが両方に残ったまま放置される事故を検知する（[bamiyanapp/dev-standards#874](https://github.com/bamiyanapp/dev-standards/issues/874)、実例: [bamiyanapp/karuta#1548](https://github.com/bamiyanapp/karuta/issues/1548)）。`duplication-check`（JS/TS専用）ではYAMLを対象外にしているため拾えない。`reusable-ci.yml`・`reusable-cd.yml`・`reusable-codeql.yml`自身は比較対象から除く（内部job間の構造的な類似による自己重複がノイズになるだけのため）
- `enable_architecture_check`: 検知対象は循環依存である。加えて、npm workspacesモノレポでの`frontend_dir`/`backend_dir`間の越境importも検知する（[bamiyanapp/dev-standards#523](https://github.com/bamiyanapp/dev-standards/issues/523)）。共有ルール（`dependency-cruiser.config.cjs`）はdev-standardsからsymlinkで配布するため、参照側リポジトリはこのジョブの有効化のみでよい（詳細は[`code-quality-conventions.md`](code-quality-conventions.md)参照）

### ドキュメント品質

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_mermaid_render` | mermaidブロックをPNGへ事前レンダリングし`docs-diagrams`ブランチへ公開する（`render-mermaid-diagrams` job） | `false` |
| `mermaid_doc_paths` | レンダリング対象Markdownファイルパス | `""` |
| `enable_text_lint` | textlintによるMarkdown文章品質チェック（`text-lint` job） | `false` |
| `text_lint_paths` | lint対象Markdownのglobパターン | `""` |
| `enable_dead_link_check` | Markdown間の相対リンク切れを検証する（`dead-link-check` job） | `false` |
| `dead_link_check_paths` | 検証対象Markdownのglobパターン | `""` |
| `enable_integration_test` | 結合テストを実行する（`integration-test` job。失敗すると`merge`をブロックする） | `false` |
| `integration_test_dir` | 結合テストのコマンドを実行するディレクトリ | `"backend"` |
| `integration_test_command` | 結合テストを実行するコマンド | `"npm run test:integration"` |
| `integration_test_dynamodb_local` | 結合テストの前にDynamoDB Localを起動し、接続先の環境変数とダミーの認証情報を渡す | `false` |
| `integration_test_dynamodb_local_image` | DynamoDB Localのイメージ（公開ECRの固定タグ） | `"public.ecr.aws/aws-dynamodb-local/aws-dynamodb-local:3.3.2"` |
| `enable_secret_scan` | PR差分に誤ってコミットされた認証情報を検知する（`secret-scan` job） | `false` |
| `enable_workflow_security_check` | workflow・composite actionの脆弱性をzizmorで検査する（`workflow-security-check` job。警告のみ。SHA固定の指摘は対象外） | `false` |
| `enable_workflow_syntax_check` | workflowとcomposite actionが、YAMLとして読めるかを確かめる（`workflow-syntax-check` job。読めなければ失敗にする。文法の誤りがあるworkflowは、ジョブが1つも起動せず失敗する。zizmorは、読めないファイルを飛ばす） | `true` |
| `enable_iac_check` | serverless.ymlのIaCをcheckovで検査する（`iac-check` job。`self_ref`も必要。IAMの過剰・S3の公開・HTTPS未強制に絞る。対象外と除外の方法は[`security-checks-default-on.md`](security-checks-default-on.md)「IaCの静的検査の対象外と除外」） | `false` |
| `iac_check_files` | 上記の検査対象（カンマ区切り） | `serverless.yml` |
| `iac_check_mode` | `warn`は警告のみ、`fail`は指摘で失敗 | `warn` |
| `enable_dynamodb_protection_check` | DynamoDBテーブルのデータ保護設定を検査する（`dynamodb-protection-check` job。`self_ref`も必要） | `false` |
| `dynamodb_protection_files` | 上記の検査対象ファイル（カンマ区切り。SAMなら`infra/template.yaml`等） | `serverless.yml` |
| `dynamodb_protection_mode` | `warn`は警告のみ、`fail`は違反で失敗にする | `warn` |
| `enable_iam_actions_check` | バックエンドが使うDynamoDBのコマンドに対応するIAM Actionが、serverless.ymlにあるかを検査する（`iam-actions-check` job。`self_ref`も必要） | `false` |
| `iam_actions_serverless_file` | 上記が読むserverless.ymlのパス | `serverless.yml` |
| `iam_actions_source_dirs` | 上記が走査するソースのディレクトリ（カンマ区切り） | `backend/src` |
| `iam_actions_mode` | `warn`は警告のみ、`fail`は不足で失敗にする | `warn` |
| `enable_security_headers_check` | CloudFrontディストリビューションに、ResponseHeadersPolicyIdが関連付けられているかを検査する（`security-headers-check` job。`self_ref`も必要） | `false` |
| `security_headers_files` | 上記の検査対象ファイル（カンマ区切り） | `serverless.yml` |
| `security_headers_mode` | `warn`は警告のみ、`fail`は関連付けが無ければ失敗にする | `warn` |
| `enable_cdn_fonts_check` | HTML・CSS・JS/TSに、Google FontsのCDN読み込みが残っていないかを検査する（`cdn-fonts-check` job。`self_ref`も必要） | `false` |
| `cdn_fonts_paths` | 上記の検査対象のパス（ファイルまたはディレクトリ。カンマ区切り） | `.` |
| `cdn_fonts_mode` | `warn`は警告のみ、`fail`はCDNの読み込みがあれば失敗にする | `warn` |
| `enable_eslint_rules_check` | 参照側のESLint設定が、規約の必須ルールをerror重要度で有効にしているかを検査する（`eslint-rules-check` job。`self_ref`も必要） | `false` |
| `eslint_rules_check_mode` | `warn`は警告のみ、`fail`は不足があれば失敗にする | `warn` |
| `enable_email_scan` | PR差分の追加行に実在のメールアドレスらしき文字列が無いかを検知する（`secret-scan` job内。`enable_secret_scan`と`self_ref`も必要） | `false` |

- `enable_mermaid_render`: 対象はGitHubのPR差分ビュー・API経由でのファイル取得等である。これらの場面ではmermaidがネイティブレンダリングされない（[bamiyanapp/karuta#824](https://github.com/bamiyanapp/karuta/issues/824)）。Markdown側のmermaidソース自体は書き換えない。`push`イベントのたびに`docs-diagrams`ブランチの`latest/`へ上書き公開される。そのため、対象Markdownファイルの```` ```mermaid ```` ブロック直後に画像リンクを一度だけ手動で埋め込んでおく。画像リンクの形式は`![...](https://raw.githubusercontent.com/<repo>/docs-diagrams/latest/<ファイル名>)`である。すると、ドキュメント本体からも常に最新のレンダリング結果を確認できる（詳細は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)「1. CIワークフロー」参照）
- `enable_text_lint`: ESLint・stylelintはコード向け、CodeQLはセキュリティ向けの静的解析である。これに対し、こちらはMarkdownドキュメントの文章品質（文体の不統一・表記ゆれ等）を検知する（[bamiyanapp/dev-standards#436](https://github.com/bamiyanapp/dev-standards/issues/436)）。共有設定（`textlint.config.cjs`）はdev-standardsからsymlinkで配布するため、参照側リポジトリはこのjobの有効化と`text_lint_paths`の指定のみでよい
- `enable_dead_link_check`: ドキュメントのリファクタリング・ファイル移動・リネームでリンク切れが発生することがある。この種のリンク切れは`text-lint`・`doc-duplication-check`では検知できないため、別ジョブとして提供する（[bamiyanapp/dev-standards#603](https://github.com/bamiyanapp/dev-standards/issues/603)）。外部URL（`http`/`https`）は一時的な障害でCIが不安定になることを避けるため検証対象から除外し、相対パスのリンクのみを検証する
- `enable_secret_scan`: CodeQL（SAST）はコードの脆弱性パターンを検知するものである。これは誤ってコミットされた具体的な秘密情報（APIキー・トークン等）の検出とは別物のため、別ジョブとして提供する（[bamiyanapp/dev-standards#892](https://github.com/bamiyanapp/dev-standards/issues/892)）。gitleaks CLI本体（MIT）をバイナリ直接取得で使い、PRのbase_branchとの差分のみを対象にスキャンする。当初は`gitleaks/gitleaks-action`を使っていた。しかしv3から商用ライセンスが必要になり、組織（Organization）のリポジトリで使えなくなったため、CLI直接実行へ移行した（[bamiyanapp/dev-standards#1268](https://github.com/bamiyanapp/dev-standards/issues/1268)）。誤検知を許可する場合は、参照側リポジトリのルートに`.gitleaks.toml`を置いてallowlistを設定する。検知0件の場合も、スキャン対象コミット数をJob Summaryへ出力する（issue #1307）。リポジトリ全体の履歴まで遡及してスキャンする場合は、別ワークフロー（`reusable-secret-full-scan.yml`、後述）を併用する
- `enable_iam_actions_check`: 実装は`scripts/check-iam-actions.js`である。単体テストはDynamoDBをモックするため、権限の不足を検知できない。失敗を捕捉する実装では、アラームにも現れない。ソースの`new XxxCommand(`から、対応するIAM Actionを求める。例えば`UpdateCommand`なら`dynamodb:UpdateItem`である。`provider.iamRoleStatements`等に無ければ報告する。`dynamodb:*`は許可として扱う。IAMステートメントが見つからない構成、関数ごとにロールを持つ構成、SAMテンプレートは、何も報告しない。`TransactWrite`等は、内包する操作のActionの確認を促すだけである。導入時は`warn`で始める（[#1419](https://github.com/bamiyanapp/dev-standards/issues/1419)）
- `enable_security_headers_check`: CloudFrontディストリビューションを検査する。実装は`scripts/check-security-headers.js`である。`DefaultCacheBehavior`と`CacheBehaviors`の各要素の、`ResponseHeadersPolicyId`を確認する。ヘッダーの標準は[`security-headers-pattern.md`](security-headers-pattern.md)にある。除外は、`Metadata.DevStandardsSecurityHeadersExempt`へ理由を書く。理由の無い除外は違反になる。導入時は`warn`で始める。参照: [#1407](https://github.com/bamiyanapp/dev-standards/issues/1407)
- `enable_cdn_fonts_check`: 実装は`scripts/check-cdn-fonts.js`である。`fonts.googleapis.com`・`fonts.gstatic.com`を参照する行を、ファイル名・行番号つきで出す。同梱の方針と移行手順は、[`render-blocking-resources-pattern.md`](render-blocking-resources-pattern.md)を参照する。除外する行には、`dev-standards-allow-cdn-fonts`（理由を添える）と書く。テスト（`*.test.*`・`*.spec.*`）、`e2e`、`node_modules`、`dist`は検査しない。導入時は`warn`で始め、誤検知が無いことを確かめてから`fail`にする（[#1511](https://github.com/bamiyanapp/dev-standards/issues/1511)）
- `enable_eslint_rules_check`: 検査の内容と、必須ルールの一覧は、[`code-quality-conventions.md`](code-quality-conventions.md)の「必須ルールの検知」を参照する。実装は`scripts/check-eslint-rules.js`である
- `enable_email_scan`: gitleaksはメールアドレス（個人情報）を検知しない。追加行だけを`scripts/detect-hardcoded-email.js`で確認し、見つかればファイル名・行番号・伏せ字だけをJob Summaryへ出して失敗する（値はログへ出さない）。`example.com`・`noreply`・`users.noreply.github.com`等は除外する。任意の階層のロックファイル（`package-lock.json`・`yarn.lock`・`pnpm-lock.yaml`）も、依存パッケージの公開連絡先による誤検知を避けるため対象外にする（[#1731](https://github.com/bamiyanapp/dev-standards/issues/1731)）。意図的に残すアドレスは、参照側リポジトリのルートの`.email-allowlist`へ書く（1行に1つ。完全一致のアドレスまたは`@ドメイン`）。詳細は[`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md)を参照する（[bamiyanapp/dev-standards#1364](https://github.com/bamiyanapp/dev-standards/issues/1364)）
- `enable_dynamodb_protection_check`: DynamoDBテーブルのデータ保護設定を検査する。実装は`scripts/check-dynamodb-protection.js`である。検査項目は4つである。ポイントインタイムリカバリ、削除保護、`DeletionPolicy: Retain`、`UpdateReplacePolicy: Retain`を確認する。TTLが有効なテーブルは対象外とする。それ以外の除外は、リソースの`Metadata.DevStandardsProtectionExempt`へ理由を書く。理由の無い除外は違反になる。`AWS::Serverless::SimpleTable`は保護設定を指定できない。そのため未検査として一覧に出す。導入時は、既存のテーブルが違反になる。そのため`warn`で始める。是正後に`fail`へ切り替える（[#1402](https://github.com/bamiyanapp/dev-standards/issues/1402)）

### CI実行回数削減

| 入力 | 説明 | デフォルト |
|---|---|---|
| `skip_verification_on_push` | `true`かつ`push`イベントの場合、主要な検証系jobをスキップする | `false` |
| `enable_path_filtering` | `frontend_dir`/`backend_dir`配下の変更有無に応じて該当jobを選択的にスキップする | `false` |

- `skip_verification_on_push`: 対象のjobは次の2グループ（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)）。
  - `frontend-test`・`backend-test`・`package-test`・`standards-check`・`duplication-check`
  - `doc-duplication-check`・`architecture-check`・`text-lint`・`dead-link-check`
  - 前提の1つは、PRが`base_branch`と同期済みでなければマージ不可（up-to-date required）であることである。もう1つの前提は、Squash merge運用（マージ後のmainのツリーがPR headと完全に一致する）である。これら2つを前提にした最適化である。`pull_request`イベントで既に検証済みの内容を`push`側で再検証しない仕組みのため、この前提が成り立たない運用では有効化しないこと。
  - `frontend-e2e-test`・`render-mermaid-diagrams`は`push`イベントでのみ発生する副作用（`latest/`ベースラインの公開）を担う。そのためスキップ対象に含めない
- `enable_path_filtering`: 対象は次のjobである（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)）。
  - `frontend-test`・`backend-test`・`frontend-e2e-test`・`duplication-check`・`architecture-check`
  - ルート直下の`package.json`・`package-lock.json`・`.github/workflows/**`の変更は共通変更とみなす。いずれの判定でも「変更あり」を返す。`packages`入力使用時（package-testモード）は対象外（常に全ジョブを実行する）。`standards-check`・`text-lint`・`doc-duplication-check`はいずれもリポジトリ全体のチェックのため対象外（常に実行する）。変更検出自体が失敗した場合は安全側に倒し全ジョブを実行する

### 依存更新Risk判定

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_dependency_risk_summary` | 依存更新PRのRisk SummaryをPRコメントへ投稿する（`dependency-risk-summary` job） | `false` |
| `enable_dependency_risk_gating` | 適用リスクがhighのPRで`merge` jobによる自動マージを行わない | `false` |

判定フロー（flowchart付き）・各ルールの詳細は[`dependency-risk-judgment-renovate-logic.md`](dependency-risk-judgment-renovate-logic.md)を参照する。

### 補足

`frontend_dir`/`backend_dir`/`node_version`等のCI関連inputとは別に、semantic-releaseの実行に関する入力も存在する。具体的には`enable_release` / `semantic_release_node_version` / `base_branch`が該当する。加えて`enable_changelog_json` / `changelog_source_path`も該当する。`changelog_json_output_path` / `enable_shared_release_config`も同様である。これらは`reusable-cd.yml`側の入力であり、このワークフロー（`reusable-ci.yml`）には存在しない。[bamiyanapp/dev-standards#76](https://github.com/bamiyanapp/dev-standards/issues/76)でのメジャーバージョンアップに伴い削除した。同名の入力を`reusable-cd.yml`側に指定すること（下記）。

`secrets.BOT_TOKEN`（任意）を渡すことができる。これはcommitlintジョブのsubmodule取得や、`merge` jobでの実際のPRマージ（squash merge API呼び出し）で利用される。

## `reusable-cd.yml`

参照側の `.github/workflows/cd.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-cd.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。

- `base_branch`へのpush時、`release` jobがbase_branch上で直接semantic-releaseを実行する。バージョン自動採番・タグ付けを行い、GitHub Releaseを作成する
- 出力 `new_release_published` / `version` を呼び出し側のデプロイジョブの実行条件に利用できる
- `github.sha`（このpush自体のコミット）はバージョン更新前のコミットを指す。デプロイジョブのcheckout対象には、出力 `release_commit_sha`（base_branch上でバージョン更新が反映された実際のコミットSHA）を使うこと。`github.sha`をそのまま使うと、デプロイされるアプリのバージョン表示・changelogが常に1つ前のリリースのままになる（[bamiyanapp/karuta#1274](https://github.com/bamiyanapp/karuta/issues/1274)）

指定できる入力は以下の通り。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `enable_release` | base_branchへのpush後にsemantic-releaseを実行するかどうか。release運用をしないリポジトリはfalseを指定する | `true` |
| `semantic_release_node_version` | semantic-releaseの実行に使うNode.jsのバージョン。semantic-release本体やプラグインがfrontend/backendより新しいNode.jsを要求することがあるため別に指定する | `"26"` |
| `enable_shared_release_config` | semantic-releaseの共通設定（`release-config.cjs`の`buildReleaseConfig()`）を`release` job内で参照側リポジトリへコピーするかどうか。有効にする場合、参照側の`.releaserc.cjs`を`require("./release-config.cjs").buildReleaseConfig({...})`を呼び出す構成にする必要がある（`repositoryUrl`・`gitAssets`等のプロダクト固有値のみを渡す） | `false` |
| `enable_changelog_json` | `CHANGELOG.md`をJSON化するスクリプト（`scripts/convert-changelog-to-json.js`）をSemantic Releaseの直前にジョブ内で生成するかどうか。参照側リポジトリがこのファイルをsubmodule経由のシンボリックリンクとして持つ必要がなくなる（このジョブのcheckoutはsubmoduleを取得しないため、symlinkにすると壊れる） | `false` |
| `changelog_source_path` | 変換元の`CHANGELOG.md`パス（リポジトリルート基準）。`enable_changelog_json: true`の場合のみ使用 | `CHANGELOG.md` |
| `changelog_json_output_path` | 変換後のJSON出力先パス（リポジトリルート基準）。`enable_changelog_json: true`の場合のみ使用 | `frontend/src/changelog.json` |
| `enable_release_sbom` | リリース成立時、CycloneDX形式のSBOM（`package-lock.json`から生成）をGitHub Releaseのアセットとして添付するかどうか（issue #1306）。`reusable-ci.yml`側のPRごとのSBOM生成とは別物で、リリース済みバージョンのSBOMを恒久的に残す用途 | `false` |

`secrets.BOT_TOKEN`（任意）を渡すと、`release` jobでのバージョン更新コミット・タグのpush、GitHub Release作成に利用される。**`base_branch`へのpushがCDワークフローのトリガーとなる**。**そのため`enable_release: true`で運用する場合は`BOT_TOKEN`の設定を推奨する**（`GITHUB_TOKEN`によるpushはCDをトリガーしない）。

`enable_release: true`で運用する場合を考える。参照側リポジトリのルート`package.json`の`devDependencies`に、`semantic-release`本体と以下のプラグインが必要（issue #1267）。`release` jobは`npm ci`のみを行い、これらをインストールしない。不足している場合、`npx semantic-release`が`Cannot find module '@semantic-release/changelog'`等で即座に失敗する。

- `semantic-release`
- `@semantic-release/changelog`
- `@semantic-release/commit-analyzer`
- `@semantic-release/exec`
- `@semantic-release/git`
- `@semantic-release/github`
- `@semantic-release/npm`
- `@semantic-release/release-notes-generator`

## `reusable-codeql.yml`

参照側の `.github/workflows/codeql.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-codeql.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。参照側の`codeql.yml`自体の`on:`に`push`・`pull_request`・`schedule`（週次等の定期実行、コード変更が無い期間もクエリセット更新を検知するため推奨）を設定する。指定できる入力は以下の通り。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `languages` | CodeQLで解析する言語をJSON配列形式で指定する（例: `'["javascript-typescript"]'`）。GitHub Actions matrixとしてlanguageごとに展開される | `'["javascript-typescript"]'` |

CodeQLを必須チェックにするかどうかは参照側リポジトリのブランチ保護設定（Required status checks）側の責務である。このワークフロー自体は`reusable-ci.yml`の`merge` jobのマージ処理に関与しない。

## `reusable-backup-dynamodb.yml`

DynamoDBテーブルのオンデマンドバックアップを手動実行で取得する。参照側は`workflow_dispatch`トリガーを持つ薄いワークフローからこのワークフローを呼び出す構成にする（例: `.github/workflows/backup-dynamodb.yml`）。

```yaml
on:
  workflow_dispatch: {}

jobs:
  backup:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-backup-dynamodb.yml@v1.0.0
    with:
      table_names: '["my-table-a", "my-table-b"]'
    secrets:
      AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `table_names` | バックアップ対象のDynamoDBテーブル名をJSON配列形式で指定する | （必須） |
| `aws_region` | テーブルが存在するAWSリージョン | `ap-northeast-1` |
| `role_to_assume` | OIDCで引き受けるIAMロールのARN。指定するとアクセスキーを使わない（[`aws-oidc-deploy-pattern.md`](aws-oidc-deploy-pattern.md)） | （空） |

認証は、次のどちらかを選ぶ。`role_to_assume`を指定する（OIDC）か、`secrets.AWS_ACCESS_KEY_ID`・`secrets.AWS_SECRET_ACCESS_KEY`を渡す（長期キー）。どちらも無ければ、最初のstepで失敗する。両方あれば、OIDCを優先して警告する。OIDCのときは、呼び出し側のjobに`permissions: { contents: read, id-token: write }`が要る。このworkflowは`permissions`を宣言せず、呼び出し側の権限を引き継ぐため、長期キーの呼び出しは無変更で動く。結果はテーブルごとの成功/失敗・Backup ARNを表形式でJob Summaryへ出力する。オンデマンドバックアップはPITRと異なり自動削除されないため、不要になったら手動で削除すること。

## `reusable-rollback-to-stable.yml`

ブルーグリーン（stable/canary）デプロイパターン（[`blue-green-stage-pattern.md`](blue-green-stage-pattern.md)参照）で、管理者が問題を検知した際に再デプロイ無しで即座に全トラフィックをstableへ戻す。CloudFront FunctionsのKVSキー（既定`force_stable`）を`value`（既定`"true"`）へ設定する。`value: "false"`を指定すれば、通常運用（`canary_weight`による分散ルーティング）への復帰にも使える（karuta#1662）。呼び出し元は「ロールバック用」「復帰用」の2つの`workflow_dispatch`を用意するとよい。それぞれ固定の`value`を指定する別々のworkflowにする（誤って逆の値を指定する事故を避けるため）。

```yaml
on:
  workflow_dispatch: {}

jobs:
  resolve-kvs-arn:
    # KVS ARNの解決方法はプロダクトによって異なるため、呼び出し元側で解決する
    # （Serverless Framework/oslsのinfo出力、CloudFormationスタック出力等）
    ...
  rollback:
    needs: resolve-kvs-arn
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-rollback-to-stable.yml@v1.0.0
    with:
      kvs_arn: ${{ needs.resolve-kvs-arn.outputs.kvs_arn }}
    secrets:
      AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

### `.github/actions/check-rollback-staleness`（戻し忘れの検知）

kill switch（`force_stable`相当のKVSフラグ）をtrueに設定したまま長時間放置される事故（karuta#1663）を防ぐための複合アクション。KVS自体には設定時刻が無い。そのため、「trueを設定するworkflow」「falseへ戻すworkflow」それぞれの直近の成功実行履歴（GitHub Actions run history）を比較する。trueの実行の方が新しければ放置中と判定する（dev-standards#950）。kill switch自体は管理者が対処するまで持続させる設計のため、本アクションは検知のみを行い、自動でfalseへ戻す操作は行わない。1日1回のスケジュール実行（canary運用状態のドキュメント生成等）に組み込み、`stale`が`true`の場合はJob Summary・ドキュメントへ警告を表示する運用を想定する。

```yaml
- name: Check rollback staleness
  uses: bamiyanapp/dev-standards/.github/actions/check-rollback-staleness@v1.0.0
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    set-true-workflow: rollback-to-stable.yml
    set-false-workflow: clear-force-stable.yml
    max-age-hours: "24"
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `kvs_arn` | stableへ強制的に固定するフラグを保持するCloudFront KeyValueStoreのARN | （必須） |
| `kvs_key` | KVSキー名 | `force_stable` |
| `kvs_region` | KVSが存在するAWSリージョン | `us-east-1` |

falseへ戻す操作（通常運用への復帰）は本ワークフローの対象外。誤ってtoggleしてしまう事故を避けるため、意図的に「戻す」機能を持たせていない。復帰は自動昇格ワークフロー経由、または別途手動対応とする。KVS更新のCloudFrontエッジ拠点への伝播は非同期のため、実際の反映確認（HTTPリクエストでの動作確認等）は呼び出し元リポジトリ側で行う。

## `reusable-promote-canary.yml`

ブルーグリーン（stable/canary）デプロイパターンで、canaryデプロイから一定の猶予期間が経過した場合の処理を行う。管理者ロールバック（`force_stable`）が行われていなければ、canaryの内容をstableへ自動的に昇格し、canaryスタックを削除する。定期実行（`schedule`トリガー）を想定する。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `canary_stack_name` / `stable_stack_name` | backend canary/stableのCloudFormationスタック名 | （必須） |
| `kvs_arn` | `canary_weight`・`force_stable`・`canary_queue_pending`を保持するKVSのARN | （必須） |
| `grace_period_days` | 昇格までの猶予期間（日数） | `7` |
| `backend_working_directory` | backendの作業ディレクトリ | （必須） |
| `backend_deploy_command_stable` | canaryのコードでstableスタックを再デプロイ（昇格）するコマンド | （必須） |
| `backend_remove_canary_command` | 昇格後にcanaryスタックを削除するコマンド | （必須） |
| `backend_deploy_command_canary` | カナリア直列化（キュー機構）を使う場合、キュー待ちの更新を新しいcanaryへデプロイするコマンド | （省略可、空文字列でキュー処理自体を無効化） |
| `frontend_build_command_stable` / `frontend_build_command_canary` | フロントエンドをそれぞれstable/canary向けにビルドするコマンド（S3同期・CloudFront invalidationは本ワークフローが行う） | （省略可、空文字列でフロントエンド昇格自体を無効化） |
| `frontend_dist_dir` | フロントエンドのビルド成果物ディレクトリ | `frontend/dist` |
| `infra_stack_name` | S3バケット名・CloudFront distribution IDを取得するCloudFormationスタック名 | （`frontend_build_command_stable`使用時は必須） |
| `frontend_bucket_output_key` / `frontend_distribution_id_output_key` | 上記スタックのOutputKey名 | `FrontendBucketName` / `FrontendDistributionId` |
| `node_version` / `workspaces` | ビルド・デプロイに使うNode.jsバージョン・npm workspaces構成かどうか | `22` / `true` |
| `canary_exists_kvs_key` | canaryスタックの存否を伝えるKVSキー名（[bamiyanapp/dev-standards#876](https://github.com/bamiyanapp/dev-standards/issues/876)） | （省略可、空文字列でこのキーの更新を無効化） |

stableが緊急手動デプロイ等でcanaryより新しい場合、昇格を安全側にスキップしJob Summaryへ警告を出す（karuta issue #1411）。カナリア直列化（同時1件制限）を使わない場合は`backend_deploy_command_canary`を省略すればキュー処理自体が無効化される。

stableがcanaryより新しいと判定した場合（上記）、キュー待ちの有無に関わらずcanaryを強制的に最新化する。これはkaruta issue #1448、[bamiyanapp/dev-standards#878](https://github.com/bamiyanapp/dev-standards/issues/878)で対応した動作である。これにより、緊急デプロイ後にcanaryが古い内容のまま詰まり続ける状態を自動的に解消する。

`canary_exists_kvs_key`を指定した場合、昇格・canaryスタック削除後はこのキーをfalseへ更新する。キュー待ち更新をcanaryへ反映した後はtrueへ更新する。`/canary/`への明示アクセス時、CloudFront Functions側でcanaryスタックが存在しない状態への誤ルーティングを避けたい場合に使う。stableへフォールバックさせる用途を想定する（karuta issue #1489）。

## `reusable-canary-status.yml`

ブルーグリーン（stable/canary）デプロイパターンの現在の運用状態をJob Summaryへ出力する（issue #1196、#1199）。重み・ロールバック状態・キュー待ち・最終更新時刻・昇格予定日時を表示する。デプロイは一切行わない状態確認専用のworkflowである。`workflow_dispatch`での手動実行を想定する。

karutaの`canary-status.yml`を一般化したものである（#1199〜#1202で全機能を移植完了）。

backend URLの解決は本ワークフロー自身では行わない。`resolve-serverless-backend-url`複合action等で呼び出し元があらかじめ解決する。解決結果は`canary_backend_url`・`stable_backend_url`として渡す（`reusable-promote-canary.yml`と同じ分離方針）。これにより本ワークフローはcheckout・Node.jsセットアップが不要な軽量な構成を保っている。

```yaml
- name: canaryのbackend URLを解決する
  id: canary_url
  uses: bamiyanapp/dev-standards/.github/actions/resolve-serverless-backend-url@v1.0.0
  with:
    stage: canary
    working-directory: backend

- name: stableのbackend URLを解決する
  id: stable_url
  uses: bamiyanapp/dev-standards/.github/actions/resolve-serverless-backend-url@v1.0.0
  with:
    stage: stable
    working-directory: backend

- name: canaryの運用状態を可視化する
  uses: bamiyanapp/dev-standards/.github/workflows/reusable-canary-status.yml@v1.0.0
  with:
    canary_stack_name: myapp-backend-canary
    stable_stack_name: myapp-backend-stable
    kvs_arn: ${{ steps.kvs.outputs.arn }}
    grace_period_hours: 20
    canary_backend_url: ${{ steps.canary_url.outputs.backend-url }}
    stable_backend_url: ${{ steps.stable_url.outputs.backend-url }}
    frontend_domain: myapp.cloudfront.net
    self_ref: v1.0.0
    docs_output_path: docs/generated/canary-status.md
    rollback_set_true_workflow: rollback-to-stable.yml
    rollback_set_false_workflow: clear-force-stable.yml
    promote_workflow_file: promote-canary.yml
  secrets:
    AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
    AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `canary_stack_name` / `stable_stack_name` | backend canary/stableのCloudFormationスタック名 | （必須） |
| `kvs_arn` | `canary_weight`・`force_stable`・`canary_queue_pending`を保持するKVSのARN | （必須） |
| `grace_period_hours` | 昇格までの猶予期間（時間数）。`reusable-promote-canary.yml`の`grace_period_hours`と同じ値を指定すること | `20` |
| `aws_region` | CloudFormationスタックが存在するAWSリージョン | `ap-northeast-1` |
| `kvs_region` | KVS操作APIが存在するAWSリージョン | `us-east-1` |
| `canary_backend_url` / `stable_backend_url` | 各stageのbackendベースURL（`/get-version`エンドポイントを持つこと）。呼び出し元が解決して渡す | `""`（省略時はbackendバージョン表示を省略） |
| `frontend_domain` | frontendの`version.json`を配信するドメイン | `""`（省略時はfrontendバージョン表示を省略） |
| `canary_frontend_version_path` / `stable_frontend_version_path` | `frontend_domain`からの`version.json`の相対パス | `/canary/version.json` / `/stable/version.json` |
| `release_type_regex` | PR一覧へ含めるconventional commits種別を判定する正規表現 | `^(feat\|fix\|refactor)(\(\|!\|:)` |
| `self_ref` | チェックアウトするdev-standards自身のgitタグ。`docs_output_path`・`rollback_set_true_workflow`使用時に必須 | `""` |
| `docs_output_path` | Job Summaryと同内容を書き出すMarkdownファイルパス。指定すると`commit-via-pr`経由で自動コミットする | `""`（省略時はファイル出力しない） |
| `rollback_set_true_workflow` / `rollback_set_false_workflow` | force_stable（kill switch）をtrue/falseに設定するconsumer側workflowのファイル名。両方指定した場合のみ放置検知する | `""` |
| `rollback_max_age_hours` | force_stableがtrueに設定されてからこの時間を超えたら放置とみなす | `24` |
| `promote_workflow_file` | 直近の実行結果を表示する対象のpromote-canary系workflowファイル名 | `promote-canary.yml` |

backend/frontendのバージョンが不一致の場合（デプロイの部分失敗を示す異常値）は、Job Summaryへ両方を明示して警告表示する。

2種のPR一覧もJob Summaryへ表示する（karuta issue #1475・#1478・#1622・#1791相当）。「キューイング中の変更」は、canary最終更新以降にmainへマージされたPRである。「canaryに反映済み・stable昇格待ちの変更」は、stable/canaryの配信中バージョンのgitタグ同士のrangeで算出する。タグが解決できない場合はタイムスタンプ区間へフォールバックする。`release_type_regex`に一致しないコミット種別（chore・docs等）は一覧から除外する。

`rollback_set_true_workflow`・`rollback_set_false_workflow`を両方指定すると、force_stableの戻し忘れを検知する。検知には`check-rollback-staleness`複合actionを使う。放置時はJob Summaryへ警告表示する。

`docs_output_path`を指定すると、Job Summaryと同内容をリポジトリへコミットする。コミットには`commit-via-pr`を使う。これによりGitからも運用状態を確認できる（issue #1472相当）。いずれの機能も、ローカルのcomposite actionを参照するため`self_ref`の指定が必要になる。

## `reusable-dependency-full-scan.yml`

既存の`dependency-risk-summary` job（`reusable-ci.yml`）は、PRの`package-lock.json`差分に対してのみ動作する。このため、Renovateが更新PRを出さない限り一度も実行されない（issue #1095）。間接依存は親パッケージのバージョン範囲内で解決される。範囲外の新バージョンが必要な脆弱性修正は、Renovateが通常検知できない（`lockFileMaintenance`有効化後も残るギャップ、issue #1094参照）。

本ワークフローは更新PRの有無に関わらず、呼び出し元リポジトリで現時点でロックされている依存パッケージ全体（直接・間接問わず）を対象とする。スケジュール実行等で定期的にスキャンし、検知結果をトラッキング用issueへ反映する（新規作成、または既存issueの本文更新）。`reusable-dependency-deprecation-scan.yml`と同じ設計に揃える。

**`self_ref`は必須入力である**（`reusable-ci.yml`と同様。issue #1220・#1243）。`uses:`行で指定したタグ・ブランチ・コミットSHAと同じ値を、`with:`ブロックで明示的に渡す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `lockfile_path` | スキャン対象の`package-lock.json`のパス（リポジトリルート相対） | `package-lock.json` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] 依存パッケージの既知脆弱性検知（定期スキャン）` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: medium"]` |

`secrets.BOT_TOKEN`（任意）は、MTTR台帳のコミットの、PR作成・マージに使う。無ければ`github.token`を使う。
`GITHUB_TOKEN`によるPR作成が禁止された設定では、`github.token`が権限のエラーで失敗する（#1647）。その場合は渡す。

**呼び出し元のジョブには、`contents: write`・`issues: write`・`pull-requests: write`を渡す**。MTTR台帳のコミット（`commit-via-pr`）が、新しいブランチのpushとPRの作成・マージを行うためである。`contents: read`のままだと、`403`で毎日失敗する（#1497）。

検知した脆弱性の「検知〜解消までの対応時間（MTTR）」を自動で計測する（issue #1308）。実行ごとに台帳・履歴の2ファイルを更新する。台帳（`docs/generated/dependency-vulnerability-mttr-ledger.json`）はname+version単位の初回検知日時を保持する。履歴（`docs/generated/dependency-vulnerability-mttr-history.json`）は解消済みエントリを蓄積する。いずれも`commit-via-pr`でコミットする。トラッキングissue・Job Summaryの両方に、直近30日間に解消された件数・平均対応日数を表示する。「解消」の判定はスキャン結果からそのname+versionが消えたタイミングを使う。そのため、実際の修正コミット日時ではなくスキャン間隔（通常は日次）分の誤差を含む。

## `reusable-dependency-deprecation-scan.yml`

更新PRの有無に関わらず、現時点でロックされている依存パッケージ全体を対象とする。npm registryの`deprecated`フラグを定期スキャンする（issue #969）。`dependency-risk-summary` job（`reusable-ci.yml`）のdeprecated検知は更新PR起点である。そのため、後継バージョンが存在しないまま非推奨化されたパッケージ（Renovateが更新PRを作らないケース）を検知できない限界がある。本ワークフローはこの限界を補う。定期実行（`schedule`トリガー）を想定する。

**`self_ref`は必須入力である**（`reusable-ci.yml`と同様。issue #1220・#1243）。`uses:`行で指定したタグ・ブランチ・コミットSHAと同じ値を、`with:`ブロックで明示的に渡す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `lockfile_path` | スキャン対象の`package-lock.json`のパス | `package-lock.json` |
| `direct_only` | 直接依存のみを対象とするか（falseでtransitive依存まで含める） | `true` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] 依存パッケージのdeprecated（サポート終了）検知` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: medium"]` |

検知件数が0件になった場合、既存のトラッキングissueがあれば自動クローズする。

## `reusable-lambda-runtime-eol-scan.yml`

`serverless*.yml`に宣言されたLambdaのランタイムが、サポート終了に近いか、過ぎていないかを、定期的に確認する（issue #1371）。PR時の検査（`standards-check`の`lambda-runtime-eol.js`）は、PRが出ないリポジトリでは動かない。ランタイムの期限は、時間が経つだけで近づくため、定期実行で補う。`schedule`トリガーは、呼び出し側が用意する。

**`self_ref`は必須入力である**（他の定期スキャンと同じ）。`uses:`行のrefと同じ値を、`with:`で渡す。呼び出し側のjobに、`permissions: { issues: write }`が要る。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `warn_days` | サポート終了まで何日以内で検知とするか | `90` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル | `[自動] Lambdaランタイムのサポート終了検知` |
| `tracking_issue_labels` | issue新規作成時のラベル（JSON配列文字列） | `["bug", "priority: medium"]` |

期限は、[endoflife.date](https://endoflife.date/aws-lambda)から取得する。**取得に失敗したときは、issueを作成も更新もクローズもしない。** 「期限切れが無い」と「確認できなかった」を、区別するためである。検知が0件になれば、既存のトラッキングissueを自動でクローズする。

## `reusable-secret-full-scan.yml`

`reusable-ci.yml`の`secret-scan` jobは、PRのbase_branchとの差分のみを対象にスキャンする（既存履歴に残る過去の誤検知で詰まるリスクを避けるため）。このため、過去に誤ってコミットされ既にmainへマージ済みのシークレットは、PR差分スキャンの対象に一度も入らず検知できないギャップが生まれる（issue #1307）。

本ワークフローはリポジトリ全体の履歴を対象に定期スキャン（`schedule`トリガー）を行い、検知結果をトラッキング用issueへ反映する。`reusable-dependency-full-scan.yml`と同じ設計に揃える。

**`self_ref`は必須入力である**（`reusable-ci.yml`と同様。issue #1220・#1243）。`uses:`行で指定したタグ・ブランチ・コミットSHAと同じ値を、`with:`ブロックで明示的に渡す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] シークレット遡及スキャン（定期スキャン）` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: high"]` |

検知件数が0件になった場合、既存のトラッキングissueがあれば自動クローズする。シークレット本文自体はissue本文にもJob Summaryにも出力しない（redact済み）。ファイル・コミット・ルールIDのみを列挙するため、実際の機密情報かどうかは各リポジトリの担当者が確認する必要がある。対象は、コミットされた内容である。実行ログに出た値は、`reusable-actions-log-scan.yml`で点検する（導入手順と入力は[`public-repo-secrets-in-actions-pattern.md`](public-repo-secrets-in-actions-pattern.md)を参照）。

## `reusable-runtime-version-scan.yml`

既存のdependency-risk-summary・dependency-full-scanはいずれもnpmパッケージ（`package-lock.json`）専用である。AWS Lambda等のマネージドランタイムが実際にどのNode.jsパッチバージョンで稼働しているかはスコープ外だった（karuta#1880、CVE-2026-111497の調査で判明）。

本ワークフローは、呼び出し元が指定するエンドポイント群へ問い合わせる。各エンドポイントは稼働中プロセスの`process.version`を`{ "nodeVersion": "v22.23.4" }`形式で返す必要がある。実例はkarutaの`backend/handler.js` `/get-version`である。問い合わせた結果を、Node.js公式のリリース一覧（`nodejs.org/dist/index.json`）における同一メジャー系列の最新バージョンと比較する。

最新パッチより古いエンドポイントについては、Node.js security working groupが公開する脆弱性データベース（issue #1188）も照会する。参照先は`raw.githubusercontent.com/nodejs/security-wg/main/vuln/core/index.json`である。現在のバージョンが`vulnerable`範囲（npm semver range記法）に該当し、かつ`patched`範囲には該当しない（＝未パッチ）場合のみ対象とする。該当エントリのCVE ID・severityを、issue本文・Job Summaryの「既知の脆弱性（CVE）」列へ記載する。この照合には`semver`パッケージの`satisfies()`を使う。

**`self_ref`は必須入力である**（`reusable-ci.yml`と同様。issue #1220・#1243）。`uses:`行で指定したタグ・ブランチ・コミットSHAと同じ値を、`with:`ブロックで明示的に渡す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `endpoints` | スキャン対象のエンドポイント一覧（JSON配列文字列、`[{"name":"...","url":"..."}]`形式） | （必須） |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] ランタイムのNode.jsバージョン遅延検知（定期スキャン）` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: medium"]` |

検知件数が0件になった場合、既存のトラッキングissueがあれば自動クローズする。

既知の限界: 「最新パッチより古い」ことは、既知の脆弱性を持つことの確実な証明ではない（最新パッチが脆弱性修正を含まないメンテナンスリリースの場合も検知する、保守的な判定）。CVE照合を追加した後も、「既知の脆弱性（無し）」という表示は、上記データベース自体の更新ラグにより「現時点で未登録」という意味に過ぎない。Node.jsセキュリティリリース直後は、実際に対応が必要かどうかを人間が確認する必要がある。マネージドランタイム（AWS Lambda等）の場合、実際のパッチ反映状況は[AWS Lambdaのランタイムサポート・非推奨スケジュール](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html)を参照する。

## `.github/actions/github-pages-migration-page`（複合action）

ブルーグリーン（stable/canary）デプロイパターンで旧URL（GitHub Pages等）から新URLへ移行する際に使う。ビルドレスのkill switchページ（`index.html` + Service Worker）を生成する。既存のPWA用Service Workerがページをprecache済みの場合も考える。その場合も、生成したkill switch用SWへの差し替えでキャッシュを確実に破棄し新URLへ誘導する。

```yaml
- name: Generate migration page
  uses: bamiyanapp/dev-standards/.github/actions/github-pages-migration-page@v1.0.0
  with:
    product-name: "かるた読み上げアプリ"
    output-directory: github-pages-migration

- name: Deploy to GitHub Pages
  uses: bamiyanapp/dev-standards/.github/actions/deploy-github-pages@v1.0.0
  with:
    working-directory: github-pages-migration
    build-command: sed -i "s|__NEW_URL__|https://example.cloudfront.net/|" index.html
    artifact-path: github-pages-migration
```

| 入力 | 説明 |
|---|---|
| `product-name` | 移行ページに表示するプロダクト名 |
| `output-directory` | `index.html`・`sw.js`の出力先ディレクトリ |

生成される`index.html`内の`__NEW_URL__`は呼び出し元で実際のURLへ置換する（上記例では`deploy-github-pages`の`build-command`で`sed`置換している）。

## `.github/actions/notify-cd-failure`（複合action）

CDの失敗を、スマートフォンで気づける形で通知する（issue #1452）。固定タイトルの未解決issueがあればコメントし、無ければ起票する。実行のたびに新規issueを積み重ねない。同名のPRは、issueとして扱わない。

CDの最後に、`if: failure()`のjobで呼ぶ。`needs`には、CDの全jobを指定する。`issues: write`が要る。失敗した工程の名前と、直前に成功したrunのリンクを本文に書くには、`actions: read`も要る（無くても、通知は止まらず、その2点だけが載らない）。成功に戻ったことも記録するときは、2つ目の例のjobを足す（[#2058](https://github.com/bamiyanapp/dev-standards/issues/2058)）。未解決のissueがあれば、そこへコメントする。起票はしない。issueを閉じるかは、人が決める。

```yaml
notify-failure:
  if: failure()
  needs: [deploy-backend, deploy-frontend, smoke-test]
  runs-on: ubuntu-latest
  permissions: { issues: write, actions: read }
  steps:
    - uses: bamiyanapp/dev-standards/.github/actions/notify-cd-failure@vX.Y.Z
      with: { github-token: "${{ secrets.GITHUB_TOKEN }}" }
```

```yaml
notify-recovered:
  if: success()
  needs: [deploy-backend, deploy-frontend, smoke-test]
  runs-on: ubuntu-latest
  permissions: { issues: write }
  steps:
    - uses: bamiyanapp/dev-standards/.github/actions/notify-cd-failure@vX.Y.Z
      with: { github-token: "${{ secrets.GITHUB_TOKEN }}", status: success }
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `github-token` | `issues: write`を持つGitHub token | （必須） |
| `status` | `failure`（失敗を通知する）か、`success`（成功に戻ったことを、未解決のissueへコメントする） | `failure` |
| `title` | 通知issueのタイトル。同名のopen issueがあればコメントを追加し、無ければ起票する | `CD失敗` |
| `labels` | 起票時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い、型・重要度ラベルを付ける | `["bug", "priority: high", "cd-failure"]` |
| `line-channel-access-token` | 運用監視専用LINE Botのチャンネルアクセストークン（任意） | （空） |
| `line-user-id` | LINEの通知先ユーザーID（任意） | （空） |

出力は`issue-number`（コメントまたは起票したissue番号）である。LINEの2つの入力は、両方が指定されたときだけ送る。片方でも欠ければ、LINE通知だけをスキップする（CDの失敗報告自体は止めない）。

処理の本体は`notify.js`にあり、`notify.test.js`でghをスタブして検証している（起票・コメント・PRの除外）。

`reusable-cd.yml`へは組み込まない。`issues: write`を持つjobを足すと、`if:`で止めても、GitHubが権限を静的に検査する。許可していない呼び出し元は、起動失敗になる（[#1334](https://github.com/bamiyanapp/dev-standards/issues/1334)）。呼び出し元の`cd.yml`に、上記のjobを書く。

## `deploy-serverless`のデプロイパッケージ検証（`verify-package`）

`serverless package`で作ったzipを展開し、`serverless.yml`の全ハンドラを読み込めることを、デプロイ前に検証する（issue #1452）。symlink先の欠落や`package.patterns`の誤りで、zipからファイルが抜けても、`serverless package`は成功する。デプロイ後に、全関数が`Cannot find module`で起動に失敗する。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `verify-package` | `true`のとき、デプロイ前に検証する | `false` |
| `verify-package-forbid` | zipに含まれていてはならないファイルのglob（空白区切り。例: `*.test.js seed*.js`） | （空） |

CommonJSのハンドラは、Lambdaと同じ規則（`require(esm)`が無効）の子プロセスで読み込む（[#1485](https://github.com/bamiyanapp/dev-standards/issues/1485)）。`serverless.yml`の`provider.environment.NODE_OPTIONS`に`--experimental-require-module`があれば、そのフラグを付ける。ESMのハンドラ（`.mjs`、`type: module`）は、Lambdaも`import()`で読み込むため、対象外である。この再現を止めるには、スクリプトへ`--allow-require-esm`を渡す。

ハンドラの読み込み時に必要な環境変数は、呼び出し側の`env`で渡す。検証の本体は`scripts/verify-lambda-package.js`である。`package.individually: true`の構成は対象外である。

## `.github/actions/commit-via-pr`（複合action）

作業ツリー上の変更は、可能なら対象ブランチへ直接pushしてコミットする。Rulesets等で拒否された場合は「新ブランチへpush→PR作成→API経由でsquash merge」へ自動フォールバックする（issue #830）。`reusable-ci.yml`の`render-mermaid-diagrams`ジョブ（自動生成ファイルのコミット）で使用している。ジョブ実行中に他のPRが対象ブランチへマージされていてもコンフリクトしたまま放置されないよう、ブランチを切る前に最新の対象ブランチへ`git rebase -X ours`する処理を内蔵している。

```yaml
- name: Commit generated files via commit-via-pr
  uses: bamiyanapp/dev-standards/.github/actions/commit-via-pr@v1.0.0
  with:
    paths: docs/generated/report.md
    commit-subject: "chore: 生成レポートを更新する"
    push-token: ${{ secrets.BOT_TOKEN }}
    github-token: ${{ secrets.BOT_TOKEN != '' && secrets.BOT_TOKEN || secrets.GITHUB_TOKEN }}
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `paths` | コミット対象ファイルのパス（スペース区切り、複数可） | （必須） |
| `commit-subject` | コミットメッセージの1行目（subject） | （必須） |
| `commit-body` | コミットメッセージの本文 | `""` |
| `pr-title` / `pr-body` | フォールバック時に作成するPRのタイトル・本文 | `commit-subject` / `commit-body` |
| `branch-prefix` | フォールバック時に作成する新ブランチ名のprefix | `chore/commit-via-pr` |
| `base-branch` | コミット対象のブランチ | 現在のref |
| `push-token` | 直接pushに使うトークン。未指定の場合は直接pushを試みず常にPRフォールバックを使う | `""` |
| `github-token` | PR作成・squash merge・ブランチ削除に使うトークン | （必須） |

フォールバックのPRが、必須チェックの完了待ち（405）のまま、マージのリトライ上限に達しても、失敗にしない。警告とJob Summaryを出して終了する。PRは残り、参照側のCIの自動マージが、チェックの通過後にマージする（[#1500](https://github.com/bamiyanapp/dev-standards/issues/1500)）。件名にCIスキップ指定を付けないこと。付けると、必須チェックが付かず、PRがマージできない（[#1512](https://github.com/bamiyanapp/dev-standards/issues/1512)）。

対象ブランチへのpushで後続workflowをトリガーする必要がある場合、`push-token`には`secrets.GITHUB_TOKEN`ではなく`secrets.BOT_TOKEN`等を渡すこと。`GITHUB_TOKEN`によるpushは新たなworkflow実行を作らないためである。

## `.github/actions/generate-dev-standards-version-doc`（複合action）

参照側リポジトリが採用中のdev-standardsバージョンをREADME等へ表示する（issue #1197）。`.github/workflows/*.yml`内の`uses: bamiyanapp/dev-standards/...@vX.Y.Z`参照を走査し、対象Markdownファイル内のマーカー間へ書き込む。karuta issue #1898/#1899の実装を一般化したもの。

対象Markdownファイルへ、事前に以下のマーカー2行を含めておく必要がある。

```markdown
<!-- dev-standards-version:start -->
<!-- dev-standards-version:end -->
```

```yaml
- name: 採用中のdev-standardsバージョンをREADMEへ表示する
  uses: bamiyanapp/dev-standards/.github/actions/generate-dev-standards-version-doc@v1.0.0
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `markdown-path` | 更新対象のMarkdownファイルパス（リポジトリルート相対） | `README.md` |
| `workflows-dir` | dev-standards参照を走査するworkflowsディレクトリ（リポジトリルート相対） | `.github/workflows` |

workflowファイル間でバージョンが混在する場合（更新漏れ）は、特定のバージョンに丸めず不一致の旨を明示する。本actionは対象ファイルを書き換えるだけでコミットは行わないため、呼び出し元が`commit-via-pr`等でコミットする必要がある。
