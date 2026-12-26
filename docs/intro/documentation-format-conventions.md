# ドキュメントの表現形式（文章・表・mermaid図）の選び方

Markdownドキュメントの内容を、文章・箇条書き・表・mermaid図のどれで表現するかの判断基準をまとめる。既存ドキュメントへの後追い適用はissue #463で個別対応済み。新規ドキュメント作成時・他の参照側リポジトリでも、この基準を最初から使う。

## 表が向くケース

- 複数項目について、同じ種類の属性（名前・値・条件・理由等）を並列に列挙している
- 条件分岐の対応表になっている（入力パターンごとに結果が変わる一覧）
- 複数のリポジトリ・複数のファイルで、同種の情報を比較している

## mermaid図が向くケース

| パターン | 使う図の種類 |
|---|---|
| 分岐を含む手順・フロー | flowchart |
| 複数コンポーネント間のやり取り（呼び出し関係・依存関係） | sequenceDiagram |
| 状態遷移 | stateDiagram |
| ASCIIアートで手書きされた構成図の置き換え | flowchart |

## mermaid図のレイアウト（スマホオンリー環境への配慮）

CLAUDE.md「開発環境の制約（スマホオンリー）」の通り、レンダリング結果の確認はスマートフォンのブラウザ（GitHubモバイルアプリのPR差分ビュー・Job Summary等）に限られる。画面幅が狭いため、極端な縦長・横長の図はどちらも読みにくくなる。

- **縦長すぎる図**: GitHubモバイルアプリのインライン自動プレビューは、極端に縦長な画像（実例: 2568x5205px）を読み込めず、画像が表示されないことがある。タップして直接開けば表示される（issue #1044で実機確認済み）
- **横長すぎる図**: 画面幅に収めるため画像全体が縮小表示される。横に長いほど縮小率が大きくなり、ノード内のテキストが判読できないほど小さくなる（issue #1053系列で実機指摘）

flowchartの方向は、原則`TD`（上から下）で統一する（issue #1072）。GitHubモバイルアプリは縦スクロールが基本操作であり、横スクロールが必要な`LR`より読みやすい。新規に追加するflowchartは`TD`で書き、既存の`LR`図を変更する機会があれば`TD`へ揃える。

ノードが5〜6個を超える一本道の`flowchart TD`は、縦に長くなりすぎることがあるため、以下のいずれかで縦横比を整える。

- 関連するノードを`subgraph`でグループ化する。一本の長い鎖を複数の短い塊に分割する。実例は[`dependency-risk-judgment-renovate-logic.md`](../ci-cd/cicd-security/dependency-risk-judgment-renovate-logic/README.md)の判定フロー全体図である。[`ops-monitoring-pattern.md`](../backend/ops-integration/ops-monitoring-pattern/README.md)の監視フロー図も同様である。判断基準は縦横比であり、`TD`方向を維持したまま`subgraph`で縦の長さを抑える。単に方向を変える（`TD`→`LR`）ことは縦横比の解決策として採用しない（上記のとおり`TD`統一を優先するため）
- ノード数自体が多く、`subgraph`分割をしても縦横どちらの辺も長くなってしまう場合は、1つの図に収めようとせず、関心事ごとに複数の図へ分割する

いずれの対処でも、`@mermaid-js/mermaid-cli`でローカルレンダリングし、出力画像の縦横比が1:4〜4:1程度に収まることを確認してから採用する。

新規にmermaid図を追加する際・既存の図を変更する際は、この縦横比を確認することを既定の作業とする。

## 対象外とする基準

以下は無理に表・mermaid図へ変換しない。変換のための変換を避ける。

- 分岐の無い単純な逐次手順
- 既に十分読みやすい箇条書き

## ドキュメントの階層（分類・小分類・索引）

ドキュメントは、Web版ドキュメントと同じ分類・小分類の階層で置く。置き場所は`docs/<分類>/[<小分類>/]<文書>.md`とし、分類・小分類の索引は各ディレクトリの`README.md`である。全体の索引は[`docs/README.md`](../README.md)である。

- 1つの索引に載せるのは、グループ見出し（`##`）ごとに11件以下とする。超える場合は、索引へグループ見出しを足して分ける（文書は移動せず、Web版では見出しごとに小分類として出す）
- 新規ドキュメントは、該当する分類（小分類）のディレクトリへ置き、その索引へ1行追加する。Web版の分類・並び・説明は、ディレクトリ構成と索引の記載順から導出するため、生成側へ割り当てを書かない
- AI駆動開発ガイドの文書は`docs/ai/`へ置く。Web版では`ai/`配下のページとして公開する
- `CLAUDE.md`（リポジトリ直下）と`.claude/skills/`配下のスキルは、ツール規約上の置き場所のため移動しない。階層は[`docs/skills/README.md`](../skills/README.md)の索引で示す
- 長い文書のうち、Web版で6ページ以上に分割されるものは、元のMarkdownも索引（`README.md`）と分割ファイル（`<文書名>-NN.md`）の形に分ける。分割は見出し単位とし、順に読むと元の文書になる。分割ファイル2件目以降の先頭には、単独で開いても分かるよう文書名と件数の見出しを置く

