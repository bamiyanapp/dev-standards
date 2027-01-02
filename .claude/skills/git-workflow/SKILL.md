---
name: git-workflow
description: 作業開始から終了までのGitブランチ戦略および基本操作フロー、PR（MR）の承認・マージ禁止を定めたスキル。
---
# Git Workflow

本Skillの各手順がなぜこのような形になっているかの背景を参照する。Issue駆動・PR経由でのアウトプットという前提である。参照先は[背景文書](https://github.com/bamiyanapp/dev-standards/blob/main/docs/intro/claude-workflow-philosophy.md)である。

## 作業開始

1. 対応するIssueの確認（CLAUDE.md「Issue駆動の原則」参照）。存在しなければ着手前に起票する。
   種別ラベル（`bug`/`enhancement`/`documentation`等）を必ず付与する。
   重要度ラベル（`priority: high`/`priority: medium`/`priority: low`）も必ず付与する。
   既存Issueを流用する場合も、いずれかのラベルが未設定であれば着手前に補う
   - 特に、複数の対応項目を列挙したバックログ的なIssue（例: 「①〜⑧」のような箇条書き）から1項目を取り出して着手・起票する場合を考える。その項目が既に別PRで対応済みでないかを`git log --grep`や該当ファイルの`git blame`で必ず確認してから起票する。バックログのIssue本文が古いまま更新されていないことがある。実装は既に完了しているのに未対応と誤認して重複Issueを起票してしまうことがある
2. main更新
3. 作業ブランチ作成（同名ブランチが既に存在する場合は、続行前に必ず「ブランチ再利用前の確認」を行う）
4. 既存ブランチを再利用する場合、対応するPRの状態（オープン/マージ済み/クローズ済み）を確認する（後述の「ブランチ再利用前の確認」）

## 作業終了

1. main取り込み（`git fetch origin <base-branch>`で最新化し、作業ブランチへrebaseまたはmergeする）。長時間・複数コミットにまたがるセッションでは、作業開始時にmainを取り込んでいてもPR作成直前には既に古くなっていることがあるため、PR作成の直前に必ずこのステップをやり直す。**同一ブランチに対して同一セッション内で2回目以降のpushを行う場合も例外なくこのステップを毎回やり直す**（後述「同一ブランチへの連続pushにおける再確認」参照）。「前回確認したばかりだから」「直前のpushからまだ時間が経っていないから」は省略する理由にならない
2. 競合解消
   - マージコミットの件名は、gitの既定（`Merge remote-tracking branch '…' into …`）のままにする。`merge: …` のような独自の件名にしない
   - 独自の件名にすると、commitlintの種別の検査（`type-enum`）に落ちる。既定の件名は、検査の対象外である
   - 解消の内容を残したいときは、件名を既定のままにして、2行目以降（本文）へ書く。本文があっても、件名が既定なら対象外である
   - 件名を直すには強制pushが要り、自動では実行できない。最初から既定のままにしておく
3. push前に、対応するPRが既にマージ済み・クローズ済みでないか確認する（後述の「ブランチ再利用前の確認」）。
   マージ・クローズ済みの場合はそのブランチへ追加コミットをpushしてはならない。
4. push
5. PR（MR）作成: ユーザーへ確認せず自動で行う。本項目自体が事前承認であり、都度作成の可否を尋ねない。同一の作業ブランチに対応する**オープンな**PRが既に存在する場合は新規作成せずpushのみで更新する（承認・マージの扱いは下記「PR（MR）承認・マージ禁止（強制）」を参照）。作成後、`mergeable_state`を確認する。`dirty`（コンフリクト）であれば直ちに1へ戻りmain取り込み・競合解消をやり直してから再度pushする（コンフリクトしたままユーザーへ完了報告してはならない）。このリポジトリ群はCIがgreenになると自動でマージされる運用（後述「Issueのクローズ運用」参照）であり、人間はコードを読んでからマージ判断をするのではなく、CIの完了のみを見てマージする。そのため**ユーザーへ「マージをお願いできますか」等の手動マージ依頼を毎回行わない**。例外は2つのみである。下記「`.github/workflows/*`変更時の自動マージ失敗」に該当する403エラーが実際にログに出た場合。または`workflow_dispatch`実行のため未マージのworkflowファイルをデフォルトブランチへ載せる必要がある場合等、GitHub仕様上マージ前の人間操作が必須な場合である。それ以外は完了報告のみ行い、CI完了・自動マージをそのまま待つ
6. main最新化

## ブランチ再利用前の確認（重要）

同名の作業ブランチ・そのPRが既に存在する状態から作業を再開する場合、pushする前に必ずPRの状態を確認する。
マージ済みのPRは完了した成果物であり、追加コミットの受け皿にはできない。マージ時にブランチがsquash等で削除される運用の場合、同名ブランチへの追加pushは意図せず孤立コミットを作る。どのPRにも紐付かない変更として宙に浮く。

- 対応するPRが**オープン**: そのままpushしてPRを更新してよい。
- 対応するPRが**マージ済み／クローズ済み**、またはPRが存在しない: 新しい作業として扱う。最新のmain（ベースブランチ）から同名ブランチを作り直す（`git fetch origin main && git checkout -B <branch> origin/main` 等）。まだmainに取り込まれていないコミットがあればcherry-pickやrebaseで引き継ぐ（破棄しない）。そのうえで新規PRとして作成する。既存のマージ済みPRの上に積み増してはならない。**cherry-pick・rebase後も、別ブランチで既にVerifierを通していたことを理由に省略しない**。新しいブランチ上で必ずVerifier全体を再実行してからpushする。ブランチ・実行環境が変わればテスト結果も変わり得るため、「以前検証済みだから」は再実行を省略する理由にならない。

ブランチ命名は
git-conventions Skillを使用する。

## 同一ブランチへの連続pushにおける再確認（重要）

このリポジトリ群はCIがgreenになると自動でPRをマージする運用である。1つの継続した作業セッション内で同じ作業ブランチに対してコミット・pushを複数回連続して行い、そのたびにPRを作成していると、直前のpushで作成したPRが自動マージされることがある。これは、次のコミットを準備している間（Verifier実行・レビュー等）に発生し、ローカルブランチが`origin/main`に対して古くなっていることがある。この状態に気づかずpushすると`mergeable_state: dirty`
（コンフリクト）になる。

「このセッションで既に一度mainを取り込んだから大丈夫」「前回のpushからまだ数分しか経っていないから
大丈夫」という判断は誤り。CI実行（lint・test・E2E等）には数分〜数十分かかることがあり、次のコミットを
準備している間に前のPRが完了しているケースは頻繁に発生する。そのため、**push・PR作成のたびに、
セッション開始時や前回のpush時に確認済みかどうかに関わらず、必ず以下を再実行する**。

1. `git fetch origin <base-branch>`でmainを再取得する
2. 直前のpushに対応するPRが存在する場合、その状態（オープン/マージ済み/クローズ済み）を確認する
3. マージ・クローズ済みだった場合は「ブランチ再利用前の確認」の手順に従う。具体的には`origin/<base-branch>`からブランチを作り直し、未取り込みのコミットをcherry-pick、Verifier全体を再実行する

## Issueのクローズ運用（CI自動マージとの対応）

このリポジトリ群は`reusable-ci.yml`の`enable_auto_merge`（既定`true`）により、CIがgreenになるとPRが自動的にマージされる運用になっている。この自動マージを前提に、Issueのクローズ判断を以下のとおり標準化する。どのPRが自動でマージされ、どのPRが人の確認を残すかは、[`docs/ai-ops/automerge/auto-merge-decision/README.md`](https://github.com/bamiyanapp/dev-standards/blob/main/docs/ai-ops/automerge/auto-merge-decision/README.md)を参照する。

1. **PR本文に対応Issueへの参照キーワードを必ず含める。**
   - 対応するIssueと同一リポジトリで変更が完結し、そのPRのマージのみでIssueの完了条件を満たす場合: `Closes #N`（またはGitHubが対応する同義語）を使う。マージ時にGitHubが自動的にIssueをクローズする
   - 対応するIssueと異なるリポジトリでPRを作成する場合を考える。または他リポジトリ側の追加対応が完了して初めてIssueの完了条件を満たす場合も同様である。具体的には複数リポジトリにまたがる変更、下記「複合action・pinned tagを伴う変更の展開確認」に該当するケース等である。`Refs #N`など、自動クローズされない参照表現を使う
2. **`Closes #N`を使った単一リポジトリ完結のIssueは、マージ後に改めてクローズの要否を判断・操作する必要が無い**。GitHubの自動クローズに委ねてよい
3. **`Refs #N`で参照した複数リポジトリにまたがるIssueは、関連する全リポジトリのPRがマージされたことを確認したうえで手動でクローズする**。dev-standardsの変更は、代表の参照側（karuta）の`consumer-check`の成功を併せて確認する。全プロダクトでの取り込み・再検証は求めない（#1527）
4. Issue本文に未完了のチェックリスト項目（例: 実機での見た目確認等、人間の手を要する確認）が残っている場合は、対応するPRがマージされていてもクローズしない。全項目が満たされたことを確認してからクローズする

## PR本文での「直接の目的」と「副作用」の明記（重要）

`npm install`等で新規の依存パッケージを追加すると、依存解決（npm dedup）の副作用が生じることがある。この副作用により、対象外の既存パッケージまで`package-lock.json`上で間接的にバージョンが変動する場合がある。例えば、新規devDependencyの依存先が既存の間接依存より新しいsemver範囲を要求し、1つに重複排除される共有コピーが引き上げられるケースである。これはソースコードの変更を伴わない`package-lock.json`限りの副作用である。PR差分を見ても対応する「コードの変更」が見つからず、読み手を混乱させる（実際にこの混乱が発生した事例: bamiyanapp/dev-standards#687）。

`dependency-risk-summary` job（`enable_dependency_risk_summary`）が投稿するRisk Summaryコメントがある。このコメントは`package-lock.json`の差分を機械的に列挙するだけである。「Issueが要求する直接の変更」か「依存解決の副作用」かを区別しない。そのため、この区別はPR本文側で人間が明記する必要がある。

新規依存パッケージの追加等に伴い、このような副作用が同じPR内に含まれる場合、PR本文に以下を明記する。

- **直接の目的**: Issueが要求する変更そのもの（新規コード・設定変更等）
- **副作用**: 上記以外に`package-lock.json`等へ連動して入った変更。対象パッケージ名・バージョン変化・原因となった直接依存の追加を一言で記載する

機能開発と依存更新を別Issue・別PRへ厳密に分割する必要はない（分割コストの方が大きいと判断、bamiyanapp/dev-standards#687参照）。この副作用の明記だけで、リスクの切り分けは十分に担保できる。

## push済みなのに「未pushのコミットがある」と警告が続く場合

クローンのfetch設定が`main`だけの環境では、作業ブランチの`origin/<ブランチ>`が存在しないと判定され、push済みでも警告が繰り返されることがある。

1. `git ls-remote --heads origin <ブランチ>`で、リモートにブランチが存在しSHAが`HEAD`と同じことを確認する
2. 同じなら、`git fetch -q origin +refs/heads/<ブランチ>:refs/remotes/origin/<ブランチ>`でリモート追跡参照を作る。警告が止まる

## CI失敗の調査手順

1. ジョブのステップ一覧で、`conclusion: failure`のステップを先に特定する。ログ末尾だけを取ると、後処理（credentialsの削除等）の行ばかりで原因に届かない
2. そのステップの時刻付近のログだけを見る。出力が大きいときは、保存先のファイルを`python3`で文字列検索する。ログの署名付きURLはサンドボックスのプロキシに拒否されることがある
3. 本番に対して実行するE2Eのカバレッジが閾値を割った場合は、PRの変更と無関係に変動していることがある。次の順で切り分ける
   - PRの差分がE2Eの対象に触れているか
   - `main`のCIが成功しているか
   - 失敗したジョブの再実行は1回までにする

## push後にCIの`commitlint`ジョブが失敗した場合の切り分け

mainへのpush（PRマージ）をトリガーに実行されるCIの`commitlint`ジョブが失敗することがある。
原因が直前のコミットメッセージの体裁（git-conventions Skill参照）とは限らない。
このジョブは実際のcommitlint検証より前に`npm ci`を実行して依存関係をインストールする構成になっていることがある。対象はリポジトリ**ルート直下**（frontend/backendとは別の、commitlint/semantic-release用の依存関係）である。ルート直下の`package.json`/`package-lock.json`が同期していない場合を考える。`npm ci`が`npm error Missing: <package>@<version> from lock file`で失敗する。コミットメッセージの内容に関わらずこのジョブ自体が失敗する。

### 切り分け手順

1. 失敗したジョブのログを確認する。エラーが`npm ci`由来（`npm error ... Missing: ... from lock file`等のインストールエラー）かを確認する。あるいはcommitlint本体の出力（`✖ ... problems`等の検証エラー）かを区別する。
2. `npm ci`由来の場合は、直前のコミットメッセージの体裁を疑わない。リポジトリルート直下で`npm install`を実行し、package-lock.jsonをpackage.jsonと同期させる（`package.json`自体は変更しない）。`npm ci --dry-run`が成功することを確認する。確認できたら、最小限の修正コミットとして別途push・PR作成する。
3. commitlint本体の出力の場合のみ、git-conventions Skillのフォーマット規則と照らして
   直前のコミットメッセージを修正する。

疑わしい場合は、`npx commitlint --from <対象の親コミット> --to <対象コミット> --verbose`をローカルで実行する。対象コミットのメッセージ自体が実際に規則違反かどうかを先に確認してから対応方針を決める。

`commitlint`ジョブはPRタイトル自体も検証する（`pull_request`イベント時、Squash merge時にmainへ残る唯一のコミットの件名になるため）。**このPRタイトル検証が失敗した場合、PRタイトルをGitHub API等で修正しただけでは直らない**。失敗したワークフロー実行を`rerun_failed_jobs`で再実行しても直らない。そのrunが最初にトリガーされた時点の`pull_request`イベントペイロード（修正前の古いタイトル）を再利用するだけである。GitHub側の最新のPR状態を再取得しないため、同じ失敗を繰り返す（bamiyanapp/karuta#920で実際に発生）。
PRタイトル修正を実際に検証させるには、新しい`pull_request`イベント（`synchronize`、
実質的には新しいpush）を発生させる必要がある。他に反映すべき変更が無い場合は、
空コミット（`git commit --allow-empty`、有効なConventional Commitsメッセージを付与）を
pushすればよい。

## 複合action・pinned tagを伴う変更の展開確認（重要）

dev-standardsの複合action（`.github/actions/*`）は、参照側リポジトリから`reusable-ci.yml`経由でpinned tagにより参照される。詳細はbamiyanapp/karuta#583を参照。`reusable-ci.yml`自身も、内部の各jobで当該複合actionを利用する。そのため、`.dev-standards-actions`という名前で**自己参照のpinned tagチェックアウト**（`ref: vX.Y.Z`）を持つ。

この複合actionの実装を変更した場合、次の2点を確認しないと、PRがマージされても修正が実際には反映されない。

1. **自己参照タグは自動更新されない**。変更を含む新しいタグは、このPRのマージ・リリース後に初めて発行されるため、同じPR内で自己参照タグをその新タグへ更新できない。新規機能追加の場合はこの自己参照チェックアウト自体が無いため、いったん無効化した状態でリリースしてタグを発行し、フォローアップPRで有効化する「ブートストラップ」対応が必要になる。既存actionの内部実装変更の場合はブートストラップ問題は無いが、リリース後に自己参照タグを新タグへ更新するフォローアップPRが別途必ず必要である
2. 参照側リポジトリ（karuta等）の`ci.yml`が指す`reusable-ci.yml`自体のpinned tagも、上記フォローアップを含む新タグへ更新されているか

**実際にこの見落としが2回発生している**（bamiyanapp/karuta#837、#849）。1回目の発生を受けて本節を追加したにもかかわらず、直後の別の複合action修正（issue #849）で全く同じ見落としを繰り返した。「あとで確認する」という運用は機能しない。そのため、`.github/actions/*`配下を変更するPRを作成した場合は、次の手順を機械的に実行する（「後で気づいたら直す」ではなく、その場でTODOとして扱う）。

- PR作成直後に、`grep -n "ref: v" .github/workflows/reusable-ci.yml`で現在の自己参照タグの値を確認する。チャット上で「このPRのマージ・リリース後、自己参照タグ（現在`vX.Y.Z`）の更新フォローアップが必要」と明示的に述べる
- 当該PRがマージされ新タグが発行されたことを確認したら、他の作業に進む前に、まずこのフォローアップ（自己参照タグの更新）を実施する
- **フォローアップコミットは必ず`fix(ci)`型を使う**。`chore`型では絶対にコミットしない。semantic-releaseは`chore`コミット単体では新しいリリース（新タグ）を発行しない。そのため、`chore`型で自己参照タグを更新しても、その修正自体が永久にどのタグにも含まれない（bamiyanapp/dev-standards#395で実際に発生）。過去の同種フォローアップ#123・#128はいずれも`fix(ci)`型で正しくリリースをトリガーしていた。にもかかわらず、後続の#391で誤って`chore(ci)`型を使った。issue #388の修正がv2.12.0時点でも一切反映されていなかった
- 自己参照タグの更新フォローアップが済み、代表の参照側（karuta）の`consumer-check`が成功していれば、元issueをクローズしてよい。全プロダクトでの取り込み・動作確認は、完了条件にしない（#1527）

<details>
<summary>pinned tag展開確認のロールアウト手順（mermaid図）</summary>

```mermaid
flowchart TD
    Change[複合actionの実装を変更] --> PR[PRを作成]
    PR --> Note[grep -n 'ref: v'で現在の<br/>自己参照タグを確認・明示]
    Note --> Merge[PRマージ・新タグ発行]

    Merge --> SelfRef[dev-standards自己参照タグの更新]
    SelfRef --> FixCommit[fix ci 型でフォローアップコミット<br/>chore型は使わない]
    FixCommit --> NewTag[新タグが発行される]

    Merge --> ConsumerRepo[参照側リポジトリ karuta等の<br/>ci.yml のpinned tag更新]
    NewTag --> ConsumerRepo
    ConsumerRepo --> Verify[main上で実際に<br/>意図した効果が出ているか再検証]
    Verify --> Close[元issueをクローズ]
```

</details>

![pinned tag展開確認のロールアウト手順 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/SKILL.png?beb71737bdbeb49528789ad5abe978120c826f13)

**PRがマージされた・CIが成功した、というだけでは「実際に修正が反映された」ことを意味しない**。このような複数段階のロールアウトが必要な変更では、Issueをクローズする前・完了報告をする前に、実際にmain上の挙動・生成物を再検証する。例えば、生成されたファイルの形式・内容を実際に確認する、参照側リポジトリの`ci.yml`で実際に使われているタグを確認する等である。CIが緑であることや「マージできた」という報告だけを根拠に完了と判断してはならない。

## 新規reusable workflow・機能追加時の確認事項（再発防止チェックリスト）

issue #945〜#977（deprecated検知機能の追加）の一連の作業で、2つの構造的な落とし穴に遭遇した（issue #980）。いずれも特定プロダクトに固有ではなく、dev-standardsのreusable workflowを使う全リポジトリに共通する再発性のパターンのため、着手前に以下を確認する。

### 1. reusable workflowの自己参照pinned tagバグ

新規スクリプトと、それを呼ぶreusable workflow自身の内部`actions/checkout`のref指定を**同じPRで追加してはならない**。そのPRのマージ・リリースによって初めて該当スクリプトを含むタグが発行されるため、同じPR内で指定できる値は常に「まだ存在しない」か「1つ前の、該当スクリプトを含まないバージョン」のいずれかになる。

- 実例: PR #972で`reusable-dependency-deprecation-scan.yml`と`dependency-deprecation-scan.js`を同時に追加した。その際、ワークフロー内部の自己参照checkoutステップのrefを誤って1つ前のバージョン（該当スクリプトがまだ存在しないバージョン）としてしまい、issue #977としてバグ修正が必要になった
- 類似の「pinned tagとsubmodule参照の更新漏れ」は、karuta側（`promote-canary.yml`）でも過去に複数回発生している（karuta#1684・#1690）
- **対応**: 新規スクリプト・新規reusable workflowの追加と、それを呼ぶ側（reusable workflow自身の自己参照、または参照側リポジトリの`ci.yml`等）のref更新は分離する。新規追加のPRでは自己参照チェックアウト自体を無効化した状態でリリースする。タグ発行後のフォローアップPRで有効化・ref指定する（上記「複合action・pinned tagを伴う変更の展開確認」の「ブートストラップ」対応と同じ考え方）

### 2. `permissions:`ブロックの暗黙的ゼロ化

workflowに明示的な`permissions:`ブロックを書くと、デフォルト値ではなく**指定していないスコープは全て「none」**になる。reusable workflowの呼び出し元で必要な権限（例: 呼び出し先が内部で使う`actions/checkout`が必要とする`contents: read`）を見落として書き漏らすことがある。その場合、呼び出し先のjob自体が1つも作られない`startup_failure`（ログも残らない）で即座に失敗する。原因特定が難しい割に再発しやすい。

- 実例: karuta#1696で`permissions: issues: write`のみを書き、`contents: read`を書き漏らした
- **対応**: reusable workflow呼び出し元に`permissions:`を明示する場合を考える。その場合、呼び出し先workflow・composite action内部が必要とする権限（`actions/checkout`の`contents: read`等）を含めて指定したかを確認する。呼び出し先の`jobs.<id>.permissions`・内部で使うactionの`action.yml`を実際に読んで洗い出す

### 3. scheduled workflowの動作確認

新規・変更したscheduled workflow（`on: schedule`を持つworkflow）は、次のscheduleまで待たずにマージ前に検証する。対象ブランチで`workflow_dispatch`を実際に実行し、動作確認してからマージする。

## `.github/workflows/*`変更時の自動マージ失敗（BOT_TOKENのworkflowスコープ不足、履歴）

`.github/workflows/*.yml`（`ci.yml`・`cd.yml`等）を変更するPRで、ある事象が発生していた。CIの品質チェック（lint/test/e2e等）が全て成功していても`ci / merge`ジョブ自体が失敗する。その結果、自動マージされないという事象である（bamiyanapp/karuta#920で発生）。

**症状**: `ci / merge`ジョブのログに以下のエラーが出る。

```
refusing to allow a Personal Access Token to create or update workflow `.github/workflows/<file>.yml` without `workflow` scope
```

**原因**: GitHubのMerge PR APIには仕様がある。`.github/workflows/`配下のファイルを含む変更をマージする際、使用しているトークンに`workflow`スコープが無いと403を返す仕様である。`merge`ジョブが使う`BOT_TOKEN`にこのスコープが付与されていないと発生する。

**dev-standardsでは解消済み**: PR #214・#221では`ci / merge`ジョブが正常に成功している（2026-08-15確認）。いずれも`.github/workflows/*`を変更するPRである。dev-standardsのBOT_TOKENには現在`workflow`スコープが付与されている。そのため、**dev-standards自身のPRについては本制約はもはや発生せず、「事前に手動マージが必要と伝える」対応は不要**。

**他リポジトリでは個別確認が必要**: `BOT_TOKEN`は各リポジトリが個別に設定するシークレットである。そのため、この解消はdev-standards固有であり、他の参照側リポジトリ（karuta等）に自動的に及ぶものではない。`.github/workflows/*`を変更するPRを作成する際は、まず`ci / merge`ジョブの実行結果を確認し、上記403エラーが再び出た場合にのみ以下のとおり対応する。

- これはワークフローYAMLの記述ミスやコミットメッセージの体裁とは無関係の、トークン権限設定の問題。差分の内容を疑ってリトライや修正を試みても解決しない
- 恒久的な修正には`BOT_TOKEN`（GitHub App/PATのシークレット）に`workflow`スコープを追加する必要がある。これはGitHub上のシークレット・トークン設定変更である。**Claudeが実行できる範囲を超える（人間による対応が必須）**。発見したら、原因（403エラーの内容）を明示してユーザーに報告し、対応を委ねる
- 恒久対応がなされるまでの間、`.github/workflows/*`を含むPRは自動マージされない。CIの品質チェックが全てgreenであることを確認したうえで、人間がGitHubのWeb/モバイルアプリからPRを手動でマージする必要がある。スマートフォンのブラウザ操作で完結するため、「開発環境の制約（スマホオンリー）」には抵触しない

## PR（MR）承認・マージ禁止

禁止事項の実体はCLAUDE.md「PR（MR）承認・マージ禁止」を参照する（本Skillでは重複記載しない）。上記「作業終了」フローで事前承認されるのはPR作成（`gh pr create`）・コメント投稿までであり、承認・マージには一切及ばない点に注意する。
