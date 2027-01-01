# フロントエンド共通UI規約

複数プロダクトのフロントエンドで統一しておきたいUI規約をここにまとめる。[`shared-ui-components.md`](../shared-ui-components/README.md)（共有UIコンポーネント）とは異なる。[`client-only-vite-spa-pattern.md`](../client-only-vite-spa-pattern/README.md)（スキャフォールド構成）とも異なる。コンポーネントや雛形そのものではなく、各プロダクトが独自に実装する際に従うべき仕様を定義する。


## 共通フォント

全プロダクトのフロントエンドで、本文・見出し等の共通フォントとして **M PLUS Rounded 1c** を使用する。

標準は、npmの`@fontsource`での同梱（セルフホスト）である。Google FontsのCDNからは読み込まない。
組み込み方と、CDN読み込みの検査の有効化は、[共通フォントのセルフホスト](../self-hosted-font-pattern.md)に書く。


## トップページの必須構成

各プロダクトのトップページ（ランディングページ）には、以下を必須で表示する。

- **バージョン**: `package.json`の`version`フィールドの値
- **更新日時**: 現在デプロイされているバージョンの最終更新日時

`version`はビルド時に埋め込む。Viteを使うプロダクトは`shared/ui/getAppVersionDefine.js`・`shared/ui/formatBuildTime.js`を利用する。詳細は[`shared-ui-components.md`](../shared-ui-components/README.md)を参照。`package.json`の読み込み・`define`埋め込み・表示用の日時整形を個別実装せず共有する。更新日時の具体的な取得元（デプロイ日時・最終リリース日時・最終コミット日時等）は各プロダクトの実装に委ねる。実際にデプロイされているバージョンの更新時点を正しく表すものとする（上記共有ヘルパーはビルド時刻を使う）。


## バージョン情報の外部公開（任意、ブルーグリーン運用等向け）

`getAppVersionDefine.js`が埋め込む`__APP_VERSION__`はViteの`define`でJSバンドルへ直接埋め込まれる値であり、`index.html`自体には一切現れない。そのため`curl`等JSを実行しない方法では外部から取得できない。

[`blue-green-stage-pattern.md`](../../ci-cd/cicd-security/blue-green-stage-pattern/README.md)のようにstable/canary等、複数stageを並行デプロイする構成を考える。各stageで実際にデプロイされているフロントエンドのバージョンを外部から検証したい場合がある（運用状態の可視化ワークフロー等）。この場合、`shared/ui/createVersionJsonPlugin.js`を利用し、ビルド時に`dist`直下へ`version.json`（`{version, buildTime}`）を書き出す。

```js
// vite.config.js
import createVersionJsonPlugin from "./createVersionJsonPlugin.js"; // symlink
export default defineConfig({
  plugins: [
    createVersionJsonPlugin(new URL("../package.json", import.meta.url)),
  ],
});
```

デプロイ後、`https://<フロントエンド配信URL>/version.json`として`curl`のみで取得できる。これは必須構成ではなく、複数stage並行デプロイ構成を採るプロダクトのみが対象の任意機能である。


## API失敗時の表示

- API失敗時に、固定値・モックデータを実データのように表示しない。フォールバック表示をする場合は、未接続であることを画面に必ず示す。架空のデータを`localStorage`等へ書き込まない（モックが残り、本番API停止に約11日間気づけなかった事例がある）
- `fetch`には中断（タイムアウト）の指定を付ける。無いと、応答が返らないときに画面が固まる。共通APIクライアント（#1408）で扱う
