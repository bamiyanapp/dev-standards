// ESLintの共有設定（flat config用、dev-standards#2106）。
// @eslint/js・eslint-plugin-sonarjsの推奨設定に、必須ルール（docs/ci-cd/test-quality/code-quality-conventions/README.md）を足したもの。
// dev-standards自身のlint（eslint.config.mjs）も、この設定を使う。参照側と同じ基準で、共有コードを検査するためである。
//
// プラグインは、importせずに引数で受け取る。symlinkで読み込むと、importは実体の場所（submoduleの中）から
// 解決されるため、参照側のパッケージのnode_modulesにあるプラグインが、見つからないからである。
//
// 使い方（参照側のeslint.config.js）は、docs/ci-cd/test-quality/eslint-shared-config/README.mdを参照する。
export function createRecommendedConfig({
  js,
  sonarjs,
  files = ['**/*.{js,cjs,mjs,jsx}'],
  complexity = 15,
  maxLines = 300,
} = {}) {
  if (!js?.configs?.recommended || !sonarjs?.configs?.recommended) {
    throw new TypeError('createRecommendedConfigには、js（@eslint/js）とsonarjs（eslint-plugin-sonarjs）を渡してください');
  }
  return {
    name: 'dev-standards/recommended',
    files,
    plugins: { sonarjs },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      ...js.configs.recommended.rules,
      ...sonarjs.configs.recommended.rules,
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
      complexity: ['error', complexity],
      'max-lines': ['error', { max: maxLines, skipBlankLines: true, skipComments: true }],
    },
  };
}
