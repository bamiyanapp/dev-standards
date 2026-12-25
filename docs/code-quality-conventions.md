# コード品質規約（lint・stylelint・CodeQL・textlint・dependency-cruiser）

`reusable-ci.yml`が提供するテストカバレッジ閾値（`coverage_threshold`・`e2e_coverage_threshold`）には目標値がある。コード重複検知（`duplication_threshold`）にも同様に目標値がある。目標値はテストカバレッジ80%以上・重複率5%以下である。この目標値は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)・[`reusable-workflows-reference.md`](reusable-workflows-reference.md)側の各入力説明に明記されている。

本ドキュメントは、それらとは別に`reusable-ci.yml`の入力としては存在しない**lintルール自体**を扱う。karutaでの実運用を通じて調整済みの構成を、新規プロダクトが「まずはこれに従っておけばよい」基準としてまとめる。

**位置付け**: ここに挙げるルール・しきい値は絶対的な固定値ではなく、実運用で検証済みの参考値。プロダクトの性質（コードベースの規模、既存の技術的負債の量等）に応じて調整してよい。ただし調整する場合は、その理由をプロダクト側の`CLAUDE.md`やissueに残すことを推奨する。

## lint

ESLintを標準とする（新規TypeScriptプロジェクトを含む全プロダクト）。[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)「lint」に設定例がある。

- **循環的複雑度**: ESLint組み込みの`complexity`ルールを`error`重要度、しきい値`15`で有効化する
- **`eslint-plugin-sonarjs`**: `recommended`ルールセットをそのまま適用する。認知的複雑度（cognitive complexity）等、`complexity`ルールでは検知できない観点を補う
- **未使用変数**: `no-unused-vars`（TypeScriptプロジェクトでは`@typescript-eslint/no-unused-vars`）を`error`重要度で有効化する。フロントエンドではReactのコンポーネント名等、大文字始まりの識別子を除外する`varsIgnorePattern: '^[A-Z_]'`の付与を検討する
- **アクセシビリティ**: React（JSX/TSX）を持つパッケージでは、`eslint-plugin-jsx-a11y`の`recommended`を適用する（issue #1416）。静的に検知できるのは一部である。ラベルの無い入力欄や、役割の食い違いは検知できる見込みである。`aria-selected`の付け忘れのような「状態」の不足は、検知できないものがある。実際にどこまで検知できるかは、導入したプロダクトで確認して追記する
- **ファイルサイズ**: ESLint組み込みの`max-lines`ルールを`error`重要度で有効化する（issue #530）。複雑度（`complexity`・cognitive complexity）は1関数の複雑さを検知するルールである。小さな関数・コンポーネントが大量に詰め込まれ肥大化した1ファイル自体は検知できない。そのため、分割を促す別軸の観点として追加する。他プロダクトでの実測値に基づくラチェット値がまだ無い。そのためしきい値はESLint公式の既定値を出発点とする。`{ max: 300, skipBlankLines: true, skipComments: true }`（コメント・空行を除いた実効300行）である
- **lintスクリプト自体は`--max-warnings 0`で実行する**。`warn`重要度のルールを設定しても、この設定がなければ実質的に無視されてしまうため、警告を許容しない運用にはこの指定が必須

上のルールは、共有設定（`shared/config/eslint.config.shared.js`）でまとめて有効にできる（#2106）。読み込む手順は、[`eslint-shared-config.md`](eslint-shared-config.md)を参照する。

### 必須ルールの検知（`enable_eslint_rules_check`）

ESLint設定は、参照側が個別に持つ。規約へルールを足しても、参照側の設定は変わらない。`enable_eslint_rules_check`で、参照側の設定が必須ルールを満たしているかを検知できる（issue #1421）。

- `npx eslint --print-config <代表ファイル>`の出力を見る。設定ファイルの書き方に依存しない
- 必須ルールは、`complexity`・`max-lines`・`no-unused-vars`（TypeScript版でもよい）・`sonarjs/*`である。いずれも、`error`重要度で有効であることを確認する
- 必須ルールの一覧は、`scripts/eslint-required-rules.json`の1か所で管理する。上の規約へルールを足したら、ここへも足す
- 既定は警告のみ（`eslint_rules_check_mode: warn`）である。既に規約値を超えるファイルがある参照側は、有効化した時点でlintが失敗する。現状値を上限にして、段階的に下げてから、`fail`へ切り替える

