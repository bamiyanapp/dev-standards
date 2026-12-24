# 公開リポジトリのGitHub Actionsで秘密情報を露出させないパターン

**前提**: [`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md)と同じく、bamiyanapp配下のリポジトリは基本的に公開（Public）である。GitHub Actionsの実行履歴（ログ・Job Summary含む）は、公開リポジトリでは**未ログインの第三者でも閲覧できる**。同文書が「個人情報」を対象にしているのに対し、本書は「秘密情報・認証情報（トークン・パスワード・APIキー等）」を対象にする。

対象読者は、[`sandboxed-agent-production-data-pattern.md`](sandboxed-agent-production-data-pattern.md)のような`workflow_dispatch`＋Job Summaryパターンを使う全プロダクト。

## 原則: Job Summary・ログは公開リポジトリでは公開ページである

[`sandboxed-agent-production-data-pattern.md`](sandboxed-agent-production-data-pattern.md)は、スマホオンリー環境（ローカルCLI操作ができない）向けの設計を積極的に推奨している。具体的には「`workflow_dispatch`はGitHubのWeb/モバイルアプリから実行でき、結果はJob Summaryでその場から確認できる」という設計である。この設計自体は有効だが、**Job Summaryへ出力してよいのは非機密情報（調査結果・処理件数・成否等）に限る**。秘密情報を一度でもJob Summaryへ平文出力すると、その実行履歴が残っている限り誰でも閲覧できてしまう。

## アンチパターン: 人間にコピー&ペーストさせるためJob Summaryへ平文表示する

`workflow_dispatch`ワークフローが秘密情報（APIトークン等）を取得し、人間が値を読んでGitHub Secretsへ手動登録する運用は避ける。「人間が読める形で見せる」ことと「公開されている」ことは、公開リポジトリでは同じ意味になる。

GitHub Actionsは`::add-mask::`した値をログだけでなくJob Summaryでも一律「`***`」に伏せる仕様を持つ。これは**秘密情報を意図的に隠したい場合の機能**である。「人間に見せたいから`::add-mask::`しない」という判断は、その値を全世界へ公開する判断と同義になる。

## 実際に発生したインシデント

bamiyanapp/examination#514。E2Eテスト専用Cognitoユーザーの`refresh_token`を、`AdminInitiateAuth`で取得する。取得後にJob Summaryへ意図的に平文表示し、人間が`E2E_SECRETS_JSON` Secretへ手動でコピー登録する設計になっていた。examinationは公開リポジトリのため、この実行履歴のJob Summaryが誰でも閲覧可能な状態で残り続け、`refresh_token`が実質的に公開されていた。

## 安全なパターン: ワークフロー自身がSecretsへ直接書き込む

人間の手動コピー&ペーストを介さず、ワークフロー自身が[GitHub CLIの`gh secret set`](https://cli.github.com/manual/gh_secret_set)等でSecretsへ直接書き込む設計にする。

```yaml
- name: Update secret
  env:
    GH_TOKEN: ${{ secrets.BOT_TOKEN }} # GITHUB_TOKEN既定値はSecretsを書き込めない
  run: |
    echo -n "$NEW_SECRET_VALUE" | gh secret set MY_SECRET --repo "${{ github.repository }}"
```

- `gh secret set`の呼び出しには、対象リポジトリのSecretsへ書き込める権限を持つトークンが必要。デフォルトの`GITHUB_TOKEN`にはこの権限が無い。そのため、`repo`スコープを持つclassic PAT、またはSecrets書き込み権限を持つfine-grained PAT（`BOT_TOKEN`等）を使う
- 取得した値自体は、他の秘密情報と同様に`::add-mask::`し、Job Summary・ログのいずれにも出力しない
- Job Summaryには「Secretの更新に成功したかどうか」等の非機密な結果のみを出力する

## 既に平文表示してしまった秘密情報への対応

過去の実行でJob Summary・ログへ平文出力してしまった秘密情報がある。これは**リポジトリのコミット履歴と同様に「後から消せない」前提で扱う**。[`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md)「原則: 一度コミットした個人情報は『消せない』前提で運用する」と同じ考え方である。ワークフローの修正だけでは不十分で、以下をあわせて行う。

- 露出した認証情報自体を失効・再発行する（例: Cognitoの`AdminUserGlobalSignOut`でrefresh_tokenを無効化してから再発行する、APIキーをローテーションする等）
- 可能であれば、過去に平文表示された実行履歴自体の削除も検討する

## 外部 API を呼ぶスクリプトのログの書き方

