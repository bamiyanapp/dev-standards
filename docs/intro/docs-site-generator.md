# 参照側の文書を、サイトにする生成処理

参照側のリポジトリの`docs/`を、スマホで読みやすい静的サイトにする。
dev-standardsの文書サイト（[`bamiyanapp.github.io/dev-standards/docs/`](https://bamiyanapp.github.io/dev-standards/docs/)）と同じ生成処理を使う（issue #2518）。

## 現在の範囲

段階4（dev-standards自身も、同じ設定の仕組みで生成する）まで、できている。

| 段階 | 内容 | 状態 |
| --- | --- | --- |
| 1 | 生成処理を、設定で動く形に切り出す | できている |
| 2 | 階層のない文書と、READMEの表の説明に対応する | できている |
| 3 | 参照側から呼べる複合actionにする | できている |
| 4 | dev-standards自身も、この部品を使う形に直す | できている |
| 5 | 導入手順を、`dev-standards-adoption`に載せる | これから |

## 使い方

次のコマンドで、設定のJSONから、サイトを作る。

```bash
cd site && npm ci
node scripts/build-docs-site.js --config <設定JSON> --out <出力先>
```

出力先に、`docs/`（文書のページ）と`fonts/`（共通フォント）ができる。
依存を入れない環境（テストなど）では、`--skip-fonts true`を付けると、フォントの複製を省ける。公開用のサイトでは、付けない。
文書のページは、`<出力先>/docs/`の下に置かれる。サイトのトップから見て、`/docs/`になる。

## 参照側のworkflowから使う

複合action`build-docs-site`を呼ぶ。公開先への配置は、呼び出し側で行う。

```yaml
jobs:
  docs-site:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - id: docs
        uses: bamiyanapp/dev-standards/.github/actions/build-docs-site@<タグ>
        with:
          config: docs-site.json
          out-dir: docs-site-dist
      # 出力先の docs/ を、公開先（S3・GitHub Pagesなど）の /docs/ へ置く
```

| 入力 | 内容 | 既定 |
| --- | --- | --- |
| `config` | 設定のJSONのパス（呼び出し側のルートから） | 必須 |
| `out-dir` | 出力先（呼び出し側のルートから）。既存の内容は消える | 必須 |
| `node-version` | 生成に使うNode.js | `24` |

出力`out-dir`は、出力先の絶対パスである。
共通フォントの依存は、このactionのリポジトリ（dev-standards）の`site/`で`npm ci`する。呼び出し側では、何も入れない。

## 設定のJSON

| 項目 | 内容 | 既定 |
| --- | --- | --- |
| `root` | 文書のあるリポジトリのルート。設定JSONからの相対パス | 設定JSONのある場所 |
| `siteTitle` | ページのタイトルに付く、サイトの名前 | `bamiyanapp Works` |
| `docsTitle` | 文書サイトの名前 | `開発共通ドキュメント` |
| `homeLabel` | パンくずの一番上の名前。戻り先は、文書サイトの1つ上のページ | `アプリ一覧` |
| `repoUrl` | 文書内のGitHubリンクを、サイト内のページへ置き換えるときのリポジトリ | dev-standards |
| `categories` | 分類の一覧（`name`・`slug`・`subgroups`・`docs`）。`docs`に文書のパスを並べると、その分類に入る。省略すると、分類なし | なし |
| `descriptionsFrom` | 文書の説明を読むMarkdown。表の行（`\| [名前](パス) \| 説明 \|`）から読む。リポジトリのルートからのパス | なし |
| `fontsDir` | フォントの置き場（出力先からの相対パス）。参照側のアプリが、同じ場所に`fonts/`を持つときの重なりを避ける | `fonts` |
| `avatar` | ファビコンに使う画像。設定JSONからの相対パス。省略するとアイコンを付けない | なし |

設定を渡したときは、dev-standards専用の要素を出さない。
- スキル・`CLAUDE.md`・Cline向けルールの収集
- サンプルコードのラインナップの検査
- `SECURITY.md`・`THIRD_PARTY_NOTICES.md`の収集
- 「かんたんAI駆動開発ガイド」へのリンク
- 更新通知（`version.json`の確認）

## dev-standards自身の設定

dev-standards自身も、同じ設定の仕組みで生成する。設定は、`site/docs-site.json`である。
- `profile`が`dev-standards`のときだけ、スキル・`CLAUDE.md`・Cline向けルール・サンプルコード・AIガイドなど、dev-standards専用の収集と外枠を使う
- 分類（`categories`）は、このファイルで定める。コードには書かない
- 環境変数`DOCS_SITE_CONFIG`を渡さないときは、このファイルを読む

## 文書の集め方

`docs/`の下のMarkdownを、すべて集める。
分類の索引（`docs/<分類>/README.md`）があれば、その並びを使う。
索引に無い文書は、置き場所の分類へ入れる。分類が決まらないものは、「その他」にまとめる。

階層のない`docs/*.md`は、設定の`categories`で、分類ごとに並べて指定する。
```json
{
  "descriptionsFrom": "README.md",
  "categories": [
    { "name": "企画", "slug": "plan", "docs": ["docs/event-concept.md", "docs/event-process.md"] }
  ]
}
```
- 指定した文書が無いときは、分類を示して、生成を止める
- どの分類にも指定しなかった文書は、「その他」にまとまる。11件を超えると、頭文字で分かれる
- 説明は、`descriptionsFrom`の表から読む。表に無い文書は、本文の最初の段落を使う

## 既知の制約

- フォントは、既定ではサイトのルートの`fonts/`に置かれる。参照側のアプリと重なるときは、`fontsDir`で置き場を変える
- 文書のページは、`docs/`の下に出る。出力先を変える設定は、まだ無い
- 生成には、`site/`で`npm ci`した依存（共通フォント）が要る

## 確かめ方

- `scripts/site-docs-standalone.test.js`: 階層のない文書から生成できること、dev-standards専用の要素が出ないこと、リンクが置き換わること
- `scripts/site-docs-hierarchy.test.js`: dev-standards自身の文書サイトが、従来どおりであること
- 段階1の変更の前後で、dev-standardsのサイトの出力は、ビルド時刻の印を除いて、同一である
