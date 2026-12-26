# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）（5 / 6）

## CI/CDのデプロイ固有事項

[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)の`reusable-cd.yml`（semantic-releaseによるバージョニング）に続ける。参照側リポジトリ自身の`cd.yml`でプロダクト固有のデプロイジョブを実行する。

- `sam build` → `sam deploy` → スタック出力（API・S3バケット名・CloudFront distribution ID等）取得、という順序で進める
- 続けてフロントエンドビルド（`VITE_API_BASE_URL`にAPI出力を注入） → S3同期 → CloudFront invalidation、という順序で行う
- **キャッシュ制御の分離が必須**: `index.html`・Service Worker関連ファイル（`sw.js`等）は`--cache-control "no-cache"`にする。コンテンツハッシュ付きの`assets/*`は`--cache-control "public, max-age=31536000, immutable"`にする。分けないと、ブラウザにキャッシュされた古い`index.html`が削除済みの古いハッシュ付きアセットを参照し続ける
- **submodule取得の見落としに注意**: `dev-standards/shared/`配下の実体へsymlinkしているコンポーネントを使っている場合に注意する。`ci.yml`側だけでなく、参照側リポジトリ自身の`cd.yml`の`Checkout`ステップにも個別に`submodules: true`が必要である。`reusable-ci.yml`内のjobとは独立したチェックアウトのため、片方を直しても他方には及ばない。実際にこの見落としで`npm run build`が失敗する障害が発生した
- **Secretsの値をAIが直接確認できない運用への対応**: `GOOGLE_OAUTH_CLIENT_ID`・`SESSION_SECRET`のようなSecretがある。これらはClaude Codeからは書き込み専用で値を読めない。デプロイジョブ内で形式チェック（`GOOGLE_OAUTH_CLIENT_ID`は正規表現、`SESSION_SECRET`は最小文字数）＋値のハッシュ（先頭数文字のみ）をJob Summaryへ出力する。「意図した値に更新されているか」をハッシュの一致・不一致で人間がスマートフォンから確認できるようにする（値そのものは露出させない）
- **`SESSION_SECRET`の用意はAWS側の自動生成に頼らない**: セッショントークンの署名鍵は、AWSコンソールでのIAMポリシー変更を必要としない運用にする。`GOOGLE_OAUTH_CLIENT_ID`と同じ運用（人間が一度だけGitHub Actions Secretsへ登録し、CIが`--parameter-overrides`で注入）にする。ランダムな値の生成自体はClaude Codeがサンドボックス内で行う（例: `openssl rand -hex 32`）。生成した値をチャットで人間へ渡して登録してもらう（値自体はGitHub Secretsにのみ保存され、リポジトリのコードやコミット履歴には残さない）
