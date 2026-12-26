# コード品質規約（lint・stylelint・CodeQL・textlint・dependency-cruiser）（5 / 6）

## textlint

Markdownドキュメント（`docs/*.md`・`README.md`・`.claude/skills/**/*.md`等）を持つプロダクトでは、`textlint`を導入する。

- **共有設定**: `commitlint.config.cjs`・`stylelint.config.cjs`と同様の扱いである。dev-standardsルートの`textlint.config.cjs`をsymlinkでそのまま利用する（`sync-manifest.json`にエントリ済み）。プロダクト固有のカスタマイズは想定しない
- **ベース**: `textlint-rule-preset-ja-technical-writing`をベースとし、以下のとおり調整する
  - `sentence-length`: **preset既定値の100文字**。既存ドキュメントには、issue/PR番号や過去の経緯を伴う因果関係の説明を1文に埋め込む冗長な文体が残っていた。issue #455で300→200→150→100の順に段階的に閾値を引き下げるラチェット方式で解消した。対応Phaseは1（issue #509〜514）・2・3（issue #1127〜1129）であり、いずれも対象ファイルの長文を意味を変えず分割した
  - `no-doubled-joshi`・`max-ten`・`max-comma`: 100文字到達時点で有効化の要否を再確認した。有効化すると実測106件の違反（1文中に同じ助詞が複数回登場するケース等）が新たに発生することを確認した。いずれも文分割を前提とするルールのため、`sentence-length`の分割だけでは解消できない。大規模な追加書き直しが必要になるため、現時点では無効化を維持する（再度有効化を検討する場合は、改めてサブIssueとして分解すること）
  - `no-mix-dearu-desumasu`: 本ルールは「です」「ます」で終わる文を実装上の判定根拠にしている。常体（「〜する。」等の辞書形終止）のみで書かれた文書では判定材料が無く、明示的な「である。」文をむしろ誤検知する。dev-standardsの各ドキュメントは全体を通じて常体で統一されているため無効化する
- **ファイルサイズ**: 独自ルール`textlint-rules/max-lines.js`（issue #537）を`--rulesdir textlint-rules`経由で読み込む。`error`重要度で有効化する。ESLintの`max-lines`（コード側、上記「lint」参照）と同じ狙いだが、textlint本体・presetにはファイル全体の行数を検知するルールが無いため独自に実装した。コードフェンス（` ```mermaid `等の図・コードブロック）・テーブル行は、性質上まとまった行数を要する一方、分割によって可読性が上がるものではないため、行数カウントから除外する。しきい値は200行（コードフェンス・テーブル・空行を除いた実効行数）である。dev-standards自身の現状最大ファイル（[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)、実効178行）に対しわずかな余裕を持たせたラチェット値
  - **【重要】`max-lines`を`textlint.config.cjs`の`rules`オブジェクトへ書いてはならない**（issue #595）。`--rulesdir`経由でのみ解決できる独自ルールを設定ファイルの`rules`へ併記すると問題が起きる。textlintの設定ファイル読み込み処理は「宣言された全ルールを通常のnpmパッケージとして解決しようとし、1つでも失敗すると設定ファイル全体のルールを無言で0件にする」という挙動をとる。この結果、`preset-ja-technical-writing`側が丸ごと機能しなくなる（CIは常に成功を返すため気付きにくい）。`max-lines`自体は`options.max || 200`で既定値を自前で持っているため、`--rulesdir textlint-rules`を渡すだけで（設定ファイルへの追記無しに）有効化される
- **CIへの組み込み**: stylelintのように参照側リポジトリのpackage.jsonへtextlint本体を追加する必要はない。`reusable-ci.yml`の`enable_text_lint: true`を指定するだけでよい。`text_lint_paths`（`mermaid_doc_paths`と同形式のカンマ/改行区切りglob）も指定する。`text-lint` jobがnpx経由でtextlint本体・presetを取得し、`--rulesdir textlint-rules`で独自ルールも合わせて実行する。詳細は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)「`reusable-ci.yml`」を参照。[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)「1. CIワークフロー」も参照
  - **textlintの版は、`package-lock.json`と同じにそろえる**（[#2254](https://github.com/bamiyanapp/dev-standards/issues/2254)）。CIの固定の版は、`reusable-ci.yml`の`textlint`工程にある。ローカルの版と食い違うと、ローカルで通った文章が、CIの旧版のルールで落ちる。食い違いは、`scripts/check-tool-versions.js`が、テストと`preflight.js`で検出する。版を上げるときは、lockfileと`reusable-ci.yml`を一緒に直す
- **導入前の確認**: 上記の調整・無効化理由は、いずれも「長い複文・常体で統一する」というdev-standardsの文体を前提にしている。プロダクト側のドキュメントがですます調中心、または短文中心の文体を採用している場合は、この共有設定をそのまま使わず、プロダクト側で個別に調整することを検討する
- **プロダクト固有の例外**（issue #1295）: プロダクト名等の固有名詞が`max-kanji-continuous-len`（漢字連続長）へ誤検知される場合を考える。共有設定へ小さな例外のみ加えたい場合である。`textlint.config.cjs`を`sync-manifest.local.json`へ`overrides: ["textlint.config.cjs"]`で登録する。これによりsymlink管理の対象から外れる。参照側リポジトリ自身の`textlint.config.cjs`を実ファイルとして用意する。`require("./dev-standards/textlint.config.cjs")`で共有設定を取り込んだ上で`rules`を上書きする（examination#615が実例）。`overrides`に登録しないままsymlinkを実ファイルへ置き換えると、`bootstrap.js`が`blocked`状態を検知しCIが失敗する
