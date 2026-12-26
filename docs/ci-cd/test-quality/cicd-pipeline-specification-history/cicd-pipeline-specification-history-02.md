# CI/CD Pipeline Specification 過去経緯（2 / 3）

## カバレッジ計測の非決定性対策（`--no-isolate`・`--no-file-parallelism`・`--no-flush-bytecode`）

上記のref更新と同時に、`backend-test`のTestステップへ`--no-isolate`を追加した（同じくbamiyanapp/karuta#459での検証中に発覚）。`@vitest/coverage-v8`は既定（`isolate: true`）でテストファイルごとに新しいモジュールレジストリを使い対象ソースをre-importする。複数のテストファイルが同一のソースファイルをimportする構成（例: 複数のLambdaハンドラファイルが共通のヘルパー関数を1つのファイルから読み込む）がある。この構成において、カバレッジの集計が壊れることを実測で確認した。具体的には、`handler.js`単体のテストでは分岐カバレッジ97%だった。`handler.js`の一部関数を再利用する別のテストファイルが同じ実行に加わるだけで50%まで下がって計測された。実際には満たしている閾値を誤って未達と判定してしまっていた。当初は「複数ワーカーでの並列実行が原因」という誤った仮説を立てた。`--no-file-parallelism`（ファイル単位の並列実行を無効化するだけ）を試したが、これでは直らなかった。真因は`isolate`によるモジュールレジストリの非共有だった。`--no-isolate`で全テストファイルが同じモジュールレジストリを共有するようにしたところ、正しい数値（84%程度）に戻ることを確認した。

その後、`backend-test`のTestステップへ`--no-file-parallelism`も追加した。対応の詳細は[bamiyanapp/Electric-Chair-Arena#253](https://github.com/bamiyanapp/Electric-Chair-Arena/pull/253)・[dev-standards#307](https://github.com/bamiyanapp/dev-standards/issues/307)を参照。上記の失敗4の教訓とは別の問題がある。`coverage_check_per_file`（issue #57）でファイル単位のカバレッジをゲートする構成がある。この構成において、同一ソースファイルの関数カバレッジがテスト実行のたびに異なる値になる現象を確認した。複数のテストファイルが既定でワーカープロセスに分散実行され、同一ソースのV8カバレッジをプロセス間でマージする際に非決定性が生じると推測される。その結果、実際には直接・決定的なユニットテストが存在する関数まで偶発的に未カバー扱いとなり、閾値未達でCIが失敗することがあった。デフォルト設定（複数ワーカープロセスに分散）では同一の全テストスイートを繰り返し実行しても毎回異なる関数集合が未カバーと計測された。`--no-file-parallelism`で全テストファイルを単一プロセス・単一V8インスタンスに固定したところ、3回連続で完全に同一のカバレッジ値が再現し決定的になることを確認した。上記の失敗4で「`--no-file-parallelism`は本質的な解決にならず」と判断したのは、モジュールレジストリの非共有によるカバレッジ集計崩れに対してである。本項目（プロセス間マージの非決定性）とは別の問題である点に注意（同じフラグでも解消する問題が異なる）。実行時間は伸びるが、正確な計測を優先する。

それでもなお`dev-standards#307`が実CI（Electric-Chair-Arena PR #258）で再発した。V8には「bytecode flushing」という挙動がある（メモリ節約のため、しばらく呼ばれていない関数のbytecodeを自動破棄し次回呼び出し時に再コンパイルする）。これを無効化する`--no-flush-bytecode`フラグを追加した。当初`NODE_OPTIONS`環境変数へ設定する形でリリースした（PR #347）。しかし**`--no-flush-bytecode`はNode.jsがNODE_OPTIONS経由での設定自体を許可しないV8フラグ**だった。そのため`node: --no-flush-bytecode is not allowed in NODE_OPTIONS`（exit code 9）でテストが1件も実行されなかった。backend-test全体が即座に壊れることが実CI（Electric-Chair-Arena PR #269）で判明した。リリース前にローカル検証していなかったための見落としである。同じフラグをNODE_OPTIONSではなく`node`本体への直接のCLI引数として渡す形に修正した（`dev-standards#307`）。具体的には`npx -c 'node --no-flush-bytecode "$(command -v vitest)" run ...'`という形を取る。`npx -c`でnpxに`node_modules/.bin`を含むPATH解決をさせる。その上で実パスを取得することで、npm workspacesの有無によるhoisting階層差を吸収している。


## `check-coverage-threshold`の2回試行パターンを追加した理由

あわせて、「Check coverage threshold」ステップにもTestステップと同様のattempt 1/2・2/2パターンを追加した。これは上記の各種対策を講じてもなおV8のカバレッジ計測が実行のたびに変動する非決定性が実CIで解消しきらない場合に備えたものである。テスト自体は毎回全件成功し、カバレッジ計測値だけが偶発的に振れる性質のためである。1回目のカバレッジ判定が閾値未達だった場合はテストを再実行して計測をやり直し、改めて判定する。


## `commitlint`でPRタイトルも検証するようになった経緯

`merge` jobはPRをsquash mergeする際、コミットタイトルを明示的に指定していない。`github.rest.pulls.merge`呼び出しに`commit_title`/`commit_message`を渡していない。このためGitHubはデフォルトでPRタイトルをそのままmainに残る唯一のコミットの件名にする。かつて`Validate PR commits`（PR内の個々のコミットメッセージ）だけを検証していた。そのときは、PRタイトル自体がConventional Commits形式（単一の有効なtype）に反していても素通りしていた。実際に、PRタイトルで複数のtypeを`/`で連結する（例:`fix/feat: ...`）ケースがあった。このケースではsquash merge後のcommit-analyzerがtypeを認識できずリリースが生成されない問題が発生した（[bamiyanapp/karuta#722](https://github.com/bamiyanapp/karuta/issues/722)）。`Validate PR title`ステップの追加により、この種の不整合は個々のコミット内容に関わらずマージ前のゲートで検知できるようになった。


## `commitlint`の`npm ci`失敗を`infra_failure`から除外した経緯

かつては`npm ci`の失敗も一律`infra_failure=true`としていた。しかし`bamiyanapp/karuta#639`由来のロックファイル不整合がCI完了を待たない手動マージにより素通りした。その結果、CD側の`release` jobでのみ`npm ci`が失敗し続けるという事例が発生したため区別した。
