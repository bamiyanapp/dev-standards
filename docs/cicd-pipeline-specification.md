# CI/CD Pipeline Specification（共通）

本ドキュメントは `.github/workflows/reusable-ci.yml` / `reusable-cd.yml` が提供する共通 CI/CD パイプラインの仕様を示す。

frontend/backend のビルド・デプロイ手順（デプロイ先、固有の環境変数など）はプロダクトごとに異なるため対象外である。参照側リポジトリの [`cicd-pipeline-specification.md`](cicd-pipeline-specification.md) に記載する。

## Architecture

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
graph TD
    A[PR] --> B[CI Workflow: reusable-ci.yml];
    B --> C[frontend-test / backend-test / frontend-e2e-test];
    C -->|Success| D[merge job: base_branchへSquash merge];
    D --> E[CD Workflow: reusable-cd.yml];
    E --> F[release job: base_branch上でSemantic Release実行];
    F --> G[（プロダクト固有）Deploy jobs];
    A -.-> H[CodeQL Workflow: reusable-codeql.yml];
    H -.-> I[analyze job: SARIFをSecurityタブへアップロード];
```

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![Architecture (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/cicd-pipeline-specification-1.png?beb71737bdbeb49528789ad5abe978120c826f13)

## 1. CI ワークフロー (`reusable-ci.yml`)
- **トリガー**: 参照側 `ci.yml` の `on` 設定に従う（通常 `base_branch` へのプッシュ、全プルリクエスト）
- **実行内容**:
  - `commitlint`: コミットメッセージがConventional Commits形式に従っているか検証する。`pull_request`イベントではPRタイトル自体も含む（Squash merge時にmainへ残る唯一のコミットの件名になるため）
  - `frontend-test`: frontend の Lint・Vitest テスト（カバレッジ集計付き）・ビルド
  - `backend-test`: backend の Lint・Vitest テスト（カバレッジ集計付き）
  - `package-test`（`packages`入力指定時、`frontend-test`/`backend-test`の代わりに実行）: 指定したパッケージ一覧を`strategy.matrix`で展開する。lint/test（`--if-present`）・任意のbuildを行う
  - 上記いずれのテストjobも、`coverage_threshold`（グローバルまたは`packages`内の要素ごと）が0より大きい場合を考える。この場合のみ「Check coverage threshold」ステップを実行する。閾値が0（既定）の場合はこのステップ自体を実行しない。このステップは`check-coverage-threshold`複合アクションで`coverage/coverage-summary.json`を読む。Job Summaryへカバレッジ表を表示し、閾値未満の指標があった場合はジョブを失敗させる。**`coverage_threshold`の開発共通標準の目標値は80%以上**（[bamiyanapp/dev-standards#425](https://github.com/bamiyanapp/dev-standards/issues/425)）。`e2e_coverage_threshold`（後述）・`duplication_threshold`と同種の方針である。新規に有効化するリポジトリは実測値が無い導入直後は`0`（ゲート無効・レポート表示のみ）から開始してよい。ただし実測後にその値のまま据え置いて固定化しない。テストケースを追加してカバレッジ自体を引き上げつつ、段階的に閾値を80%へ近づけることを目指す。既存で低い閾値を運用しているリポジトリも、直ちに80%へ上げる必要は無い。段階的な引き上げ方針を各リポジトリのIssueで管理する。

    この複合アクションは完全修飾パス＋固定タグで参照する。例: `uses: bamiyanapp/dev-standards/.github/actions/check-coverage-threshold@v1.6.1`。相対パス参照・動的ref解決はいずれもGitHub Actionsの制約（`uses:`は静的に解決可能な値のみ）に反する。そのため失敗する。dev-standardsの新しいリリースのたびに、この参照タグを手動で最新へ更新する必要がある。action.ymlの入力を追加・変更した場合は、このrefの更新も同じ変更セットで必ず行う。古いタグを放置すると新しい入力が無視され、判定がフォールバックする。検討した代替案・実際に起きた障害の詳細は[過去経緯](history/cicd-pipeline-specification-history.md#check-coverage-threshold複合アクション参照方式の3段階の失敗)を参照する。

    `backend-test`のTestステップでは`--no-isolate`・`--no-file-parallelism`・`--no-flush-bytecode`を使う。いずれもV8カバレッジ計測の非決定性を抑えるためのものである。具体的には、複数のテストファイルが同一ソースをimportする場合の集計崩れ、プロセス間マージの非決定性、bytecode flushingによる再コンパイルを想定している。`--no-isolate`は`frontend-test`には適用していない（モジュールスコープの状態がテストファイルごとに独立している前提で書かれているため、適用すると54件のテストが失敗する）。「Check coverage threshold」ステップにもTestステップと同様のattempt 1/2・2/2パターンを設けている。これは上記対策を講じてもなお、V8のカバレッジ計測が実行のたびに変動する非決定性がある。実CIでそれが解消しきらない場合に備えたものである。経緯・実測詳細は[過去経緯](history/cicd-pipeline-specification-history.md#カバレッジ計測の非決定性対策--no-isolate--no-file-parallelism--no-flush-bytecode)を参照する。
  - `frontend-e2e-test`（任意、`enable_e2e_test: true` の場合のみ）: Playwright による E2E テスト。**同時実行の上限（任意）**: 本番APIを叩くE2Eが重なって5xxが出るときに使う。`e2e_max_parallel`は1回の実行の中だけ、`e2e_repository_max_parallel`はリポジトリ全体で、同時に動くE2Eジョブの数を抑える。動き方と値の決め方は[`e2e-concurrency-pattern.md`](e2e-concurrency-pattern.md)を参照する。

    「Show E2E coverage」ステップは`coverage/coverage-summary.json`を読む。これは参照側リポジトリのPlaywright設定が実際にその形式で出力する構成になっていることが前提である。単に`enable_e2e_test: true`にしただけでは何も出力されず常にスキップされる。具体的な設定手順は[`e2e-coverage-pattern.md`](e2e-coverage-pattern.md)（`monocart-reporter`の導入・`shared/e2e/coverageFixture.js`）を参照する。**`e2e_coverage_threshold`の開発共通標準の目標値は80%以上**（[bamiyanapp/dev-standards#422](https://github.com/bamiyanapp/dev-standards/issues/422)）。新規に有効化する参照側リポジトリは、導入直後は実測値が無いため`0`（ゲート無効・レポート表示のみ）から開始してよい。ただし実測後にその値のまま据え置いて固定化しない。テストケースを追加してE2Eカバレッジ自体を引き上げつつ、段階的に閾値を80%へ近づけることを目指す。これは`duplication_threshold`の目標値5%以下（[bamiyanapp/dev-standards#416](https://github.com/bamiyanapp/dev-standards/issues/416)）と同種の方針である。実測値をそのまま閾値に据え置くラチェット方式だけでは低い状態が固定化されてしまう。`duplication_threshold`が21%のまま重複の蓄積を検知できなかった[bamiyanapp/examination#447](https://github.com/bamiyanapp/examination/issues/447)の教訓を踏まえたものである。既存で低い閾値（`0`・`10`等）を運用している参照側リポジトリは、閾値を直ちに80%へ上げる必要は無い。段階的な引き上げ方針を各リポジトリのIssueで管理すること（[bamiyanapp/examination#465](https://github.com/bamiyanapp/examination/issues/465)が先行例）。

    E2Eテストがスクリーンショットを撮影している場合、このjobは追加で次を行う（開発環境の制約「スマホオンリー」対応、[bamiyanapp/karuta#568](https://github.com/bamiyanapp/karuta/issues/568)）。撮影とは、後述の呼び出し規約に従い`<frontend_dir>/e2e-screenshots/`へPNGを書き出していることを指す。

    1. `e2e-screenshots/*.png`の存在を確認する（無ければ以降のステップはスキップ）
    2. `pull_request`イベントの場合、GitHub API（`pulls.listFiles`）でそのPRの変更ファイル一覧を取得する。取得結果は`<frontend_dir>/changed-files.json`へ書き出す（`continue-on-error: true`）。取得できない場合やイベントが`pull_request`以外の場合は後述の関連判定が常にフォールバックする
    3. `peaceiris/actions-gh-pages`で`e2e-screenshots`ブランチの`runs/<run_id>/`配下へPNGを公開する（`continue-on-error: true`）。このステップの失敗がE2Eテスト自体の成否判定を上書きしてはならないため
    4. `push`イベント（`base_branch`へのマージ後）の場合のみ、同じPNGを`e2e-screenshots`ブランチの`latest/`配下へも上書き公開する。`keep_files: true`だが同名ファイルはpublish_dirの内容で上書きされる。そのため`latest/`配下は常に直近の`base_branch`時点の内容になる（テスト名の変更・削除で参照されなくなった古いファイルが残り続ける点は許容している）。これが後述の画像diffのベースラインになる（[bamiyanapp/karuta#750](https://github.com/bamiyanapp/karuta/issues/750)）
    5. `pull_request`イベントの場合、`e2e-screenshots`ブランチの`latest/`配下を`sparse-checkout`で取得する（`continue-on-error: true`）。取得対象は前項の直近`base_branch`時点のスクリーンショットである。`e2e-screenshots`ブランチ自体が未作成の初回等はこのステップが失敗し、後続の画像diffは全件「ベースライン無し」＝新規扱いにフォールバックする
    6. 上記のチェックアウトに成功した場合、ローカル複合アクション`compare-e2e-screenshots`（後述）で新しいスクリーンショットと`latest/`の同名ファイルをピクセル単位で比較する。結果は`<frontend_dir>/screenshot-diff.json`へ`{name: "new"|"changed"|"unchanged"}`として書き出す
    7. 公開したPNGを`raw.githubusercontent.com`のURLとして埋め込んだMarkdownを組み立て、Job Summaryへ出力する。見出しには、同名の`<name>.caption.txt`（呼び出し側が任意で書き出すUTF-8プレーンテキスト）があればその内容を、無ければファイル名（`<name>`）をそのまま使う。手順6の`screenshot-diff.json`が存在する場合、`"unchanged"`と判定されたスクリーンショットは添付自体を省略する（[bamiyanapp/karuta#750](https://github.com/bamiyanapp/karuta/issues/750)）。末尾に省略件数を1行で示す。さらに、同名の`<name>.spec.txt`（撮影したスペックファイル名）・`<name>.title.txt`（撮影したテストケース名）がある。これと`<frontend_dir>/e2e/spec-source-map.json`（検証対象ソースパスの宣言）の両方が用意されている場合を考える。かつ手順2で変更ファイル一覧が取得できている場合は、その宣言パスと変更ファイル一覧を突き合わせる。重なりが無ければ`<details><summary>`で折りたたむ（[bamiyanapp/karuta#628](https://github.com/bamiyanapp/karuta/issues/628)、案A）。グルーピング・宣言の単位をテストケース単位まで細かくした経緯は[bamiyanapp/karuta#651](https://github.com/bamiyanapp/karuta/issues/651)を参照。判定材料のいずれかが欠けている場合は、無関係と誤判定して見落とすことを避けるため常に展開表示にフォールバックする
    8. `pull_request`イベントの場合、上記MarkdownをPRコメントとして投稿する

<!-- jscpd:ignore-start -->
<details>
<summary>E2Eスクリーンショット報告フロー（mermaid図）</summary>

```mermaid
flowchart TD
    Start[1. e2e-screenshots/*.pngの存在確認] --> Exists{存在するか}
    Exists -->|無い| Skip[以降のステップをスキップ]
    Exists -->|ある| GetFiles[2. PRの変更ファイル一覧を取得<br/>continue-on-error]
    GetFiles --> Publish[3. runs/run_id配下へPNGを公開<br/>continue-on-error]
    Publish --> IsPush{pushイベントか}
    IsPush -->|はい| PublishLatest[4. latest/配下へも上書き公開]
    IsPush -->|いいえ| CheckoutBase[5. latest/配下をsparse-checkoutで取得<br/>continue-on-error]
    PublishLatest --> BuildMd[7. Job Summary用Markdownを組み立て]
    CheckoutBase --> CheckoutOk{取得成功}
    CheckoutOk -->|成功| Diff[6. compare-e2e-screenshotsで<br/>ピクセル単位の差分比較]
    CheckoutOk -->|失敗| NoBaseline[全件をベースライン無し<br/>＝新規扱いにフォールバック]
    Diff --> BuildMd
    NoBaseline --> BuildMd
    BuildMd --> IsPR{pull_requestイベントか}
    IsPR -->|はい| Comment[8. PRコメントとして投稿]
    IsPR -->|いいえ| End[Job Summaryのみ]
```

</details>
<!-- jscpd:ignore-end -->

![E2Eスクリーンショット報告フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/cicd-pipeline-specification-2.png?beb71737bdbeb49528789ad5abe978120c826f13)

    Playwright HTMLレポート（アーティファクトzip）だけでは、特にスマートフォン版GitHubアプリからのダウンロード・展開が事実上できず閲覧しづらい。この仕組みにより、E2Eテストの視覚的な結果をJob Summary・PRコメント上で画像として直接確認できる。スマートフォンのブラウザ操作だけで完結する（CLAUDE.md「開発環境の制約（スマホオンリー）」参照）。

    **参照側リポジトリでの呼び出し規約**: `<frontend_dir>/e2e-screenshots/<name>.png`へPNGを書き出すヘルパー関数`captureScreenshot(page, testInfo, name, caption)`を各プロダクトのE2Eテストコード側に用意する。`caption`（第4引数、任意）を渡した場合は同名の`<name>.caption.txt`も書き出す。これによりJob Summary・PRコメントの見出しに日本語等の説明文を使えるようにする。`name`自体は`raw.githubusercontent.com`のURLの一部になるため、英数字のみのASCII安全な識別子にすること。日本語等の非ASCII文字を含めるとURLエンコードの問題が起き得るため、キャプションとして分離する。このヘルパー関数自体は`shared/e2e/screenshot.js`としてdev-standards側で提供している（[bamiyanapp/dev-standards#209](https://github.com/bamiyanapp/dev-standards/issues/209)）。`shared/pwa/`・`shared/ui/`と同様にsymlinkで参照側リポジトリへ共有できる。セットアップ方法は[`service-worker-update-pattern.md`](service-worker-update-pattern.md)の`sync-manifest.local.json`の節を参照する。参照側のディレクトリ構成に合わせて`{ source: "shared/e2e/screenshot.js", target: "<frontend_dir>/e2e/screenshot.js" }`を追加する。参照実装（最初の採用例）はkarutaの`frontend/e2e/screenshot.js`。CommonJSのe2eでは、同じ実装の`shared/e2e/screenshot.cjs`をsymlinkして`require`する（手書きコピーは、フォント待ち等の改善が届かずドリフトする。issue #1697）。E2E用の簡易サーバーでも、本番と同じフォント配信にすること。静的ページがフォントを読めないと、代替フォントで撮影される。

    **関連スクリーンショットの折りたたみ判定（任意、オプトイン）**: テストケース・スクリーンショット数が増えるとPRコメント・Job Summaryが常に全展開の状態で見にくくなる。以下の2つを両方用意した場合にのみ、そのPRの変更と無関係なグループを自動的に折りたたむ。
    - 呼び出し側のヘルパー関数が、撮影に使ったスペックファイル名（Playwrightの`testInfo.file`から自動取得できる。呼び出し側の追加対応は不要）を同名の`<name>.spec.txt`として書き出す。加えて、撮影したテストケース名（`testInfo.title`）を同名の`<name>.title.txt`として書き出す。書き出していれば、グループ化の単位はスペックファイル単位ではなく**テストケース単位**（`<spec>::<title>`）になる（[bamiyanapp/karuta#651](https://github.com/bamiyanapp/karuta/issues/651)）。`<name>.title.txt`が無い場合は従来どおりスペックファイル単位に留まる（後方互換）
    - `<frontend_dir>/e2e/spec-source-map.json`に検証対象ソースパス（リポジトリルート相対）を宣言する。値が配列の場合はスペックファイル単位の宣言として扱う（従来形式、例: `{"quiz-room.spec.js": ["frontend/src/views/QuizRoomView.jsx", ...]}`）。値がオブジェクトの場合はテストケース名をキーとするテストケース単位の宣言として扱う（例: `{"quiz-room.spec.js": {"admin judges a buzz": ["backend/quizRoomHandler.js"]}}`）。`<name>.title.txt`が無いスクリーンショットには後者の宣言は適用されない。宣言なしとして扱われ、常に展開表示にフォールバックする

    この2つのいずれか、または変更ファイル一覧の取得（`pull_request`イベントでの実行）のいずれかが欠けている場合は、機械的に判定する材料が無い。この場合は常に展開表示にフォールバックする（既存の呼び出し側に影響を与えない後方互換動作）。

    **前回バージョンとの画像diffによる添付省略（[bamiyanapp/karuta#750](https://github.com/bamiyanapp/karuta/issues/750)）**: 呼び出し側の追加対応は不要（`<name>.png`を書き出す既存の規約のみで動作する）。`.github/actions/compare-e2e-screenshots`複合アクション（`pixelmatch`・`pngjs`を使用、PRのみ実行）を使う。新しいスクリーンショットと`e2e-screenshots`ブランチの`latest/`配下（直近の`base_branch`時点）の同名PNGをピクセル単位で比較する。寸法が異なる場合や1ピクセルでも差があれば`"changed"`、完全一致なら`"unchanged"`、`latest/`に同名ファイルが無ければ`"new"`と判定する。`"unchanged"`と判定されたスクリーンショットのみPRコメント・Job Summaryへの添付を省略する。比較対象（`latest/`）自体は`push`イベント（`base_branch`へのマージ後）のたびに上書き公開されるため、常に「直近のbase_branchと比べて見た目が変わったかどうか」を表す。閾値判定ではなく単純な視覚的差分の有無のみを見る。そのため意図した見た目の変更であってもスクリーンショットは通常どおり表示される（レビュー時に見るべき差分を減らすのが目的であり、変更の可否を自動判定するものではない）。

    `shared/e2e/screenshot.js`はsymlink共有のため、`shared/pwa/`・`shared/ui/`と同様にバージョン固定の仕組みは無い。参照側リポジトリの`dev-standards`サブモジュール参照コミットを更新した時点で変更が反映される。プロダクト固有の値を持たない汎用コードであることを維持し、あるプロダクト向けの事情でこのファイルへ分岐を持ち込まないこと。プロダクト固有のカスタマイズが必要になった場合は、[`service-worker-update-pattern.md`](service-worker-update-pattern.md)の`UpdateNotifier.jsx`の節で述べているのと同様に、symlink化を見送りコピーして個別管理する。

    **認証を伴うE2Eでの参照側リポジトリ固有secretsの受け渡し（`E2E_SECRETS_JSON`、任意、[issue #371](https://github.com/bamiyanapp/dev-standards/issues/371)）**: [`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)が定める「E2Eはモックを作らず実際のAPIへ直結する」原則がある。この仕組みは、ログイン等の対話的な同意画面を伴うE2Eでもその原則を維持できるようにする。呼び出し元が`secrets.E2E_SECRETS_JSON`へ`{"KEY1":"value1","KEY2":"value2"}`形式のJSON文字列を渡すと、「Run E2E tests」ステップの直前でこれをパースする。値ごとに`::add-mask::`でログのマスク対象として個別登録する。その上で`$GITHUB_ENV`へ書き出す（JSON全体を1つのsecretとして登録するだけでは、パース後の個々の値がログのマスク対象にならないため）。キー名は`reusable-ci.yml`側では一切関知せず、参照側リポジトリが`npm run test:e2e`内で`process.env.<KEY>`として自由に参照できる。想定用途は、対話的なOAuth同意画面をPlaywrightで自動操作する代わりに、CI実行時にリフレッシュトークン等から事前に取得した実アクセストークンをブラウザへ注入することである。その先のAPI呼び出しは実際のAPIへ直結させる。同意画面の自動操作という不可能な部分だけを迂回し、それ以外は実APIに直結する設計である。未設定時は何も行わない（後方互換）。
  - `standards-check`は、任意のjobである（`enable_standards_check: true` の場合のみ有効）。参照側リポジトリの`sync-manifest.json`（＋`sync-manifest.local.json`）に基づくsymlink・コピーファイルの整合性を検知する。`node dev-standards/scripts/bootstrap.js`を使う。`sync-manifest.json`へ新しいsymlink対象が追加されるたびに問題が起きていた。参照側リポジトリの`dev-standards` submodule digest更新PR（Renovateが自動作成）が機械的に失敗する問題である（issue #606）。RenovateがGit submoduleの参照コミットを更新するのみで`bootstrap.js`を実行しないためである。この問題が繰り返し発生していたため、単なる`--check`（検知のみ）ではなく、まず`bootstrap.js`を適用モード（`--check`無し）で実行する。安全に自動修復できる項目（missingなsymlink・missingなcopy・管理区間マーカー付きdriftedなcopy）を実際に修正する。それ以外（BLOCKED・マーカー無しのdriftedなcopy等、人間の判断が必要なもの）はreport-onlyのまま残す設計になっている。安全性は[bamiyanapp/dev-standards#591](https://github.com/bamiyanapp/dev-standards/issues/591)で確立済みである。このjobのcheckoutステップは常に既定の`GITHUB_TOKEN`を使い、`BOT_TOKEN`の有効性に依存しない。以前は`BOT_TOKEN`が設定されていれば無条件にそれをcheckoutでも使っていた。しかし`BOT_TOKEN`が「設定されているが実際には無効（期限切れ等）」な場合にcheckout自体が失敗する。その結果、本来の目的（ドリフト検知）まで丸ごと機能不全になる問題があった。詳細は[bamiyanapp/dev-standards#610](https://github.com/bamiyanapp/dev-standards/issues/610)を参照。自動修復により変更が生じた場合のみ、`BOT_TOKEN`をPRブランチへの修正コミットのpushで個別に使う（`GITHUB_TOKEN`によるpushは新しいワークフロー実行をトリガーしないため）。`BOT_TOKEN`が未設定、または設定されているが無効でpushに失敗した場合は、pushを行わずこの実行自体を意図的に失敗させる。修復が必要なリンクの一覧と対処は、失敗の文面とJob Summaryに出る（[`bot-token-setup.md`](bot-token-setup.md)参照）。push自体に成功した場合も、この実行は意図的に失敗させる。新しいコミットが`pull_request: synchronize`イベントを起動し、その新しいCI実行で最初から検証をやり直す。これにより、同一実行内の他jobの結果（古いコミットに対する検証結果）を使って`merge` jobが誤ってマージしてしまう競合状態を避ける。自動修復できるドリフトが無い場合は、従来通り`--check`のみを実行し合否を判定する。`merge` jobは他のテストジョブと同様にこのjobの成功を待つ。
  - `duplication-check`（任意、`enable_duplication_check: true` の場合のみ）: SonarCloud相当の静的解析を代替する取り組みの一部である。詳細は[bamiyanapp/karuta#806](https://github.com/bamiyanapp/karuta/issues/806)を参照。CIネイティブなツールの組み合わせで実現する。`jscpd`（Rust製、依存なし）でリポジトリ全体のコード重複を検知する。対象は`.gitignore`に従い`node_modules`等を除外し、javascript/jsx/typescript/tsxのみとする。markdownレポーターの出力をJob Summaryへそのまま表示する。テストファイル（`*.test.*`・`*.spec.*`・`e2e`ディレクトリ配下）は`-i`で除外する。プロダクトコードのみを判定対象にする（[bamiyanapp/karuta#833](https://github.com/bamiyanapp/karuta/issues/833)）。テストコードの重複はセットアップ・アサーションの意図的な繰り返しであることが多く、プロダクトコードの重複とは性質が異なるため対象から外す。`duplication_threshold`が0（既定）の場合はレポート表示のみでゲートしない。0より大きい値を指定すると`jscpd`の`--threshold`により、重複率がその値を超えた場合にjob自体を失敗させる。`merge` jobは他のテストジョブと同様にこのjobの成功（またはスキップ）を待つ。**`duplication_threshold`の開発共通標準の目標値は5%以下**（[bamiyanapp/dev-standards#416](https://github.com/bamiyanapp/dev-standards/issues/416)）。新規に有効化する参照側リポジトリは、導入時点の実測値が5%を超えていてもその値をそのまま閾値へ据え置かない。共通化・symlink化等で実際に重複を減らした上で5%以下を目指す。導入時点の実測値をそのまま閾値にするラチェット方式（karuta#806・#833・#877）だけでは、重複の多い状態がそのまま固定化されてしまう。[bamiyanapp/examination#447](https://github.com/bamiyanapp/examination/issues/447)で、`duplication_threshold: 21`のまま重複が蓄積し検知できていなかったことが判明した。この教訓を踏まえている。既に高い閾値を運用している既存リポジトリは、直ちに5%へ下げる必要は無い。段階的な削減方針を各リポジトリのIssueで管理すること。

    SonarCloudが持つ「複雑度（cyclomatic complexity）」「コードスメル・保守性（cognitive complexity等）」への代替手段はある。具体的にはESLintの`complexity`ルール・`eslint-plugin-sonarjs`である。ESLintは、参照側の各パッケージの`lint`スクリプトで動かすため、このワークフローでは扱わない。共有設定を読み込む手順は、[`eslint-shared-config.md`](eslint-shared-config.md)を参照する。
  - `doc-duplication-check`（任意、`enable_doc_duplication_check: true` の場合のみ）: Markdownドキュメントの重複検知jobである。丸ごとのコピペ重複を検知する。詳細は[bamiyanapp/dev-standards#586](https://github.com/bamiyanapp/dev-standards/issues/586)を参照。`duplication-check`（コード向け）とは別のjobである。CLAUDE.mdと各`SKILL.md`で同じ禁止ルールを重複記載し、後から片方だけ更新されて文言がずれる（drift）事故が実際に発生したことが動機。`doc_duplication_paths`（カンマ/改行区切り、ディレクトリまたはファイルパス）で指定した対象へ`jscpd@5`をそのまま実行する。`duplication-check`と異なり`-f`によるフォーマット限定は使わない。`jscpd`の`-f markdown`は対象拡張子をmarkdownへ限定するのではなくリポジトリ全体を素通しで検知してしまう挙動が実機検証で確認された。そのため対象パス自体を`doc_duplication_paths`で絞り込む方式にした。ドキュメント内の埋め込みコードサンプル（```` ```js ````等のフェンス）は`jscpd`の自動判定により別フォーマットとして計上される。そのため、意図的に複数の完全なコード例を並べているドキュメントがある場合はその分の重複が閾値に乗る。トークン単位の厳密一致のみを判定するため、コピペではなく言い回しだけを変えた重複（パラフレーズ）は検知できない点も限界として明記する。`doc_duplication_threshold`が0（既定）の場合はレポート表示のみでゲートしない。`merge` jobは他のテストジョブと同様にこのjobの成功（もしくはスキップ）を待つ。
  - `architecture-check`（任意、`enable_architecture_check: true` の場合のみ）: 検知の穴を埋めるjobである。`complexity`・`sonarjs`（循環的複雑度）、`jscpd`（コード重複）に対する検知はあった。しかしモジュール間の依存方向（アーキテクチャ）違反を検知する仕組みが無かった（[bamiyanapp/dev-standards#523](https://github.com/bamiyanapp/dev-standards/issues/523)）。`dependency-cruiser`で循環依存を検知する。`frontend_dir`/`backend_dir`間の越境import（frontend側からbackend内部モジュールへの直接import等）も検知する。npm workspacesモノレポでは、GitHub側の機構だけではこの越境importを物理的に禁止できない。AI駆動開発（差分単位でしか見ない）では層違反がレビューをすり抜けて蓄積しやすい。共有ルール（`dependency-cruiser.config.cjs`）はdev-standardsのsubmoduleからsymlinkで配布する。詳細は[`code-quality-conventions.md`](code-quality-conventions.md)を参照。このためこのjobは`actions/checkout`時に`submodules: true`を指定する。`text-lint`と同様、dependency-cruiser本体は参照側リポジトリのdevDependenciesへ追加させない。job内で`npx --yes dependency-cruiser@16`により都度取得する。検知対象は`frontend_dir`・`backend_dir`のうち実在するディレクトリに限定する。単一パッケージ構成では越境importルールが該当せず循環依存の検知のみが働く。`merge` jobは他のテストjobと同様にこのjobの成功（もしくはスキップ）を待つ。
  - `text-lint`（任意、`enable_text_lint: true` の場合のみ）: textlintを実行するjobである。対象は`text_lint_paths`で指定したMarkdownファイル（リポジトリルート基準のglobパターン、カンマ/改行区切りで複数指定可）である。詳細は[bamiyanapp/dev-standards#436](https://github.com/bamiyanapp/dev-standards/issues/436)を参照。`textlint`（`textlint-rule-preset-ja-technical-writing`）で日本語文章の品質チェックを行う。ESLint・stylelintがコード（JS/CSS）向け、CodeQLがセキュリティ向けの静的解析である。これに対し、こちらはMarkdownドキュメントの文章そのもの（文体の不統一・表記ゆれ等）を検知する。textlintの共有設定（`textlint.config.cjs`）はdev-standardsのsubmoduleからsymlinkで配布する。詳細は[`code-quality-conventions.md`](code-quality-conventions.md)を参照。このためこのjobは`actions/checkout`時に`submodules: true`を指定する。stylelintと異なり、textlint本体・presetは参照側リポジトリのdevDependenciesへ追加させない。job内で`npx --yes -p textlint@<version>`・`textlint-rule-preset-ja-technical-writing@<version>`を都度取得する。これは`duplication-check`の`npx --yes jscpd@5`と同じ方式である。そのため、参照側リポジトリの追加セットアップは`enable_text_lint`・`text_lint_paths`の指定のみで済む。`standards-check`と同様、`frontend_dir`/`backend_dir`に限定されないリポジトリ全体のチェックのため`enable_path_filtering`の対象外（常に実行する）。`merge` jobは他のテストjobと同様にこのjobの成功（またはスキップ）を待つ。
  - `dead-link-check`は、任意のjobである（`enable_dead_link_check: true` の場合のみ有効）。Markdownドキュメント間の相対リンクが実際に存在するファイルを指しているかを検証する。対象は`dead_link_check_paths`で指定したMarkdownファイル（リポジトリルート基準のglobパターン、カンマ/改行区切りで複数指定可）である。詳細は[bamiyanapp/dev-standards#603](https://github.com/bamiyanapp/dev-standards/issues/603)を参照。`text-lint`（文体・表記ゆれ）・`doc-duplication-check`（重複検知）のいずれもリンク切れ自体は検知できない。そのため、ドキュメントのリファクタリング・ファイル移動・リネームで発生したリンク切れが放置されていた。`markdown-link-check`で各対象ファイルを1件ずつ検証する。外部URL（`http(s)://`）は一時的な障害でCIが不安定になることを避けるため`ignorePatterns`で検証対象から除外し、相対パスのドキュメント内リンクの検証に限定する。`text-lint`と同様、本体は参照側リポジトリのdevDependenciesへ追加させない。job内で`npx --yes markdown-link-check@<version>`により都度取得する。そのため、参照側リポジトリの追加セットアップは`enable_dead_link_check`・`dead_link_check_paths`の指定のみで済む。`merge` jobは他のテストjobと同様にこのjobの成功（またはスキップ）を待つ。
  - `doc-reachability-check`は、任意のjobである（`enable_doc_reachability_check: true` の場合のみ有効）。`dead-link-check`とは逆方向を検証する。リンク先が実在するかを検証するものではない。実在するドキュメントがどこからもリンクされていない「孤立ドキュメント」を検知する。詳細は[bamiyanapp/dev-standards#848](https://github.com/bamiyanapp/dev-standards/issues/848)を参照。`doc_reachability_entry_points`（既定`README.md`、カンマ/改行区切りで複数指定可）で入口ファイルを指定する。そこからMarkdownリンクを再帰的に辿って到達できる実在ファイルの集合を求める。`doc_reachability_paths`（globパターン、`**`対応）で指定した対象ファイルの集合との差分（未到達ファイル）があれば失敗する。中間ハブドキュメント（例: karutaの`docs/generated/README.md`が個別の生成ドキュメントへのリンク一覧を持つ構成）経由の間接到達もある。この場合も、入口から連続してリンクを辿れる限り到達可能と判定する。Node.js標準機能のみでスクリプトをjob内にインライン展開している。`npx`での外部パッケージ取得も不要である。既存の`require-doc-link.js`（textlintルール、issue #786）は書式チェックに過ぎない。「既に本文中で言及されているパスがコード書式のままMarkdownリンクになっていない」ケースのみを対象とする。一切言及されていないファイルは検知できない。本jobはその穴を埋める。`merge` jobは他のテストjobと同様にこのjobの成功（またはスキップ）を待つ。
  - `checks-gate`は、`merge` jobが待つ任意のチェックの結果を集約するjobである。いずれかが`failure`または`cancelled`なら失敗し、成功・スキップなら成功する。以前は、`merge`のif式に、`!contains(['failure', 'cancelled'], needs.<job>.result)`を並べていた。項目が増えると、actionlint（wasm版）が、エラー内容も出さずに異常終了する限界に達した（issue #1402・#1421の作業中に、1項目の追加で2回発生）。**任意のチェックを足すときは、`checks-gate`の`needs`へ足す。`merge`のif式には足さない。**
  - `secret-scan`は、任意のjobである（`enable_secret_scan: true` の場合のみ有効）。PR差分に誤ってコミットされた認証情報（APIキー・トークン・秘密鍵等）を検知する。詳細は[bamiyanapp/dev-standards#892](https://github.com/bamiyanapp/dev-standards/issues/892)を参照。CodeQL（SAST）はコードの脆弱性パターンを検知するものであり、ハードコードされた具体的な秘密情報の検出とは別物のため、別jobとして提供する。`gitleaks/gitleaks-action`を使い、`pull_request`イベント時にPRのbase_branchとの差分のみを対象にスキャンする。リポジトリ全履歴を毎回スキャンすると、既存履歴に残る過去の誤検知で詰まるリスクがあるため、既定では差分スキャンのみに限定する。誤検知を許可する場合は、参照側リポジトリのルートに`.gitleaks.toml`を置いてallowlistを設定する。`merge` jobは他のテストjobと同様にこのjobの成功（またはスキップ）を待つ。 セキュリティ検査の`enable_*`が未有効の場合は、`standards-check`が警告する。方針は[`security-checks-default-on.md`](security-checks-default-on.md)を参照する。
  - `bundle-size-check`は、任意のjobである（`enable_bundle_size_check: true` の場合のみ有効）。frontendのビルド後JSバンドルサイズを`size-limit`で計測し、結果をPRコメント・Job Summaryへ投稿する。詳細は[bamiyanapp/dev-standards#893](https://github.com/bamiyanapp/dev-standards/issues/893)を参照。コードカバレッジ・`duplication-check`・`architecture-check`等の既存チェックは、依存追加・コード肥大化によるバンドルサイズの退行を検知できない。PWA・モバイル中心のプロダクトではバンドルサイズの肥大化がロード時間に直結するため、継続的な監視が有効である。計測対象・固定の上限（バイト数）は参照側リポジトリの`size-limit`設定（`package.json`の`size-limit`フィールド、または`.size-limit.json`）に委ねる。本job自体は閾値を一切持たない。有効化する参照側リポジトリは`frontend_dir`配下に`size-limit`パッケージ（devDependency）を追加し、計測対象のビルド成果物パスを宣言しておく必要がある。`enable_path_filtering`有効時は`frontend_dir`配下の変更が無いPRではスキップする。`dependency-risk-summary`と同様、あくまで情報提供である。各ステップは`continue-on-error: true`のため、このjobの失敗が`merge` jobをブロックすることはない。
  - `lighthouse-ci`は、任意のjobである（`enable_lighthouse_ci: true` の場合のみ有効）。ビルド済みのfrontendをローカルでホストし、Lighthouse CI（`@lhci/cli`）でパフォーマンス・アクセシビリティ・SEO等のスコアを計測する。結果はPRコメント・Job Summaryへ投稿する。PWAカテゴリはLighthouse 10以降で廃止されており計測対象に含まれない（karuta#1758で確認）。詳細は[bamiyanapp/dev-standards#942](https://github.com/bamiyanapp/dev-standards/issues/942)を参照。既存のチェックには性能観点の自動監視が無く、バンドルサイズ増加によるロード時間悪化・Service Worker設定の崩れ等の退行が気付かれないまま本番へデプロイされる可能性があった。計測対象URL・起動コマンド・退行検知の方針（固定閾値方式か前回比較方式か）は参照側リポジトリの`lighthouserc.json`（`collect`・`assertions`）に委ねる。本job自体は閾値を一切持たない。有効化する参照側リポジトリは`frontend_dir`配下に`@lhci/cli`パッケージ（devDependency）と`lighthouserc.json`を用意しておく必要がある。既定（`enable_lighthouse_ci_gating: false`）では`bundle-size-check`と同様、あくまで情報提供である。各ステップは`continue-on-error: true`のため、このjobの失敗が`merge` jobをブロックすることはない。`enable_lighthouse_ci_gating: true`の場合は、`lighthouserc.json`の各assertionsを`"error"`レベルに設定する。この設定により、スコアが閾値を下回ると`merge` jobをブロックする（karuta#1762で実機確認）。`"warn"`のままではassertion自体が失敗しないため、本入力を有効にする場合は必ず`"error"`へ変更すること。

PRコメントのサマリーは、既定では起動成否・ヘルスチェック・assertion結果のみを示す。Performance/Accessibility/Best Practices/SEOの実際のスコア数値自体は、以前は含まれていなかった。[bamiyanapp/dev-standards#1047](https://github.com/bamiyanapp/dev-standards/issues/1047)で追加された。カテゴリ別スコア表をサマリーへ含めるには、参照側リポジトリの`lighthouserc.json`で`upload.target: "filesystem"`を設定する必要がある。設定例は[`reusable-workflows-reference.md`](reusable-workflows-reference.md)を参照。この設定が無い場合、lhciはスコアレポート（`manifest.json`）をローカルへ書き出さない。そのため、スコア表は「不明」表示になる。
  - `render-mermaid-diagrams`（任意、`enable_mermaid_render: true` の場合のみ）: mermaid図をPNGへ事前レンダリングするjobである。GitHubのMarkdownビューア自体は```` ```mermaid ```` フェンスをネイティブにレンダリングする。しかしPR差分ビュー・GitHub CLI/API経由でのファイル取得等では単なるテキストとして表示され図として確認できない（[bamiyanapp/karuta#824](https://github.com/bamiyanapp/karuta/issues/824)）。`mermaid_doc_paths`で指定したMarkdownファイルから```` ```mermaid ```` ブロックを抽出する。`.github/actions/render-mermaid-diagrams`複合アクション（`@mermaid-js/mermaid-cli`使用）でPNG画像へ事前レンダリングする。Markdown側のmermaidソース自体は書き換えない。

    出力形式は当初SVGだった。しかしGitHubモバイルアプリで埋め込み画像をタップしても拡大表示できない問題があった（SVG形式が画像ビューアのタップ拡大表示に対応していないため）。標準的な画像ビューアとの互換性が高いPNGへ切り替えた（[bamiyanapp/karuta#837](https://github.com/bamiyanapp/karuta/issues/837)）。あわせて、```` ```mermaid ```` ソースブロック自体はレンダリング済み画像がある場面では読む必要が無く冗長である。そのため、埋め込み側（各ドキュメント）で`<details><summary>`により折りたたむ運用とする。

    GitHub Actionsの`ubuntu-latest`ランナーには日本語（CJK）フォントが既定でインストールされていない。そのため、レンダリング結果の日本語ラベルが文字化け（tofu表示、`□`の連続）する問題があった（[bamiyanapp/karuta#849](https://github.com/bamiyanapp/karuta/issues/849)）。そのため、`render-mermaid-diagrams`複合アクション内で`mmdc`実行前に`fonts-noto-cjk`パッケージを`apt-get install`している。

    mmdcの既定解像度（devicePixelRatio相当）のままだと複雑な図では文字が潰れて読みにくい。またGitHubモバイルアプリの画像ビューアは画像の上下端にヘッダー・フッターのUIを重ねて表示する。そのため、図の内容が端まで達していると一部が見切れる問題があった（[bamiyanapp/dev-standards#388](https://github.com/bamiyanapp/dev-standards/issues/388)）。前者は`mmdc`の`-s`（puppeteerのscale factor）オプションで出力PNGの物理ピクセル数を上げることで解消している。後者はmmdc実行後にImageMagickの`convert`で白背景の余白（上下は特に広め）を追加することで解消している。

    公開先は2段階（E2Eスクリーンショット報告機能と同じ構成）。`runs/<run_id>/`配下へは実行のたびに公開し、Job Summary・PRコメント（`pull_request`イベントのみ）へその場限りの確認用として埋め込む。加えて、`push`イベント（`base_branch`へのマージ後）のたびに`latest/`配下へ上書き公開する。こちらのURLを、対象Markdownファイル自身の```` ```mermaid ```` ブロック直後へ`![...](...)`として恒久的に埋め込んでおく。URLは`https://raw.githubusercontent.com/<repo>/docs-diagrams/latest/<ファイル名>`である。これにより、PRコメントというその場限りの確認手段だけでなく、ドキュメント本体を開いた際にも常に最新のレンダリング結果を確認できる。埋め込みは最初の1回のみ手動で行えばよい。以後は`latest/`側の画像内容が自動更新されるためMarkdown側の再編集は不要である。

    `pull_request`イベントでは、`mermaid_doc_paths`で指定したファイルがそのPRで実際に変更されたかを判定する。変更が無ければレンダリング自体をスキップする（無関係なPRでの無駄なChromiumセットアップ・同じ画像コメントの繰り返しを避けるため）。判定できない場合（`push`イベント、または変更ファイル一覧の取得に失敗した場合）は、見落としを避けるため常に実行する側にフォールバックする。`merge` jobは他のテストjobと同様にこのjobの成功（もしくはスキップ）を待つ。

    `latest/`公開後、`docs-diagrams/latest/<ファイル名>`へのリンクを含む`mermaid_doc_paths`対象ファイルを更新する。対象ファイルへ、キャッシュバスティング用のクエリ文字列（コミットSHA）を自動付与する。この変更はコミットし直す（`push`イベントのみ、[bamiyanapp/dev-standards#723](https://github.com/bamiyanapp/dev-standards/issues/723)）。追従PRの件名に`[skip ci]`は付けない。付けると、必須チェックを求めるリポジトリでは、チェックが付かずマージできない（[#1512](https://github.com/bamiyanapp/dev-standards/issues/1512)）。`pull_request`イベントでは、PRのブランチへ、botがpushしない。以前（[#1194](https://github.com/bamiyanapp/dev-standards/issues/1194)）はpushしていたが、そのpushに対するCIが、`actor`が`github-actions[bot]`扱いになり、承認待ち（`action_required`）で止まった。`BOT_TOKEN`でpushし、作者を人にしても解消しなかった（[#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)）。マージ後の追従PRに一本化している。追従PRの件名に、CIスキップ指定は付けない。付けると、必須チェックを求めるリポジトリでは、チェックが付かずマージできない（[#1512](https://github.com/bamiyanapp/dev-standards/issues/1512)）。`raw.githubusercontent.com`自体は`Cache-Control`に従い最新内容を返す。しかしGitHubのMarkdownレンダリング画面が経由する`camo.githubusercontent.com`は固定URLをキャッシュキーとする。そのため長時間ステイルな内容を返し続けることがある。URLを毎回変えることでcamo側に新しいキャッシュエントリとして扱わせる。

    まず`BOT_TOKEN`で`base_branch`へ直接pushを試みる。参照側リポジトリが`base_branch`にブランチ保護ルールを設定している場合がある。例えばGitHub Rulesets等で「Changes must be made through a pull request」を設定している場合である。この場合、直接pushは`GH013: Repository rule violations`で拒否される。GitHub Actions経由のgit push（HTTPS smart protocol）に対してはbypass actorsが正しく評価されない挙動が実機で確認されている。検証の詳細は[過去経緯](history/cicd-pipeline-specification-history.md#bot_token直接pushのbypass問題の実機検証経緯)を参照する。後に、別の原因が判明した（[#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)）。`actions/checkout`が残す`GITHUB_TOKEN`の認証ヘッダーが、URLへ埋めたトークンより優先され、pushの主体が`github-actions[bot]`になる。この直接pushは、認証ヘッダーを空の値で上書きして行う。bypassが評価されなかった原因もこれである可能性があるが、未検証である。

    そのため、直接pushの成否を実際にorigin側のコミットと比較して判定する（`reusable-cd.yml`の`release` jobの`check-release`ステップと同じ方式）。反映されていない場合は「PR経由」のフォールバックへ切り替える（`release` jobと同じ方式、[dev-standards#44](https://github.com/bamiyanapp/dev-standards/pull/44)）。具体的には、新しいブランチへpush・PR作成・API経由でのsquash mergeという手順である。PRのマージ自体がAPI経由の操作であり「変更は必ずPR経由」のルールを満たすため、bypass設定に依存しない。参照側リポジトリがブランチ保護ルールを持たない場合（dev-standards自身等）は直接pushがそのまま成功する。そのためこのフォールバックは実行されず不要なPRは作られない。
  - `merge`（`enable_auto_merge: true`（デフォルト）の場合のみ）: PR の場合、テスト成功後に自動マージする。マージ方式は`base_branch` へのSquash mergeで、作業ブランチも削除する。バージョン計算・タグ付け・GitHub Release作成は行わない（`reusable-cd.yml` 側に移動、後述）（マージの前に、コードスキャンの結果も確かめる。[詳細](auto-merge-code-scanning-gate.md)）。マージの後に、配信などのworkflowを起動できる（`post_merge_workflows`。[詳細](post-merge-workflows-pattern.md)）
  - このジョブは **`merge-queue-<repository>` という固定名の `concurrency` グループで直列化**されている。複数 PR が同時にマージされても順番に処理される（キャンセルはされない）
  - `enable_auto_merge: false` を指定すると `merge` job がスキップされ、CI チェックのみを行う。マージは人手で行う必要がある
  - 下書き（draft）のPRは、CIが成功しても自動マージしない（[#1532](https://github.com/bamiyanapp/dev-standards/issues/1532)）。`risk: high`・workflowやインフラ等の変更・許可リストに無い作成者のPRは、自動マージせず、人の確認を残す（[自動マージ方針](repository-security-settings.md#自動マージ方針)）。許可リスト（`auto_merge_allowed_authors`）の例は、`"bamiyanapp,renovate[bot],github-actions[bot],claude[bot]"`である。自動着手を使う参照側は、`claude[bot]`を足す（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）
  - 下書きを通常のPRにした時にCIを再実行するには、呼び出し側の`ci.yml`で`on.pull_request.types`へ`ready_for_review`を足す
  - 足していない参照側では、通常のPRにした後、次のpushまでマージされない

**複数アプリ向けの1 job per appパターンでのマージ（[issue #421](https://github.com/bamiyanapp/dev-standards/issues/421)）**: `reusable-ci.yml`を独立して複数回呼び出す構成を指す。`frontend_dir`はmatrix非対応でスカラー値のみである。E2E対象アプリが複数ある場合、参照側の`ci.yml`が`reusable-ci.yml`を独立した複数のjob（例: `ci`・`e2e-app2`）として呼び出す構成を取ることがある。この場合、各呼び出しがそれぞれ**別々の`merge` job**を持つ。`enable_auto_merge: true`のままだと、片方の呼び出しが自身の完全な成功を確認して先にマージしてしまう。もう片方がまだ失敗中・実行中でもPRがマージされてしまう。この構成を取る場合は、以下のようにする。

1. `reusable-ci.yml`への全呼び出しに`enable_auto_merge: false`を指定する（各呼び出し自身のmerge jobを無効化する）
2. 呼び出し側の`ci.yml`に、全呼び出しの完了を`needs`で待つ専用のgate jobを追加する。このjobから`.github/actions/merge-pr`複合アクションを直接呼び出す。`uses: bamiyanapp/dev-standards/.github/actions/merge-pr@<tag>`（完全修飾形式、静的なタグ文字列を指定）とする。`with: github-token`には`merge` jobと同様に`BOT_TOKEN`（未設定時は`GITHUB_TOKEN`）を渡す
3. gate jobの`if:`条件で、全呼び出しの各jobの結果（`needs.<job>.result`）を判定する。判定方式は`reusable-ci.yml`内部の`merge` jobと同じである（`skipped`は許容し`failure`・`cancelled`は拒否する）

**`skip_verification_on_push`（任意、既定`false`）**: CI/CD実行回数・実行時間削減バックログ（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)③）の対応。`true`かつ`push`イベント（`base_branch`への直接push、Squash merge後の`push-to-main`等）の場合を考える。この場合、`frontend-test`・`backend-test`・`package-test`をスキップする。`standards-check`・`duplication-check`・`doc-duplication-check`・`architecture-check`もスキップする。これらのjobは、PRが「`base_branch`と同期済みでなければマージ不可」（up-to-date required）という前提のもとSquash mergeされる運用を前提にしている。この運用では、マージ後のmain上のツリーが直前の`pull_request`イベントで検証済みのPR head内容と完全に一致する。そのため、push側での再実行が構造的に冗長であることを利用した最適化である。**この前提（up-to-date必須化＋Squash merge運用）が成り立たない参照側リポジトリでは有効化しないこと**。`frontend-e2e-test`・`render-mermaid-diagrams`という2つのjobがある。それぞれE2Eスクリーンショットの`latest/`ベースライン公開・mermaid画像の`latest/`公開を担う（前述）。これら2つは、いずれも`push`イベントでのみ発生する副作用を担う。この副作用とは、後続のPRが参照するベースラインの更新である。そのため、このスキップ対象には含めない。

**`enable_path_filtering`（任意、既定`false`）**: CI/CD実行回数・実行時間削減バックログ（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)⑤）の対応。`true`の場合、新規`detect-changes` jobが`dorny/paths-filter@v3`で`frontend_dir`/`backend_dir`配下の変更有無を検出する。`frontend-test`・`backend-test`・`frontend-e2e-test`・`duplication-check`・`architecture-check`のjobがある。それぞれ該当する変更が無い場合にスキップされる。ルート直下の`package.json`・`package-lock.json`・`.github/workflows/**`の変更はfrontend/backend双方の「変更あり」とみなす。これは共通依存・ワークフロー自体の変更時に必要なチェックを取りこぼさないためである。`packages`入力使用時（package-testモード）はパッケージ単位の変更検出が未対応である。そのため対象外とし、常に全jobを実行する。`standards-check`（`sync-manifest.json`に基づくリポジトリ全体のsymlink整合性チェック）がある。`doc-duplication-check`（Markdownドキュメント重複検知）もある。これらは`frontend_dir`/`backend_dir`に限定されない。そのため対象外とし常に実行する。`detect-changes` job自体の実行が失敗した場合（GitHub側の一時的な障害等）は安全側に倒す。frontend/backendとも「変更あり」として全jobを実行する。

入力パラメータの全体は[`reusable-workflows-reference.md`](reusable-workflows-reference.md)を参照する。semantic-releaseの実行に関する入力は`reusable-cd.yml`側にある。具体的には`enable_release` / `semantic_release_node_version` / `base_branch`が該当する。加えて`enable_changelog_json` / `changelog_source_path`も該当する。`changelog_json_output_path` / `enable_shared_release_config`も該当する。このワークフロー（`reusable-ci.yml`）自体には存在しない。[bamiyanapp/dev-standards#76](https://github.com/bamiyanapp/dev-standards/issues/76)でのメジャーバージョンアップに伴い削除した。

### `commitlint`が`pull_request`/`push`の両方で実行される理由

`commitlint` job は参照側 `ci.yml` の `on` 設定次第で、1回のマージにつき2回実行されることがある。実行契機は`pull_request`イベントと、マージ後に`base_branch`へのpushで再度起動する`push`イベントである。それぞれ検証対象が異なり、どちらも意図した挙動である。

- `pull_request`イベント: `Validate PR commits`ステップが、そのPRに含まれる全コミット（`base.sha`〜`head.sha`）を検証する。加えて`Validate PR title (squash merge commit subject)`ステップが、PRタイトル自体を同じcommitlintルールで検証する。**マージ前のゲート**として機能する。`merge` job は `needs.commitlint.result == 'success'`（またはinfra起因の失敗）を要求する。そのため、ここで規約違反があればマージされない。
- `push`イベント（`base_branch`への実push、通常は`merge` jobによるSquash merge直後）を考える。`Validate current commit (last commit)`ステップを実行する。このステップは、実際に生成された最終コミット（`HEAD~1`〜`HEAD`、Squash mergeコミットメッセージそのもの）を検証する。これは**マージ前のゲートではない**。push自体がマージ完了後にしか発火しないため、原理的にゲートにはなり得ない。別の目的を持つ。`reusable-cd.yml`の`release` jobは`base_branch`のコミット履歴をConventional Commitsとして解釈し、バージョンを自動採番する。このため、**Squash mergeで実際に生成されたコミットメッセージがConventional Commits形式に従っているかを最終確認する**ためのチェックである。

`merge` jobはPRをsquash mergeする際、コミットタイトルを明示的に指定していない。`github.rest.pulls.merge`呼び出しに`commit_title`/`commit_message`を渡していない。このためGitHubはデフォルトでPRタイトルをそのままmainに残る唯一のコミットの件名にする。`Validate PR title`ステップは、PRタイトル自体がConventional Commits形式（単一の有効なtype）に従っているかをマージ前のゲートで検証する。このステップを追加するに至った経緯は[過去経緯](history/cicd-pipeline-specification-history.md#commitlintでprタイトルも検証するようになった経緯)を参照。PRタイトルは第三者が自由に入力できる値のため、シェルへの直接展開ではなく`env:`経由でcommitlintへ渡す。これによりコマンドインジェクションを防いでいる。

そのため、push側の`commitlint`が失敗しても「規約違反のコミットがマージ前のゲートをすり抜けた」ことを意味しない。むしろ「マージ済みのコミットメッセージが不正な形式で、このままでは`release` jobのバージョン計算が期待通りに動かない可能性がある」ことを示すシグナルである。対応（コミットメッセージの手動修正やタグの調整）は別途必要になる。

なお、この`push`側チェックの前段（Node.jsセットアップ・`npm ci`）がインフラ起因（一時的なネットワーク障害等）で失敗した場合に備える。`infra_failure`出力で他ジョブへの巻き添えブロックを避ける仕組みを既に導入済み（[dev-standards#60](https://github.com/bamiyanapp/dev-standards/pull/60)）。

ただし`infra_failure=true`となるのはNode.jsセットアップ自体が2回とも失敗した場合のみに限定している。`npm ci`（Install dependencies）自体の失敗は、Node.jsセットアップの成否とは独立した問題である。GitHub側の一時的な障害ではなく、参照側リポジトリのルート直下`package.json`/`package-lock.json`自体の不整合である可能性が高い。そのため、`infra_failure=false`のまま`::error::`とする（区別するようになった経緯は[過去経緯](history/cicd-pipeline-specification-history.md#commitlintのnpm-ci失敗をinfra_failureから除外した経緯)を参照）。これにより`npm ci`自体の不整合は`commitlint` jobを明確な失敗として扱えるようになる。それでも「CI完了前にマージされてしまう」ケースまでは防げない。CI完了を待たないマージ自体を防ぐには、各参照側リポジトリのブランチ保護設定で`commitlint`（および他の必須ジョブ）を必須ステータスチェックとして指定する必要がある。これはこのワークフロー自体の責務ではない。

参照側`ci.yml`は`pull_request`と`push`の両イベントで同じワークフロー（`CI`）を起動する。そのため、GitHub Actionsの実行一覧では見た目がほぼ同じ「CI ...」の実行が2件（PRの実行とマージ後pushの実行）並ぶ。`run-name`にイベント種別を明示するラベルを含め、実行一覧だけでどちらか判別できるようにすることを推奨する。以下に例を示す。

```yaml
run-name: >-
  CI (${{ github.event_name == 'pull_request' && 'PR' || 'push-to-main' }})
  ${{ github.event.head_commit.message || github.event.pull_request.title }}
```

## 2. CD ワークフロー (`reusable-cd.yml`)
- **トリガー**: 参照側 `cd.yml` の `on` 設定に従う。`workflow_call`のためワークフロー自体に`on:`は持てず、呼び出し元（参照側の`cd.yml`）で以下いずれかの方式を、**リポジトリの公開/非公開に応じて**選ぶ。

  | トリガー方式 | 適用対象 | 特徴 |
  |---|---|---|
  | `push`（`base_branch`へのプッシュ） | パブリックリポジトリ | Squash merge直後に即座にdeployする。実行回数・実行時間の制限が無いため既定として選んでよい |
  | `schedule`（定期実行） | プライベートリポジトリ | GitHub Actionsの無料枠消費を抑えるため、変更を蓄積してからまとめてdeployする |
  | `workflow_dispatch` | 検証・緊急deploy用 | scheduleを待たずに手動実行できる。他方式と併用する |

  - **`base_branch`へのプッシュ**（Squash merge直後の`push`イベント）。`base_branch`へのmergeごとに即座にdeployする。パブリックリポジトリはGitHub Actionsの無料枠に実行回数・実行時間の制限が無いため、デプロイ頻度を気にする必要が無く、こちらを既定として選んでよい。dev-standards自身は現在パブリックリポジトリのため、この方式を採用している（dogfooding、[bamiyanapp/dev-standards#330](https://github.com/bamiyanapp/dev-standards/issues/330)）
  - **`schedule`による定期実行**（[bamiyanapp/dev-standards#187](https://github.com/bamiyanapp/dev-standards/issues/187)⑥）。プライベートリポジトリではGitHub Actionsの無料枠（月間実行時間の上限）を消費する。`base_branch`へのmergeごとに即時deployすると、頻繁な開発では1日あたり多数のデプロイが発生しCI/CD実行回数の主要な無駄要因になりうる（issue #187の実測参照）。`cron: "0 */6 * * *"`（UTC 0/6/12/18時、1日4回）のように固定枠へまとめる。これにより、`base_branch`への変更を蓄積してからまとめてdeployする。無料枠消費を抑えたいプライベートリポジトリはこちらを検討する。`release` jobは`workflow_call`経由で呼ばれるだけである。トリガーの種類（`push`/`schedule`/`workflow_dispatch`）自体には依存しない。そのため、`reusable-cd.yml`自体の変更なしに呼び出し元の`on:`を変えるだけで移行できる。GitHubの`schedule`イベントは`push`と同様にデフォルトブランチの`refs/heads/<default-branch>`に対して実行される。そのため、`release` jobの`context.ref`を使った処理（後述のリリースPRの`baseBranch`算出等）もそのまま動作する
  - 検証・緊急deploy用に`workflow_dispatch`も併せて用意しておくと、scheduleを待たずに手動実行できる