`::add-mask::`が伏せるのは、登録した値だけである。GitHub Secretsの値は、自動で登録される。**APIの応答に含まれる値は、登録されないため、伏せられずにそのままログへ出る**（[#1959](https://github.com/bamiyanapp/dev-standards/issues/1959)）。書き方で防ぐ。

- ログに出すのは、**メソッド・パス・HTTPステータス**だけにする
- パスにIDやトークンが入るときは、`/users/:id`のように置き換えて出す
- 成功の応答の本文は、出さない。識別子やトークンが入ることがある
- 失敗したときだけ、応答の本文の**先頭300文字**を出す。24文字以上の英数字の連なりは、`***`に置き換える
- 置き換えは、300文字に切る**前**に行う。先に切ると、境目で短くなった値が24文字に届かず、残る

```js
// 悪い例: 応答の本文を、そのまま出す
console.log(await res.text());

// 良い例: 状態だけを出し、失敗したときだけ、伏せた本文を付ける
function describeResponse(method, path, res, text) {
  const head = `${method} ${path} -> HTTP ${res.status}`;
  if (res.ok) return head;
  return `${head} ${text.replace(/[A-Za-z0-9._/+=-]{24,}/g, "***").slice(0, 300)}`;
}
console.log(describeResponse("GET", "/v1/profile", res, await res.text()));
```

## 実行ログの点検（`reusable-actions-log-scan.yml`）

コードを読むだけでは、応答の値がログに出ていることに気づきにくい。直したあとの確認にも、実際のログが要る。`reusable-actions-log-scan.yml`は、実行ログを読み、値の形（トークン・APIキー・JWT・LINEのID等）を探す。

- 調べるのは、ワークフローごとの、直近の成功した実行である。本数は入力で選ぶ
- Job Summaryに出すのは、件数・ワークフロー名・ジョブ名・値の形の種類・行番号だけである。**一致した値は、出さない**
- 値の形の一覧は、`scripts/secret-value-patterns.js`の1か所に置く。足すときは、ここだけを変える

### 導入の手順と入力

呼び出し側は、手動実行（`workflow_dispatch`）のworkflowを用意する。GitHubのWeb画面・モバイルアプリから実行でき、結果はJob Summaryに出る。

```yaml
name: Actions Log Scan
on:
  workflow_dispatch:
    inputs:
      runs_per_workflow:
        description: "ワークフローごとに調べる、直近の成功した実行の本数（1〜5）"
        type: string
        default: "1"
permissions: {}
jobs:
  scan:
    permissions:
      actions: read
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-actions-log-scan.yml@vX.Y.Z
    with:
      self_ref: vX.Y.Z
      runs_per_workflow: ${{ inputs.runs_per_workflow }}
```

**呼び出し元のジョブには、`actions: read`を渡す**。無いと、`startup_failure`になる。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `runs_per_workflow` | ワークフローごとに調べる、直近の成功した実行の本数（1〜5の文字列） | `"1"` |

ログを1件も読めなかったときは、ジョブを失敗にする。「一致なし」と「確認できなかった」を、区別するためである。一部だけ読めなかったときは、そのジョブと理由をJob Summaryに出す。

### 結果の読み方と限界

- **一致があっても、ジョブは失敗にしない**。形だけの検索のため、長い識別子等の誤検知がある。リンク先のログの行を見て判断する
- 本物の秘密情報であれば、先に失効・再発行する。手順は、上の「既に平文表示してしまった秘密情報への対応」に従う
- **一致が0件でも、露出が無いことの証明にはならない**。次のものは、見つからない
  - 小文字と数字だけの値（16進のトークン等）、24文字未満の値、記号で細かく区切られた値
  - 失敗した実行のログと、保存期間が過ぎたログ
  - Job Summaryへ直接書いた内容（APIで取得できない）

## `workflow_dispatch`＋Job Summaryパターン自体は禁止ではない

[`sandboxed-agent-production-data-pattern.md`](sandboxed-agent-production-data-pattern.md)が提供する設計がある。「調査・修正ロジックをコード化しGitHub Actions側に委ねる」という設計であり、引き続き有効である。非機密情報（DynamoDBの調査結果、処理件数、成否等）をJob Summaryへ出力すること自体に問題はない。**出力する値が秘密情報かどうかを都度判断し、秘密情報であれば本書の安全なパターンへ切り替える**、という使い分けが要点である。

## チェックリスト

`workflow_dispatch`ワークフローを新規作成・変更する際に確認する。

- [ ] Job Summary・通常のログ出力に、認証情報・トークン・パスワード・APIキー等の秘密情報が含まれていないか
- [ ] 秘密情報をGitHub Secretsへ反映する必要がある場合、人間の手動コピー&ペーストではなく、ワークフロー自身が`gh secret set`等でSecretsへ直接書き込む設計になっているか
- [ ] 秘密情報を扱うステップで`::add-mask::`を意図的に外していないか（外す場合は、その値がJob Summary等どこにも表示されないことを別途保証できているか）
- [ ] 外部APIを呼ぶスクリプトのログは、メソッド・パス・HTTPステータスだけか（本文は、失敗時だけ、伏せて先頭300文字まで）

## 実例

bamiyanapp/examination#514・PR #515。`.github/workflows/setup-e2e-test-fixtures.yml`の修正で、`refresh_token`の平文表示を廃止し`gh secret set`による直接書き込みへ変更した。

## 関連ドキュメント

- [`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md): 同じ「公開リポジトリ前提」の個人情報版
- [`sandboxed-agent-production-data-pattern.md`](sandboxed-agent-production-data-pattern.md): 本書が注意点を補足する対象の`workflow_dispatch`＋Job Summaryパターン
