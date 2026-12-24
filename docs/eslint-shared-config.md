# ESLintの共有設定（sonarjs・必須ルール）

dev-standardsと参照側が、同じ基準でJSを検査するための共有設定である（[#2106](https://github.com/bamiyanapp/dev-standards/issues/2106)）。
ルールの考え方は、[`code-quality-conventions.md`](code-quality-conventions.md)「lint」を参照する。

## 背景

共有ファイル（`shared/`・`textlint-rules/`）は、参照側のツリーへsymlinkされ、参照側のlintの対象になる。
以前は、dev-standards自身がJSをESLintで検査していなかった。
このため、共有ファイルの違反が、参照側の更新PRで初めて見つかった（#2105）。

## 共有設定の内容

実体は`shared/config/eslint.config.shared.js`の`createRecommendedConfig()`である。次をまとめて返す。

| 内容 | 値 |
|---|---|
| `@eslint/js` | `recommended` |
| `eslint-plugin-sonarjs` | `recommended` |
| `no-unused-vars` | `error`（大文字か`_`で始まる変数は除く） |
| `complexity` | `error`、上限15 |
| `max-lines` | `error`、上限300（空行・コメントを除く） |

規約の必須ルール（`enable_eslint_rules_check`が見るもの）は、これだけで満たせる。

`eslint.shared-rules.js`（`no-alert`・`fetch`の直接呼び出し禁止等）とは、役割が違う。両方を使うときは、後に書いた設定が優先される。

## 参照側で読み込む手順

### 1. パッケージを追加する

ESLintを動かすパッケージ（例: `frontend/`）で、次を実行する。

```sh
npm install --save-dev eslint @eslint/js eslint-plugin-sonarjs globals
```

### 2. symlinkを登録する

ルートの`sync-manifest.local.json`へ、`target`を自分の構成に合わせて足す。

```json
{
  "symlinks": [
    { "source": "shared/config/eslint.config.shared.js", "target": "frontend/eslint.config.shared.js" }
  ]
}
```

足したら、`node dev-standards/scripts/bootstrap.js`を実行する。

### 3. `eslint.config.js`から呼ぶ

```js
import js from '@eslint/js';
import globals from 'globals';
import sonarjs from 'eslint-plugin-sonarjs';
import { defineConfig, globalIgnores } from 'eslint/config';
import { createRecommendedConfig } from './eslint.config.shared.js'; // symlink

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  createRecommendedConfig({ js, sonarjs }),
  { files: ['**/*.{js,jsx}'], languageOptions: { globals: globals.browser } },
  // React・a11y等、プロダクト固有の設定は、この後に足す
]);
```

- プラグインは、引数で渡す。symlinkの実体はsubmoduleの中にあり、そこからは参照側の`node_modules`が見えないためである
- `globals`（ブラウザ・Node.js等）は、共有設定に含めない。パッケージごとに違うためである
- TypeScriptのファイルは、対象に含めない。`typescript-eslint`の設定を、別に足す
- CommonJSの設定ファイルでは、`require('./eslint.config.shared.js')`で読める（Node.js 22.12以降）

### 4. 既存の違反が多いとき

現状の値を上限にして始め、分割に合わせて下げる。

```js
createRecommendedConfig({ js, sonarjs, complexity: 20, maxLines: 500 })
```

`lint`スクリプトは、`eslint . --max-warnings 0`にする。

### 共有ファイルをlintから外さなくてよい

参照側が使う共有ファイルは、dev-standardsの側で、同じ設定で検査済みである。
過去の違反を理由に`ignores`へ入れたものは、修正を含む版へ上げたあとで外せる。

ただし、参照側だけが使うプラグイン（`jsx-a11y`・`react-refresh`等）の違反は、dev-standardsでは見つからない。

## dev-standards自身の検査

| 項目 | 内容 |
|---|---|
| 設定 | ルートの`eslint.config.mjs`。上の共有設定を使う |
| コマンド | `npm run lint:js`（`npm run lint`からも動く） |
| 対象 | `scripts/`・`textlint-rules/`・`shared/`の、`.js`・`.cjs`・`.mjs`・`.jsx` |
| CI | 「単体 (ルート)」ジョブの「Lintを実行する」ステップ。違反があると失敗し、マージが止まる |

実行ログの最後に、検査したファイルの数と、検査の漏れの数が出る。
gitで管理しているのに検査されなかったファイルがあると、失敗する。

無効化は、理由のコメントを付けて、範囲を最小にする。`shared/`の実装では、無効化しない。
参照側に同じプラグインが無いと、無効化のコメント自体が、エラーになるためである。

## 適用状況

2026-12時点である。共有設定への置き換えは任意で、各プロダクトが判断する。

| リポジトリ | 状況 |
|---|---|
| dev-standards | 適用済み（#2106） |
| karuta・machiasobi | 未適用。同等の設定（sonarjs `recommended`・`complexity` 15）を、個別に持つ |
| 上記以外（[`consumer-repositories.md`](consumer-repositories.md)の一覧） | 未確認 |
