# reusable workflow 導入・入力リファレンス（22 / 23）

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

関数の中で遅延読み込みする依存の欠落は、この検証では見つからない。`dependencies`の突き合わせは、[Lambda配布物の依存の検証](../../../backend/api-data/lambda-package-dependency-check.md)を参照する。