## ドキュメント1本のボリューム上限（肥大化したら分割する）

`textlint-rules/max-lines.js`（既定200実効行、issue #537）は、コードフェンス・テーブル行・空行を除いた実効行数の超過を検知する。超過時は「ファイルの分割を検討してください」と報告する。

ただし、この除外設計には既知の限界がある。**巨大な表セルに説明文を詰め込むと、実効行数には現れないため検知をすり抜ける**（issue #704で実際に発生。1セル2626文字の行があったが、実効行数としては数行分としてしか数えられなかった）。そのため、lintが0件であることをもって「分割不要」と判断しないこと。

以下のいずれかに該当する場合、lintの結果に関わらず分割を検討する。

- 独立したサブシステム・設定グループとして切り出せる内容がある。例として、issue #706で依存更新Risk判定を分割した。分割元は[`reusable-workflows-reference.md`](../ai-ops/automerge/reusable-workflows-reference/README.md)である。分割先は[`dependency-risk-judgment.md`](../ci-cd/cicd-security/dependency-risk-judgment.md)である
- 表のセル・箇条書き1項目が、画面を大きくスクロールしないと読み切れない量になっている
- ドキュメントの主題が複数に分かれ、目次（見出し）だけで全体像を把握しづらくなっている

分割する際は、新規ドキュメント追加の既存手順（該当する分類（小分類）の索引への追記、mermaid図を含む場合は`mermaid_doc_paths`の更新。後述の節を参照）に従うこと。

## `enable_mermaid_render`との関係（新規にmermaid図を追加する際は必ず確認する）

`mermaid_doc_paths`は`.github/workflows/ci.yml`にある。詳細は[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「1. CIワークフロー」を参照。これに登録されていないファイルは、GitHubの通常のMarkdownビュー（ファイルをそのまま開いた場合）ではネイティブレンダリングされる。しかし**PR差分ビュー・GitHub API経由でのファイル取得等では図として表示されず、mermaid記法のテキストのまま表示される**（[bamiyanapp/karuta#824](https://github.com/bamiyanapp/karuta/issues/824)）。

CLAUDE.md「開発環境の制約（スマホオンリー）」により、PRレビューはGitHubモバイルアプリのPR差分ビュー経由で行われる。登録漏れはそのまま「レビュー時に図が見えない」という実害に直結し、実際にissue #580で12ファイル・14箇所分の登録漏れが判明した。このため、**新規にmermaid図を追加したら、そのファイルを`mermaid_doc_paths`へ追加することを既定の作業とする**（「単発の追加だから省略してよい」という判断はしない）。

具体的な手順は以下の2点。

1. 対象ファイルを`mermaid_doc_paths`（`.github/workflows/ci.yml`）へ追加する
2. [`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)の埋め込み例と同じ形式にする。mermaidブロック直後（`<details>`で折りたたむ場合はその中）に以下のパターンの画像を埋め込む。

   ```
   ![...(rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/<ファイル名>[-<連番>].png)
   ```

   ファイル名は拡張子を除いた対象Markdownのbasenameとし、1ファイルに複数のmermaidブロックがある場合は`-1`・`-2`のように連番を付ける。命名規則の詳細は`.github/actions/render-mermaid-diagrams/action.yml`のdescriptionを参照する

マージ後の初回レンダリングが完了するまで画像は表示されない（`docs-diagrams`ブランチの`latest/`は`push`イベントのたびに上書き公開されるため、埋め込み自体は最初の1回のみでよい）。

既存ファイルへ図を追加・削除する場合、連番（`-1`・`-2`等）への切り替え・振り直しが必要になる。実際に[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)で、後から図を追加した際にこの追従を忘れたことがある。既存の画像リンクが古いファイル名を指したまま（stale）残る・新規図のリンクが欠落する問題が発生した（[bamiyanapp/dev-standards#1101](https://github.com/bamiyanapp/dev-standards/issues/1101)）。この種の見落としは、`render-mermaid-diagrams` job（`reusable-ci.yml`）内の「mermaid画像リンクの整合性を確認する」ステップがCIで検知する。実装は`scripts/check-mermaid-image-links.js`である。mermaidブロック数と本文中の画像埋め込みリンク数が一致しない場合、CIが失敗する。