### a11yルールの段階的な導入

既存のプロダクトでは、導入時に違反が多数出ることがある。次の順で進める。

1. `jsx-a11y`のルールを`warn`で有効にし、件数を把握する
2. `--max-warnings 0`と両立させるため、導入用の一時的な設定として`--max-warnings <現在の件数>`を使う。件数が増えないことを保証できる
3. 件数を減らしながら、ルールを`error`へ上げる。最終的に`--max-warnings 0`へ戻す

`oxlint`を使うプロダクトでは、対応するルールの有無を確認する。共有設定の整備は#1376で扱う。

### 共有ルール（`shared/config/eslint.shared-rules.js`）

alert禁止・fetch直接呼び出し禁止・肥大化検知を、共有ルールとして配布する（[#1537](https://github.com/bamiyanapp/dev-standards/issues/1537)）。
プラグインに依存しない。ESLint本体のルールだけなので、参照側にパッケージの追加は要らない。

```js
import { createSharedRules } from './eslint.shared-rules.js'; // symlink
export default defineConfig([ /* ... */ createSharedRules() ]);
```

- 既定の重要度は`warn`である。違反のある参照側が、段階的に`error`へ上げられる
- `createSharedRules({ level: 'error', maxLines: 300 })`のように、重要度と上限を上書きできる
- 含むルールは5つである。`no-alert`・`no-restricted-globals`（`fetch`）・`max-lines`
- 残りは、`max-lines-per-function`と`complexity`である
- `fetch`を直接呼んでよいファイルは、別の設定オブジェクトで`no-restricted-globals`を`off`にする
- 対象は、api層やdev-standards由来のsymlinkである。`ignores`で絞り、理由をコメントで残す
- 参照側が同じルールを個別に持つ場合は、この共有ルールへ置き換える。後に書いた設定が優先される

### ESLint導入時に遭遇する問題

shock-labのoxlintからの移行（約3,000行、エラー9件）で当たった問題である。他のプロダクトでも同じ問題に当たる。

**TypeScript 7では`typescript-eslint`が起動しない（issue #1464）**

- `typescript`が7系だと、`eslint`の実行が`typescript-eslint does not support TS 7.0.`の例外で止まる。npmのpeer依存の警告とは別の、ライブラリ自身の非対応チェックである。`--legacy-peer-deps`で`npm install`を通しても解決しない
- 2026-11時点で未対応である（[typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940)で追跡）
- `typescript`は7.0.0未満に保留する。共有プリセット（`default.json`、#1832）が`allowedVersions: "<7.0.0"`を持つため、プリセットを継承していれば参照側で書く必要はない
- プリセットを継承していない場合は、参照側の`renovate.json`の`packageRules`へ、次のルールを置く。`major`無効ではなく`allowedVersions`にするのは、5系から6系への更新まで止めないためである
- 固定を解く条件は、typescript-eslintとNext.jsの両方がTS 7に対応することである。プリセット側のルールを外すことで、全参照側へ一斉に反映される

```json
{ "matchPackageNames": ["typescript"], "allowedVersions": "<7.0.0" }
```

**`eslint-plugin-n`は、`engines.node`が無いと誤検知する（kingyo#163）**

- `package.json`に`engines.node`が無いと、Node.js 16以降が既定の対象範囲になる
- すると、実際は使える`fetch`・`crypto.randomUUID`等が、「未サポート」と判定される
- 例: `The 'crypto' is still an experimental feature and is not supported until Node.js 23.0.0`
- `eslint-plugin-n`（または同種の互換性チェック）を入れるときは、実行環境に合わせて`engines.node`を書く
- Lambdaなら、`serverless.yml`の`runtime`と同じ版にする。例: `runtime: nodejs24.x`なら`"node": ">=24"`

**sonarjs `recommended`で既存コードに出やすい指摘**

| 指摘 | 対処 |
|---|---|
| `sonarjs/pseudo-random` | 見た目の演出等、セキュリティと無関係な`Math.random()`は、`// eslint-disable-next-line sonarjs/pseudo-random`と理由コメントで許可する。式が複数行にまたがるときは、`Math.random()`がある行の直前へ置く。行がずれると、元の指摘と「未使用のdisable」警告が両方出る。`--max-warnings 0`では失敗する |
| `sonarjs/no-fixed-wait-in-tests` | Playwrightの`page.waitForTimeout`を使わない。`expect.poll`・`toBeVisible`等の、観測できる条件を待つ。canvasの描画が進んだことは、`canvas.toDataURL()`が初期フレームから変わるまで`expect.poll`で待てる。開閉などの動きの終わりを待つ方法は、[`test-strategy.md`](test-strategy.md)にある |
| `max-lines`（300行） | 500行級のコンポーネントは、純粋な描画関数・スタイル定義・状態判定を別モジュールへ切り出す。同じPRでは挙動を変えない（純粋なコード移動に限る） |

**その他**

- `tsconfig`が`erasableSyntaxOnly: true`のとき、`constructor(private readonly x: T)`はビルドエラー（`TS1294`）になる。フィールドを明示的に宣言し、コンストラクタ本体で代入する
- `react-refresh/only-export-components`は、コンポーネントのファイルからコンポーネントでない関数・定数をexportすると警告になる。`--max-warnings 0`では失敗するため、純粋な関数は別の`.ts`へ移す

**経緯**: 以前は新規TypeScriptフロントエンドプロジェクトに`oxlint`を案内していた。その後、フロントエンドのlintもESLintへ統一する方針に変更した。詳細は[bamiyanapp/dev-standards#483](https://github.com/bamiyanapp/dev-standards/issues/483)を参照。既に`oxlint`を導入済みのプロダクトは、移行の要否・時期をプロダクト側で判断してよい。

## stylelint

CSSを直接記述するプロダクト（Bootstrap採用プロダクト等）では、`stylelint`を導入する。Tailwind CSS/daisyUI構成でユーティリティクラスのみを使い、独自CSSファイルをほぼ持たないプロダクトでは省略してよい。

- **共有設定**: `commitlint.config.cjs`と同様、dev-standardsルートの`stylelint.config.cjs`をsymlinkでそのまま利用する。`sync-manifest.json`にエントリ済みである。プロダクト固有のカスタマイズは想定しない
- **ベース**: `stylelint-config-standard`をそのまま適用する
- **lintスクリプト**: `stylelint --config stylelint.config.cjs "src/**/*.css"`のように、プロダクトのCSSファイルを対象に実行する。ESLintと同様、警告を許容しない運用にする場合は`--max-warnings`相当の対応が必要である。stylelintには専用オプションが無いため、`severity: "error"`で統一しwarnルールを持たない
- **dev-standards由来のsymlink（`bootstrap-theme.css`・`common-theme.css`等）は、参照側リポジトリでのlint対象から除外してよい**。これらはdev-standards側が実体を所有・lintしている（本ドキュメント作成時点で`shared/ui/*.css`に対し`npm test`内で実行）。そのため、参照側で指摘が出てもその場で修正できない（symlink先の実体を書き換えることになり、submodule経由の変更が必要なため）

## CodeQL

ESLint・stylelintが構文・スタイルレベルの静的解析であるのに対し、CodeQLはデータフロー解析により**セキュリティ脆弱性・バグパターンを検知する**、性質の異なる静的解析。全プロダクトで導入を標準とする。

- **導入方法**: `reusable-codeql.yml`を呼び出す。呼び出し方・入力パラメータ`languages`は[`reusable-workflows-reference.md`](reusable-workflows-reference.md)「`reusable-codeql.yml`」を参照
- **トリガー**: 参照側の`.github/workflows/codeql.yml`自体の`on:`に`push`（`base_branch`）・`pull_request`・`schedule`（週次等）を設定する。`schedule`はコード変更が無い期間もCodeQLのクエリセット自体の更新を検知するために推奨する
- **権限**: 呼び出し元ジョブに`permissions: { security-events: write, actions: read, contents: read }`を明示する。省略するとリポジトリ既定の`GITHUB_TOKEN`権限（`security-events: write`を含まない）が上限になり、SARIFのGitHub Securityタブへのアップロードが失敗する
- **マージゲートとの関係**: `reusable-ci.yml`の`merge` jobのゲートには関与しない（[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)参照）。CodeQLを必須チェックにするかどうかは参照側リポジトリのブランチ保護設定（Required status checks）側の責務

## textlint

Markdownドキュメント（`docs/*.md`・`README.md`・`.claude/skills/**/*.md`等）を持つプロダクトでは、`textlint`を導入する。

- **共有設定**: `commitlint.config.cjs`・`stylelint.config.cjs`と同様の扱いである。dev-standardsルートの`textlint.config.cjs`をsymlinkでそのまま利用する（`sync-manifest.json`にエントリ済み）。プロダクト固有のカスタマイズは想定しない
- **ベース**: `textlint-rule-preset-ja-technical-writing`をベースとし、以下のとおり調整する
  - `sentence-length`: **preset既定値の100文字**。既存ドキュメントには、issue/PR番号や過去の経緯を伴う因果関係の説明を1文に埋め込む冗長な文体が残っていた。issue #455で300→200→150→100の順に段階的に閾値を引き下げるラチェット方式で解消した。対応Phaseは1（issue #509〜514）・2・3（issue #1127〜1129）であり、いずれも対象ファイルの長文を意味を変えず分割した
  - `no-doubled-joshi`・`max-ten`・`max-comma`: 100文字到達時点で有効化の要否を再確認した。有効化すると実測106件の違反（1文中に同じ助詞が複数回登場するケース等）が新たに発生することを確認した。いずれも文分割を前提とするルールのため、`sentence-length`の分割だけでは解消できない。大規模な追加書き直しが必要になるため、現時点では無効化を維持する（再度有効化を検討する場合は、改めてサブIssueとして分解すること）
  - `no-mix-dearu-desumasu`: 本ルールは「です」「ます」で終わる文を実装上の判定根拠にしている。常体（「〜する。」等の辞書形終止）のみで書かれた文書では判定材料が無く、明示的な「である。」文をむしろ誤検知する。dev-standardsの各ドキュメントは全体を通じて常体で統一されているため無効化する
- **ファイルサイズ**: 独自ルール`textlint-rules/max-lines.js`（issue #537）を`--rulesdir textlint-rules`経由で読み込む。`error`重要度で有効化する。ESLintの`max-lines`（コード側、上記「lint」参照）と同じ狙いだが、textlint本体・presetにはファイル全体の行数を検知するルールが無いため独自に実装した。コードフェンス（` ```mermaid `等の図・コードブロック）・テーブル行は、性質上まとまった行数を要する一方、分割によって可読性が上がるものではないため、行数カウントから除外する。しきい値は200行（コードフェンス・テーブル・空行を除いた実効行数）である。dev-standards自身の現状最大ファイル（[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)、実効178行）に対しわずかな余裕を持たせたラチェット値
  - **【重要】`max-lines`を`textlint.config.cjs`の`rules`オブジェクトへ書いてはならない**（issue #595）。`--rulesdir`経由でのみ解決できる独自ルールを設定ファイルの`rules`へ併記すると問題が起きる。textlintの設定ファイル読み込み処理は「宣言された全ルールを通常のnpmパッケージとして解決しようとし、1つでも失敗すると設定ファイル全体のルールを無言で0件にする」という挙動をとる。この結果、`preset-ja-technical-writing`側が丸ごと機能しなくなる（CIは常に成功を返すため気付きにくい）。`max-lines`自体は`options.max || 200`で既定値を自前で持っているため、`--rulesdir textlint-rules`を渡すだけで（設定ファイルへの追記無しに）有効化される
- **CIへの組み込み**: stylelintのように参照側リポジトリのpackage.jsonへtextlint本体を追加する必要はない。`reusable-ci.yml`の`enable_text_lint: true`を指定するだけでよい。`text_lint_paths`（`mermaid_doc_paths`と同形式のカンマ/改行区切りglob）も指定する。`text-lint` jobがnpx経由でtextlint本体・presetを取得し、`--rulesdir textlint-rules`で独自ルールも合わせて実行する。詳細は[`reusable-workflows-reference.md`](reusable-workflows-reference.md)「`reusable-ci.yml`」を参照。[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)「1. CIワークフロー」も参照
  - **textlintの版は、`package-lock.json`と同じにそろえる**（[#2254](https://github.com/bamiyanapp/dev-standards/issues/2254)）。CIの固定の版は、`reusable-ci.yml`の`textlint`工程にある。ローカルの版と食い違うと、ローカルで通った文章が、CIの旧版のルールで落ちる。食い違いは、`scripts/check-tool-versions.js`が、テストと`preflight.js`で検出する。版を上げるときは、lockfileと`reusable-ci.yml`を一緒に直す
- **導入前の確認**: 上記の調整・無効化理由は、いずれも「長い複文・常体で統一する」というdev-standardsの文体を前提にしている。プロダクト側のドキュメントがですます調中心、または短文中心の文体を採用している場合は、この共有設定をそのまま使わず、プロダクト側で個別に調整することを検討する
- **プロダクト固有の例外**（issue #1295）: プロダクト名等の固有名詞が`max-kanji-continuous-len`（漢字連続長）へ誤検知される場合を考える。共有設定へ小さな例外のみ加えたい場合である。`textlint.config.cjs`を`sync-manifest.local.json`へ`overrides: ["textlint.config.cjs"]`で登録する。これによりsymlink管理の対象から外れる。参照側リポジトリ自身の`textlint.config.cjs`を実ファイルとして用意する。`require("./dev-standards/textlint.config.cjs")`で共有設定を取り込んだ上で`rules`を上書きする（examination#615が実例）。`overrides`に登録しないままsymlinkを実ファイルへ置き換えると、`bootstrap.js`が`blocked`状態を検知しCIが失敗する

## アーキテクチャ違反検知（dependency-cruiser）

npm workspacesモノレポ（`frontend/`・`backend/`が同一リポジトリ）を採用するプロダクトでは、`dependency-cruiser`を導入する（issue #523）。

- **共有設定**: `commitlint.config.cjs`・`stylelint.config.cjs`・`textlint.config.cjs`と同様の方式である。dev-standardsルートの`dependency-cruiser.config.cjs`をsymlinkでそのまま利用する（`sync-manifest.json`にエントリ済み）。プロダクト固有のカスタマイズは想定しない
- **検知対象**: 循環依存と、`frontend/`↔`backend/`間の越境import（frontend側からbackend内部モジュールへの直接import等）の2種類
- **単一パッケージ構成では該当しない**: frontend/backendの単一パッケージ構成（[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)）を考える。この構成では越境importルールの対象パスが存在しない。循環依存の検知のみが有効に働く
- **CIへの組み込み**: `reusable-ci.yml`の`enable_architecture_check: true`を指定するだけでよい。`architecture-check` jobがnpx経由でdependency-cruiser本体・typescriptを取得し実行するため、devDependenciesへの追加は不要。詳細は[`reusable-workflows-reference.md`](reusable-workflows-reference.md)「`reusable-ci.yml`」を参照。[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)「1. CIワークフロー」も参照
- **TypeScriptプロジェクトでの解析漏れ対策**（issue #1269）: dependency-cruiserは、実行環境にtypescriptが無い場合を考える。この場合`.ts`/`.tsx`を解析せず、JS系ファイルのみを読む。検知漏れのまま「有効化しただけで安心する」事故を防ぐため、`architecture-check` jobはtypescriptを明示的に取得して実行する。加えて、対象ディレクトリに`.ts`/`.tsx`が存在する場合を考える。解析結果に1件も含まれないときは`::warning::`を出す

## 参考実装

上記の値は、karutaの以下のファイルで実運用中（本ドキュメント作成時点）。

- `frontend/eslint.config.js`・`backend/eslint.config.js`（複雑度・sonarjs・no-unused-vars）
- `stylelint.config.cjs`（dev-standardsルート）はsymlink経由でkarutaへ導入する。`shared/ui/*.css`はdev-standards自身の`npm test`で検証する
- `.github/workflows/codeql.yml`（`reusable-codeql.yml`呼び出し、`push`/`pull_request`/週次`schedule`トリガー）
- `textlint.config.cjs`（dev-standardsルート）。dev-standards自身も参照側リポジトリと同じ`reusable-ci.yml`の`enable_text_lint`・`text_lint_paths`（`text-lint` job）経由で検証する。対象は`docs/*.md`・`README.md`・`CLAUDE.md`・`.claude/skills/**/*.md`。CIの実行経路を一本化するため、`npm test`側の重複実行は行わない（`npm run lint:text`はローカルでの手動実行用に残す）。参照側リポジトリでの実際の有効化例: karuta issue #1179・[PR #1180](https://github.com/bamiyanapp/karuta/pull/1180)で同じ`enable_text_lint`・`text_lint_paths`を導入済み）