- **run-name**: 参照側`cd.yml`の`on:`同様、`workflow_call`先のこのワークフロー自体では設定できないため、呼び出し元（参照側の`cd.yml`）で指定する。既定のrun-name（ワークフロー名のみ、または`workflow_run`トリガー時はトリガー元のコミットSHA）はGitHub ActionsのRun一覧上で実行内容が分からない。スマートフォンのブラウザでActionsタブを確認する運用（CLAUDE.md「開発環境の制約（スマホオンリー）」参照）ではこれが問題になる（経緯は[過去経緯](history/cicd-pipeline-specification-history.md#run-nameにイベント種別を明示するようになった経緯)を参照）。`reusable-ci.yml`のCI側run-name規約（`CI (PR|push-to-main) <コミットメッセージ or PRタイトル>`）に倣い、トリガー方式に応じて以下のパターンを使う。
  - `push`トリガー: `github.event.head_commit.message`が使える。dev-standards自身の`cd.yml`（dogfooding）はこのパターン
    ```yaml
    run-name: >-
      CD (${{ github.event_name == 'workflow_dispatch' && 'manual' || 'push' }})
      ${{ github.event.head_commit.message }}
    ```
  - `workflow_run`トリガー（CIの完了を待ってdeployする構成、参照側リポジトリの一般的な構成）を使う場合を考える。`github.event.workflow_run.head_sha`（コミットSHAのみ）ではなく`github.event.workflow_run.head_commit.message`を使う。これはトリガー元のCI実行のコミットメッセージである
    ```yaml
    run-name: >-
      CD (${{ github.event_name == 'workflow_dispatch' && 'manual' || 'auto' }})
      ${{ github.event.workflow_run.head_commit.message }}
    ```
  - `schedule`トリガー: コミット単位の情報が無いため、トリガー種別のみを表示する（scheduleとworkflow_dispatchを区別できれば十分）
    ```yaml
    run-name: CD (${{ github.event_name == 'schedule' && 'scheduled' || 'manual' }})
    ```
- **実行内容**:
  - `release`（`enable_release: true`（デフォルト）の場合のみ）: `base_branch` 上で直接 `semantic-release` を実行する。バージョン自動採番・`CHANGELOG.md` 更新・タグ付けを行い、GitHub Releaseを作成する
  - frontend/backend のビルド・デプロイ（GitHub Pages・AWS Lambda 等）はプロダクトごとに異なるため対象外。参照側リポジトリの `cd.yml` に、`needs: release`を指定する。あわせて`if: success() && needs.release.outputs.new_release_published == 'true'`の条件でジョブを追加する
  - GitHub Pagesへのデプロイに限っては、`.github/actions/deploy-github-pages`を利用できる。これはsetup-node→npm ci→build→upload-pages-artifact→deploy-pagesの定型パターンを共通化した複合actionである。呼び出し側の`cd.yml`は`environment: { name: github-pages }`をjob単位で指定する。あわせて`permissions: { pages: write, id-token: write }`も指定する。その上で、このactionを`with: working-directory / node-version / build-command / artifact-path`付きで呼び出す。`page-url`をoutputする。参照側がnpm workspaces構成（[bamiyanapp/karuta#608](https://github.com/bamiyanapp/karuta/issues/608)）の場合は`workspaces: true`も併せて渡す。この場合`working-directory`はビルドコマンドの実行先ディレクトリのみを指す。依存インストール（`npm ci`）はリポジトリルートで行われる（`reusable-ci.yml`の同名inputと同じ意味）
    - **失敗したdeploy-github-pagesジョブは、「失敗ジョブの再実行」でやり直せる**。
      - 以前は、再実行すると同じ実行内に同名のartifact（`github-pages`）が2つできた。
      - その結果、`deploy-pages`が`Multiple artifacts named "github-pages" were unexpectedly found`で失敗した。
      - 実例は、bamiyanapp/dev-standards#636のPR #637と、bamiyanapp/shock-labである（issue #1458）。
      - 現在のactionは、artifact名を`github-pages-<run_id>-<run_attempt>`にしている。`upload-pages-artifact`の`name`と`deploy-pages`の`artifact_name`へ、同じ値を渡す。
      - 再実行（`run_attempt`が増える）のたびに名前が変わるため、重複しない。一時的なネットワークエラーで失敗した場合は、そのまま再実行してよい。
      - この変更より前のタグ（`deploy-github-pages@v…`）を使う参照側では、従来どおり再実行できない。その場合は、`workflow_dispatch`（`cd.yml`に用意してあれば）や新しいpushで、新規のワークフロー実行を発生させる。
    - **`deploy-pages`は、アップロード直後の取得の競合で、散発的に失敗しうる**（`No artifacts named ... were found`、#1604）。このactionは、失敗したら15秒待って、1回だけ再試行する。1回目が成功したときは、待ちは入らない。
  - Serverless Framework（osls等のCLIフォーク含む）を使ったAWSデプロイに限っては、`.github/actions/deploy-serverless`を利用できる。これはsetup-node→npm ci→デプロイコマンド実行の定型パターンを共通化した複合actionである。この`with:`には`working-directory`・`node-version`・`deploy-command`を渡す。加えて`workspaces`・`aws-access-key-id`・`aws-secret-access-key`も渡す。長期キーの代わりに、OIDCで認証する`role-to-assume`・`aws-region`も渡せる（[`aws-oidc-deploy-pattern.md`](aws-oidc-deploy-pattern.md)、[#1363](https://github.com/bamiyanapp/dev-standards/issues/1363)）。npm workspaces構成かつ`package.individually: true`で多数のLambda関数を個別packagingする場合がある。この場合、`EMFILE: too many open files`が発生し得る（[bamiyanapp/karuta#608](https://github.com/bamiyanapp/karuta/issues/608), [#663](https://github.com/bamiyanapp/karuta/issues/663)）。この対策として、デプロイコマンド実行前にファイルディスクリプタのソフトリミットをハードリミットまで引き上げる処理をデフォルトで行う。`raise-fd-limit: false`で無効化可能である。上記2つ以外のデプロイ先は現状対象外で、参照側の`cd.yml`に個別実装する

入力パラメータとして`enable_release` / `semantic_release_node_version` / `enable_shared_release_config`がある。加えて`enable_changelog_json` / `changelog_source_path` / `changelog_json_output_path`もある。詳細は docs/reusable-workflows-reference.md を参照。

semantic-release本体および一部プラグイン（`@semantic-release/npm`、`semantic-release`本体など）が要求するNode.jsのバージョンに注意する。frontend/backendのビルド・テストに使うNode.jsのバージョン（多くの場合プロダクトのランタイムに合わせて20系などを指定）よりも新しいNode.jsを要求することがある。そのため`release` job内のsemantic-release実行専用に`semantic_release_node_version`（デフォルト`"26"`）を別途用意している。

## 3. CodeQL ワークフロー (`reusable-codeql.yml`)
- **トリガー**: 参照側 `codeql.yml` の `on` 設定に従う（`push`・`pull_request`に加え、`schedule`での定期実行を推奨）
- **実行内容**:
  - `analyze`は`languages`入力で指定した言語ごとに`matrix`展開する（既定は`["javascript-typescript"]`）。`github/codeql-action/init` → `github/codeql-action/analyze` を実行する。結果はSARIFとしてGitHub Securityタブへアップロードする。JavaScript/TypeScriptはインタプリタ言語のため、コンパイル言語向けのautobuildステップは不要
- **`reusable-ci.yml`とは独立したワークフローとして提供する理由**:
  - CodeQLはコード変更が無い期間もクエリセット自体の更新を検知するため、`schedule`トリガーでの定期実行が公式に推奨されている。`schedule`トリガーは呼び出し元（参照側の`.github/workflows/codeql.yml`）の`on:`に設定する必要があり、`workflow_call`先のこのワークフロー自体では設定できない
  - `reusable-ci.yml`の`merge` job（squash merge実行）に組み込むと、CodeQLの実行時間がPRのマージ可否に直結してしまう。CodeQLを必須チェックにするかどうかは各参照側リポジトリのブランチ保護設定（Required status checks）側の責務とし、このワークフロー自体はマージ処理に関与しない

入力パラメータ（`languages`）は docs/reusable-workflows-reference.md を参照。

## 4. リリース運用
- **リリース条件**: `release` job実行時点の `base_branch` を対象に `semantic-release` を実行する。その結果、前回リリース以降にリリース対象のコミット（`feat`/`fix` 等）が含まれる場合にのみバージョンが発行される。`schedule`トリガーの場合、直前の実行区間に複数のmergeが積み重なっていても、その時点の`base_branch`の最新状態を対象に1回だけ実行される。区間内の各commitを個別にリリースするわけではない。
- **リリースの手順**:
  1. 通常どおり PR を作成する。
  2. CI（テスト）成功後、`merge` job が `base_branch` へ squash merge する。
  3. CD ワークフローが起動する（`push`トリガーの場合はその都度、`schedule`トリガーの場合は次回のscheduled runで）。`release` job が `base_branch` 上で `semantic-release` を実行してバージョンを計算する。`CHANGELOG.md`・`package.json` 等をローカルにコミットする。`git tag` によるタグ作成は semantic-release コア本体がこのコミット・push の後工程で行う。そのため、この時点ではまだ作成されていない。
  4. `base_branch` が「変更は必ずPR経由」のリポジトリルールで保護されている場合、上記コミットの `base_branch` への直接pushは拒否される（想定内の失敗として扱う）。この場合 `git push` 失敗によって `semantic-release` プロセス自体が異常終了するため、タグは一度も作成されない。そのためタグ名はコミット済みの `package.json` に書き込まれたバージョンから導出する（`v<package.jsonのversion>`）。`release` job はローカルに作成済みのコミットを新しいブランチへpushする。`base_branch` へのPRを作成してAPI経由でsquash mergeする。これにより「PR経由の変更」としてリポジトリルールを満たしたうえで反映する。タグはこの方法で導出した名前でsquash後のコミットへ新規に打つ。GitHub Releaseは`CHANGELOG.md`の該当バージョン節から作成する。`@semantic-release/github`のpublishステップは`semantic-release`プロセスの異常終了により実行されないためである。
  5. リリースPRの作成は参照側リポジトリの通常のCIワークフローも起動する（`pull_request`イベントであるため）。`release` jobはCIの完了を待たずに即座にマージを試みる。そのため、リリースPR自体に対する`merge` jobの自動マージ処理と競合しうる。後勝ち（`release` job側が先にマージすることが多い）で無害に失敗するのみで実害はない。

<!-- jscpd:ignore-start -->
<details>
<summary>リリース手順のフロー（mermaid図）</summary>

```mermaid
flowchart TD
    PR[1. 通常どおりPRを作成] --> CI[2. CI成功後<br/>merge jobがsquash merge]
    CI --> CD[3. CDワークフロー起動<br/>semantic-releaseがバージョン計算<br/>CHANGELOG.md・package.jsonをコミット]
    CD --> Protected{4. base_branchが<br/>PR必須で保護されているか}

    Protected -->|保護なし| DirectPush[base_branchへ直接push成功<br/>semantic-releaseがタグを作成]
    DirectPush --> GHRelease[GitHub Releaseを作成]

    Protected -->|保護あり| PushFail[直接push失敗<br/>semantic-releaseが異常終了]
    PushFail --> DeriveTag[package.jsonのversionから<br/>タグ名を導出]
    DeriveTag --> NewBranch[新しいブランチへpushし<br/>base_branchへのPRを作成]
    NewBranch --> ApiMerge[5. API経由でsquash merge<br/>通常のCIも並行して起動]
    ApiMerge --> TagPush[squash後のコミットへ<br/>導出したタグ名で新規に打つ]
    TagPush --> GHRelease
```

</details>
<!-- jscpd:ignore-end -->

![リリース手順のフロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/cicd-pipeline-specification-3.png?beb71737bdbeb49528789ad5abe978120c826f13)

- **なぜ `base_branch` へのpush後に実行するのか**: `pull_request` イベントには注意点がある。GitHub Actions が自動設定する `GITHUB_REF`/`GITHUB_REF_NAME` が固定される。固定される値は `refs/pull/<PR番号>/merge` である。ワークフローYAMLの `env:` では上書きできない（GitHub Actionsの予約変数のため）。`base_branch` への実際のpushイベント、または`base_branch`を対象とした`schedule`イベント上で実行すれば解決する。この場合、`GITHUB_REF` は素直に `refs/heads/<base_branch>` になる。`schedule`イベントもpushと同様にデフォルトブランチのrefで実行されるため、同じ解決になる。この方式に変更した経緯は[過去経緯](history/cicd-pipeline-specification-history.md#semantic-releaseをbase_branchへのpush後に実行する方式への変更経緯)を参照する。ただし `base_branch` がPR必須のリポジトリルールで保護されている場合は上記4のフォールバックが必要になる。

## 5. ビルド時バージョン情報のアプリ内表示（任意）

`release` jobの`outputs.version`（算出済みのセマンティックバージョン、上記「2. CDワークフロー」参照）を使う運用パターンである（examination#131）。実際にデプロイされているビルドがどのバージョン・どの時点のものかをアプリの画面上に表示できるようにする。「デプロイは成功したはずだが、画面には反映されていないように見える」といった問い合わせを減らす狙いがある。開発者に確認を依頼しなくても、ユーザー自身が画面から確認できるようにする。

各プロダクトのフロントエンド構成（フレームワーク・ビルドツール）はプロダクトごとに異なる。そのため`reusable-cd.yml`自体の機能や共有UIコンポーネントとしては提供しない。以下の手順（コンベンション）として参照側リポジトリが個別に適用する。

1. **バージョン・SHA・ビルド日時を環境変数として用意する**: `release` jobの`outputs.version`について説明する。この値は「このCD実行でsemantic-releaseが新バージョンを発行した場合のみ」設定される。`feat`/`fix`を含まないコミット（`docs`/`chore`等）による実行では**空文字列になる**点に注意（上記「2. CDワークフロー」の`outputs`参照）。「新バージョンが出た時だけ知りたい」用途（Slack通知等）であればこの値をそのまま使える。examinationのように**常にアプリの現在バージョンを表示し続けたい**用途もある。この用途では、`outputs.version`ではなく`package.json`の`version`フィールドを直接読む。読み取りには`node -p "require('./package.json').version"`を使う。`release` jobは新バージョンを発行しない実行でも`package.json`の内容自体は変更しない。そのため、直前のリリースバージョンがそのまま読み取れる。Git SHA・ビルド日時は参照側の`cd.yml`（`deploy` job等）内で1行で算出できる。例として`git rev-parse --short HEAD`、`date -u +%Y-%m-%dT%H:%M:%SZ`が挙げられる。

   **`deploy` jobのcheckout対象コミットに注意する（重要）**: `deploy` jobをトリガーした`github.sha`には注意が必要である。これはsemantic-releaseによるバージョン更新（`package.json`・`CHANGELOG.md`等の更新）が反映される**前**のコミットを指す。バージョン更新が反映されるのは、同じCD実行内の`release` jobが生成する**別の後続コミット**でのみである。これはbase_branchが保護されていない場合は直接pushされたコミット、保護されている場合はPRのsquash mergeコミットを指す。`deploy` jobのcheckoutで`ref: github.sha`を指定すると、常に「1つ前のリリース」のバージョン・changelogをデプロイし続けてしまう。この不具合はbamiyanapp/karuta issue #1274で実際に発生したもので、発覚しにくいものだった。`release` jobの新しい出力`release_commit_sha`（バージョン更新が反映された実際のコミットSHA）をcheckoutの`ref`に指定すること。
   ```yaml
   deploy:
     needs: release
     steps:
       - uses: actions/checkout@v7
         with:
           # release jobをトリガーしたgithub.shaではなく、semantic-releaseによる
           # バージョン更新が反映された実際のコミットをcheckoutする
           ref: ${{ needs.release.outputs.release_commit_sha }}
       - run: |
           export APP_BUILD_VERSION="v$(node -p "require('./package.json').version")"
           export APP_BUILD_SHA="$(git rev-parse --short HEAD)"
           export APP_BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
           npm run build
   ```
2. **ビルドツールの規約に沿った環境変数名にする**: 多くのビルドツールが「特定のプレフィックスを持つ環境変数のみをバンドルへ含める」制約を設けている。クライアントサイドのJSバンドルへ埋め込む際はこの制約に従う（例: Viteは`VITE_`、Next.jsは`NEXT_PUBLIC_`、Create React Appは`REACT_APP_`）。プレフィックスの無い環境変数はビルド成果物に含まれず`undefined`になるため、使用するビルドツールの規約を確認すること。
3. **アプリ側で読み取り・表示する**: 各ビルドツールの環境変数アクセス方法（Viteなら`import.meta.env.VITE_APP_BUILD_VERSION`等）で読み取る。フッターや設定画面等に表示する。未設定時（ローカル開発時等）のフォールバック表示も用意しておくとよい。

具体的な実装例はexaminationの`app/top/src/pages/TopPage.jsx`の`formatBuildInfo()`（バージョン・ビルドSHA・ビルド日時をまとめて整形表示）を参照。

## 共通の環境変数
| 変数名 | 説明 |
|---|---|
| `GITHUB_TOKEN` | GitHub Actions が自動的に提供するトークン。`BOT_TOKEN` 未設定時、`release` job の `@semantic-release/git`（バージョン更新コミットのpush）・`@semantic-release/github`（タグ・GitHub Release作成）のフォールバック先として使う |
| `BOT_TOKEN` | `merge` job での実際の PR マージ（squash merge API 呼び出し）、および `release` job でのバージョン更新コミット・タグのpushに使用するボット用トークン（任意。未設定時は `GITHUB_TOKEN` にフォールバック）。**CDのトリガーを`base_branch`への`push`にしている場合、`GITHUB_TOKEN` による push ではCDが起動しない点に注意**（`GITHUB_TOKEN` によるイベントは新たな workflow 実行を作らないため）。この制約は上記「2. CDワークフロー」の**`schedule`トリガー方式では発生しない**（`schedule`イベントはどのトークンでの直前のpushかに関わらず設定した時刻に発火するため）。`enable_release: true` で運用する場合は `BOT_TOKEN` の設定を推奨する。**リポジトリに `BOT_TOKEN` シークレットを登録するだけでは不十分で、参照側の `ci.yml`/`cd.yml` が `reusable-ci.yml`/`reusable-cd.yml` 呼び出しの `secrets:` で明示的に `BOT_TOKEN: ${{ secrets.BOT_TOKEN }}` を転送する必要がある**（`workflow_call` の `secrets` はリポジトリ全体のシークレットを自動継承しないため、転送を忘れると `merge` job が常に `GITHUB_TOKEN` にフォールバックし、CDが一度も起動しないまま気づきにくい）。dev-standards 自身も過去にこの転送漏れによりCDが起動しない状態が続いていたため、参照側リポジトリの `ci.yml`/`cd.yml` を書く際は必ず両方の `secrets:` ブロックを確認すること。**`actions/checkout`の後に、`BOT_TOKEN`をURLへ埋めてpushする場合は、`git -c http.https://github.com/.extraheader= push`のように、checkoutの認証ヘッダーを無効にする**。無効にしないと、pushの主体が`github-actions[bot]`になる。CIの実行者（`actor`）もbotになり、承認待ち（`action_required`）で止まる（[#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)） |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | AWS CLI経由のデプロイ・運用操作に使う認証情報（ブルーグリーン運用系ワークフローが対象）。`reusable-backup-dynamodb.yml`・`reusable-canary-status.yml`・`reusable-promote-canary.yml`・`reusable-rollback-to-stable.yml`が`secrets:`で`required: true`として要求する。**`BOT_TOKEN`と同様、呼び出し元の`cd.yml`・`canary-status.yml`等が`secrets:`で明示的に転送する必要がある**。リポジトリまたはOrganizationレベルでSecretsを登録済みでも、呼び出し元での転送を書き忘れると「設定済みなのに未設定であるかのように」扱われる点に注意する |
| `E2E_SECRETS_JSON` | `reusable-ci.yml`のE2Eテストが使う任意のJSON形式シークレット。E2E専用の認証情報（Cognitoユーザーのトークン等）をプロダクト固有のキーでまとめて渡す用途に使う。未設定時はE2Eテストの該当ステップがスキップされる。安全な設定・運用方法は[`public-repo-secrets-in-actions-pattern.md`](public-repo-secrets-in-actions-pattern.md)を参照する |

プロダクト固有の環境変数（デプロイ先の認証情報など）は参照側リポジトリのドキュメントに記載する。ただし、複数プロダクトで同種の認証情報が必要になりうるものがある。これらは**新規作成の前にOrganizationレベルのSecrets一覧（GitHub Organizationの設定画面）を確認する**こと。既存プロダクトが同名のSecretを既にOrganizationレベルで登録済みの場合、新規プロダクト側で重複して作成する必要は無い。共有可能かどうか（Google Cloud側のOAuthクライアント設定・APIキーのクォータ等）は、既存プロダクトの管理者に確認してから判断する。

既にOrganizationレベルで登録済みと確認できているものの例（2026-10時点、既存の特定プロダクトが使用中）。具体的な用途・対象プロダクトは当該プロダクト側のドキュメントが正本のため、ここには記載しない。

- `GEMINI_API_KEY`
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REFRESH_TOKEN`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

**Organizationレベルで登録済みのSecretsは、ユーザーへ準備を尋ねない。** 上の一覧にあるSecretsには、AWSの鍵も含まれる。参照側リポジトリでの個別登録は依頼しない。`secrets.<NAME>`で参照する前提で、設計・実装を進める。

`AWS_REGION`はOrganizationレベルでは設定されていない。参照側のIaC（`serverless.yml`等）でリージョンを明示する。

Secretsの有無・鍵の有効性・権限を確認したい場合も、ユーザーへ尋ねない。値を表示しない一時workflowで確かめる。考え方は[`sandbox-unreachable-investigation`](../.claude/skills/sandbox-unreachable-investigation/SKILL.md)と同じである。Claude自身のサンドボックスからは、Secretsの一覧を取得できないためである。確認は、次の要領で行う。

- 存在: `env`へ`${{ secrets.NAME }}`を渡し、空かどうかだけを出力する。値は出力しない
- 有効性・権限: `aws sts get-caller-identity`の成否と、読み取り系のコマンド（`aws lambda list-functions`等）の成否だけを出力する。アカウントIDやARNは出力しない
- 確認用のworkflowはPRに含めず、確認後に削除する

**メンテナンス上の注意**: dev-standards側に新しいreusable workflowを追加し、`secrets:`で新たなSecretsを要求する場合、本表も必ず更新すること。本表はdev-standards全体のreusable workflowが要求しうるSecretsの網羅的な一覧である。新規プロダクト導入時にここを確認すれば、呼び出し元での`secrets:`転送漏れを事前に防げる。

---

# dev-standards submodule の自動更新（Renovate）について

`dev-standards` を git submodule として特定コミットに固定参照しているリポジトリ（例: karuta）がある。
`dev-standards` の `main` が更新されても、submodule 参照コミットを更新しない限り変更が反映されない。

これを自動化するため、Renovate（Mend Renovate）の `git-submodules` マネージャーを利用する。
これにより `dev-standards` の `main` 更新を検知して自動で submodule 更新 PR を作成する。

## 1. 参照側リポジトリへの設定ファイル追加

参照側リポジトリのルートに `renovate.json` を追加する。dev-standardsの共有プリセット（`default.json`、[bamiyanapp/dev-standards#1370](https://github.com/bamiyanapp/dev-standards/issues/1370)）を継承する。

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["github>bamiyanapp/dev-standards"]
}
```

プリセットには、次の設定が入っている。`minimumReleaseAge`（3日）・`lockFileMaintenance`・`rebaseWhen`・`git-submodules`の有効化・stylelintのグループ化である。また、dev-standards更新（submodule・`uses:`・`self_ref`）の束ねと`self_ref`検知も入っている。第三者GitHub ActionsのSHA固定も入っている。加えて、エコシステム共通の上限固定・保留もプリセットに置く（#1832）。具体的には、semantic-releaseのv26未満・TypeScriptの7.0.0未満・serverless/oslsの4.0.0未満への保留と、Node.jsメジャー自動更新の無効化である。各保留の解除条件は、`default.json`の`packageRules`の`description`に書く。参照側固有の設定（プロダクト固有の上限固定など）は、`extends`の後に書く。後に書いた設定が優先される。

- **変更は即時かつ全体に及ぶ**: プリセットは、dev-standardsの既定ブランチの最新を読む。submoduleや`uses:`のタグ固定と違い、mainへマージした瞬間に、継承している全参照側の挙動が変わる
- **固定しない運用を推奨する**: `github>bamiyanapp/dev-standards#vX.Y.Z`と書けば固定できる。ただし、その値の更新が別途必要になる
- **`config:recommended`は、プリセット側で継承する**: 参照側の`extends`には、書かない
- **継承は、`standards-check`が警告する**: `renovate.json`の`extends`に、プリセットが無いと、警告になる（[#1370](https://github.com/bamiyanapp/dev-standards/issues/1370)）。CIは失敗しない
- **継承しない場合は、理由を書く**: `.github/renovate-preset-opt-out.json`に、`{ "reason": "理由" }`を書く。理由が空なら、無効として警告する

プリセットを使わず、設定を直接書く場合は、次の内容と同等にする。

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "git-submodules": {
    "enabled": true
  },
  "rebaseWhen": "behind-base-branch",
  "lockFileMaintenance": {
    "enabled": true,
    "schedule": ["every weekend"]
  }
}
```

`git-submodules` マネージャーは Renovate のデフォルトでは無効になっているため、明示的な有効化が必須。

`rebaseWhen: "behind-base-branch"` は、複数の Renovate PR が同一の `package-lock.json` 等へ並行して変更をかけることがある。その場合のコンフリクトを予防するための設定である。デフォルトの `rebaseWhen: "auto"` はコンフリクト検知後の受動的リベースのみである。npm workspaces構成等でロックファイルを複数パッケージ間で共有しているリポジトリでは、先にマージされた別PRの影響を受けることがある。その結果、後発PRのロックファイル差分が当たらなくなる場合がある（hanko-master-kentei#330）。mainの更新のたびに未マージPRを継続的にリベースさせることで、この種のコンフリクトの発生頻度を下げる。

`lockFileMaintenance`（[bamiyanapp/dev-standards#1094](https://github.com/bamiyanapp/dev-standards/issues/1094)）は、間接依存（推移的依存）の放置を防ぐための設定である。Renovateは基本的に直接依存の`package.json`に明記されたバージョン制約のみを更新対象とするため、間接依存は親パッケージのバージョン範囲内で解決される。親パッケージ自体の更新PRが来ない限り、間接依存側で新しいバージョンが出ていてもRenovateは通常関知しない。週次でlockfile全体を再生成するPRを作成させることで、親のバージョン範囲内で解決可能な更新を定期的に取り込む。詳細・残存する制約は[`dependency-risk-judgment-periodic-scans.md`](dependency-risk-judgment-periodic-scans.md)「Renovateの提案に依存しない推移的依存のセーフティネット」を参照する。残存する制約とは、親パッケージ自体がバージョン範囲外の更新を必要とするケースは検知できない点と、それを補う`reusable-dependency-full-scan.yml`の仕組みである。

## 2. Mend Renovate GitHub App のインストール

[GitHub Marketplace の Renovate](https://github.com/apps/renovate) から GitHub App をインストールする。

- **インストール先（resource owner）**: 対象リポジトリを所有する **Organization** を選択する。個人アカウントに誤ってインストールすると、Organization 所有のリポジトリには効かない
- **Repository access**: 対象リポジトリを含む（`All repositories` または個別選択で対象を含める）
- **アクティベーションキー入力画面**: Mend の有料プラン（Enterprise 向け機能）を有効化するためのものであり、**任意入力**。無料利用（submodule 更新 PR の自動作成など）には不要なため、入力せずスキップしてよい

## 3. リポジトリ単位のモード設定（重要）

インストール後、[Mend ダッシュボード](https://developer.mend.io) の対象リポジトリ設定で、動作モードが以下になっていることを確認する。

- ✅ **自動化された PR（Automated PRs）**
- ❌ **サイレントモード（Silent）** ← このモードのままだと、更新を検知してもスキャン結果がログに残るだけで **PR・Issue は一切作成されない**

「設定ファイルが必要です」の項目は、リポジトリに既に `renovate.json` を用意しているためそのままでよい（オンボーディング PR の作成は不要）。

## 4. 動作確認

GitHub 上で以下を確認する。

- 対象リポジトリに `renovate[bot]`（`author:app/renovate`）による PR・Issue（Dependency Dashboard 含む）が作成されているか
- 未作成の場合は、モード設定（上記3）または Organization/Repository access（上記2）を再確認する

## 5. 承認・マージについて

安全な更新は、CIの成功後に、Renovateが承認なしでマージする。メジャー更新は、人が承認する。Claude Codeは、どのPRも承認・マージしてはならない。
対象の範囲・待ち日数・限界・止め方は、[`renovate-automerge.md`](renovate-automerge.md)を参照する。

## 6. reusable workflow参照のバージョン固定

`reusable-ci.yml` / `reusable-cd.yml` は上記の `git-submodules` 経由の固定運用とは別の参照経路も持つ。参照側の `ci.yml` / `cd.yml` から直接参照される。
形式は `uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@<ref>` である。この `<ref>` を `main`（ブランチ）にしたままだと問題がある。
dev-standards の `main` への変更が全参照側リポジトリの CI/CD に **即時・無告知** で反映されてしまう（意図しない破壊、事前検証不能）。

dev-standards 自身も本ファイルが定める CD ワークフローを使う。具体的には`.releaserc.cjs` + `.github/workflows/cd.yml`で、`reusable-cd.yml` を dogfooding で呼び出す構成である。
semantic-release による `vX.Y.Z` 形式のタグを発行する。参照側リポジトリは `<ref>` にこのタグを指定し、ブランチ（`@main`）を使わない。

```yaml
uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@vX.Y.Z
with:
  self_ref: vX.Y.Z # 任意入力だが推奨。上記のrefと同じ値にする（issue #1261で必須から任意へ変更）
```

`self_ref`は任意入力（`required: false`、デフォルト`""`）である。省略してもCI全体は起動する。カバレッジ閾値チェック等のオプション機能のみが`::warning::`付きでスキップされる（対象機能の一覧は参照先ドキュメントを参照）。

詳細は[`reusable-workflows-reference.md`](reusable-workflows-reference.md)「`reusable-ci.yml`」を参照する。

タグ更新の検知には Renovate の `github-actions` マネージャーを使う。`config:recommended`（上記1の `renovate.json` が既に `extends` している）には`github-actions` マネージャーが標準で含まれている。そのため、`git-submodules` のような追加の明示的な有効化は不要である。参照側リポジトリの `renovate.json` に変更を加えなくても、`uses: ...@vX.Y.Z` 形式の参照を Renovate が自動的に検知する。新しいタグが発行されるたびに更新 PR を作成する。

このタグ更新 PR も通常の PR・Renovate submodule 更新 PR と同様、Claude Code が承認・マージしてはならない（上記5と同じ運用）。

submodule 参照コミット（ルール・スキル）とワークフロータグ（CI/CD挙動）は別々の Renovate PR として作成される。同一 PR へのグループ化は本ドキュメント作成時点では未設定である。
両者のバージョンがずれることがあるため、どちらか一方だけを先にマージしても他方の追従が必要な場合がある点に留意する。
