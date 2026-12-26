# 単一パッケージReactアプリ構成（Vite + TypeScript + Bootstrap、client-only-vite-spa-pattern）（4 / 5）

## lint

ESLintを標準とする（[`code-quality-conventions.md`](../../ci-cd/test-quality/code-quality-conventions/README.md)「lint」参照）。`typescript-eslint`の推奨設定に複数のルールを組み合わせる。React Hooksのルール違反検知（`eslint-plugin-react-hooks`）・循環的複雑度（`complexity`ルール）である。加えて`eslint-plugin-sonarjs`・未使用変数の検知（`no-unused-vars`）も組み合わせる。ファイルサイズの検知（`max-lines`ルール）もあわせて組み合わせる。

```js
// eslint.config.js
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import sonarjs from "eslint-plugin-sonarjs";

export default tseslint.config(
  { ignores: ["dist"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended, sonarjs.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      complexity: ["error", 15],
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]" }],
    },
  },
);
```

`lint`スクリプトは`eslint . --max-warnings 0`のように、警告を許容しない運用にする。


## CI/CDの構成例

```yaml
# .github/workflows/ci.yml
jobs:
  ci:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@vX.Y.Z
    with:
      self_ref: vX.Y.Z # 任意入力だが推奨。uses:のrefと同じ値にする（issue #1261で必須から任意へ変更）
      packages: '[{"dir":"frontend","build":true,"coverage_threshold":70,"node_version":22}]'
      enable_standards_check: true
      enable_duplication_check: true
      skip_verification_on_push: true # squash merge運用＋up-to-date required設定が前提（docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md参照）
    secrets:
      BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
```

`node_version`の既定値は24である（#1621。以前は、サポートが終わった20だった）。依存パッケージ（jsdom v30等）がNode.js組み込みの新しいAPIを要求する場合は、古い版を明示すると、エラーになる。例えばjsdom v30は`webidl.util.markAsUncloneable`というNode.js 22以降のundiciで提供されるAPIに依存している。Node.js 20では`TypeError: webidl.util.markAsUncloneable is not a function`でテストがクラッシュする。依存パッケージの更新でCIが原因不明にcrashした場合、まずNode.jsバージョンとの相性を疑うこと。


## PWA・共有UIコンポーネント導入時の注意点

`shared/pwa/`（[`service-worker-update-pattern.md`](../service-worker-update-pattern.md)）をTypeScriptプロジェクトへsymlink共有する場合を考える。`shared/ui/`（[`shared-ui-components.md`](../shared-ui-components/README.md)）も同様である。いずれもプレーンなJSXのため以下の対応が必要になる。

1. **`tsconfig.app.json`に`allowJs: true`を追加する**（共有プリセットのベースに含まれる）。symlinkされた`.jsx`ファイルをTypeScript側の型検査対象に含めなくても（`checkJs`は既定false）import解決自体はできるようにする必要がある
2. **`vite.config.ts`に`resolve.preserveSymlinks: true`を追加する**（`createViteConfig`が設定する）。symlink共有されたコンポーネントが`react`等のnpmパッケージをimportする場合を考える。Viteは既定でsymlinkの実体パス（`dev-standards/`配下）を起点に`node_modules`を探索してしまう。そのため、利用側にインストール済みのパッケージを解決できずビルドエラーになる
3. **`ServiceWorkerRegistration.jsx`はサブパス配信では`symlink`のまま使えない**。`register("/sw.js")`が絶対パス固定のため、サイトルート以外のサブパス配下に配信している場合は実際に配信されるURLと一致しない。`import.meta.env.BASE_URL`を使うよう修正したコピー（`.tsx`化し、専用テストを付けると良い）を個別管理すること（サイトルート配信の場合は対応不要）
4. **daisyUI固有のクラス名（`toast`/`modal`等）を使う共有コンポーネントを流用する場合、Bootstrap環境ではそのままでは無スタイルになりうる**。Bootstrap前提の場合は`shared/ui/bootstrap-theme.css`（[`shared-ui-components.md`](../shared-ui-components/README.md)）を導入する。それでも足りない配色は`App.css`等へ対象クラス名のみを狭くスコープして追加で補う
