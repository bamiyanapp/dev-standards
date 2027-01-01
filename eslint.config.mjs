// dev-standards自身のESLint設定（#2106）。scripts/・textlint-rules/・shared/を、`npm run lint:js`で検査する。
// 基準は、参照側へ配る共有設定（shared/config/eslint.config.shared.js）と同じにする。
// shared/は、参照側のlintの対象になる。ここで緩めたルールは、参照側で初めて違反になるため、shared/の実装では緩めない。
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";
import { createRecommendedConfig } from "./shared/config/eslint.config.shared.js";

const maxLines = (max) => ({ "max-lines": ["error", { max, skipBlankLines: true, skipComments: true }] });

export default [
  createRecommendedConfig({ js, sonarjs }),
  {
    name: "dev-standards/commonjs",
    files: ["**/*.{js,cjs}"],
    languageOptions: { sourceType: "commonjs", globals: globals.node },
  },
  {
    name: "dev-standards/esm",
    files: ["shared/{api,config,e2e,hooks,sensor,ui}/**/*.js", "shared/pwa/updateVersionCheck*.js", "**/*.{jsx,mjs}"],
    languageOptions: { sourceType: "module" },
  },
  {
    name: "dev-standards/browser",
    files: ["shared/{api,e2e,hooks,pwa,ui}/**/*.{js,cjs,jsx}"],
    plugins: { "react-hooks": reactHooks },
    languageOptions: { globals: globals.browser },
    rules: { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "error" },
  },
  {
    name: "dev-standards/service-worker",
    files: ["shared/pwa/sw.js"],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    name: "dev-standards/scripts",
    files: ["scripts/**/*.js"],
    rules: {
      // git・node・npx・unzip等を、PATHから探して実行する。場所は、CIと手元で違うため、絶対パスにできない。
      // 実行する環境（GitHub Actions）のPATHは、第三者が書き換えられない
      "sonarjs/no-os-command-from-path": "off",
    },
  },
  {
    name: "dev-standards/tests",
    files: ["**/*.test.{js,jsx}"],
    rules: {
      // IPアドレスは、レート制限等の判定に渡す、架空の値である
      "sonarjs/no-hardcoded-ip": "off",
      // Service Worker・CloudFront Functions等、importできない自分のソースを、vmで動かして検証する
      "sonarjs/code-eval": "off",
    },
  },
  // 以下は、導入時（#2106）に上限を超えていたもの。現状の値を上限にして、これ以上増えることを防ぐ。
  // 分割したら、上限を下げるか、項目を消す。新しいファイルを、ここへ足さない
  {
    // 自動マージの可否を決める判定。条件の順番に意味があり、理由のコメントも条件ごとに付いている。
    // 挙動を変えずに分けるには、専用の確認が要るため、導入と同時には分けない
    name: "dev-standards/ratchet-risk-classifier",
    files: ["scripts/dependency-risk-classifier.js"],
    rules: { complexity: ["error", 43], "sonarjs/cognitive-complexity": ["error", 30] },
  },
  {
    name: "dev-standards/ratchet-stale-risk-classifier",
    files: ["scripts/dependency-stale-risk-classifier.js"],
    rules: { complexity: ["error", 22], "sonarjs/cognitive-complexity": ["error", 27] },
  },
  {
    // 参照側が、依存を入れずに1ファイルで実行する。別ファイルへの分割は、参照側の動作の確認が要る
    name: "dev-standards/ratchet-bootstrap",
    files: ["scripts/bootstrap.js"],
    rules: maxLines(309),
  },
  {
    // 判定の条件ごとに、入力と結果を並べたテスト。分けると、条件の抜けに気づきにくい
    name: "dev-standards/ratchet-risk-classifier-test",
    files: ["scripts/dependency-risk-classifier.test.js"],
    rules: maxLines(463),
  },
  {
    // Service Workerの実行環境を模した準備を、全てのテストが共有している
    name: "dev-standards/ratchet-sw-test",
    files: ["shared/pwa/sw.test.js"],
    rules: maxLines(358),
  },
];
