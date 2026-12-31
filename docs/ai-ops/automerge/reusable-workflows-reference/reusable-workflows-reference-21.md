# reusable workflow 導入・入力リファレンス（21 / 23）

## `reusable-runtime-version-scan.yml`

既存のdependency-risk-summary・dependency-full-scanはいずれもnpmパッケージ（`package-lock.json`）専用である。AWS Lambda等のマネージドランタイムが実際にどのNode.jsパッチバージョンで稼働しているかはスコープ外だった（karuta#1880、CVE-2026-111497の調査で判明）。

本ワークフローは、呼び出し元が指定するエンドポイント群へ問い合わせる。各エンドポイントは稼働中プロセスの`process.version`を`{ "nodeVersion": "v22.23.4" }`形式で返す必要がある。実例はkarutaの`backend/handler.js` `/get-version`である。問い合わせた結果を、Node.js公式のリリース一覧（`nodejs.org/dist/index.json`）における同一メジャー系列の最新バージョンと比較する。

最新パッチより古いエンドポイントについては、Node.js security working groupが公開する脆弱性データベース（issue #1188）も照会する。参照先は`raw.githubusercontent.com/nodejs/security-wg/main/vuln/core/index.json`である。現在のバージョンが`vulnerable`範囲（npm semver range記法）に該当し、かつ`patched`範囲には該当しない（＝未パッチ）場合のみ対象とする。該当エントリのCVE ID・severityを、issue本文・Job Summaryの「既知の脆弱性（CVE）」列へ記載する。この照合には`semver`パッケージの`satisfies()`を使う。

**`self_ref`の指定は不要である**（issue #2651）。参照中の版を`job.workflow_sha`から自動で特定する。互換のため入力は残しており、明示した場合はその値を優先して非推奨の警告を出す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | 【非推奨】dev-standardsのタグ。書かなくても参照中の版を自動で特定する | `""` |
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
