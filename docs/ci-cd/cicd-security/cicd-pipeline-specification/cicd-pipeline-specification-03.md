# CI/CD Pipeline Specification（共通）（3 / 20）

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

![E2Eスクリーンショット報告フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/cicd-pipeline-specification-03.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

    Playwright HTMLレポート（アーティファクトzip）だけでは、特にスマートフォン版GitHubアプリからのダウンロード・展開が事実上できず閲覧しづらい。この仕組みにより、E2Eテストの視覚的な結果をJob Summary・PRコメント上で画像として直接確認できる。スマートフォンのブラウザ操作だけで完結する（CLAUDE.md「開発環境の制約（スマホオンリー）」参照）。
