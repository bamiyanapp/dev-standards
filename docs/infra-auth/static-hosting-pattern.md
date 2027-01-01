# S3 + CloudFrontによる静的サイト配信パターン

全プロダクト共通の静的サイトホスティング構成。OSLS（`osls`パッケージ）でS3バケット・CloudFrontディストリビューションをコードとして定義する。パッケージ本体は[oss-serverless/osls](https://github.com/oss-serverless/osls)である。詳細は[`nextjs-static-lambda-pattern.md`](nextjs-static-lambda-pattern/README.md)「OSLS vs Serverless Framework本家」を参照。

[`serverless-static-site-pattern.md`](serverless-static-site-pattern/README.md)（examination由来、Lambda@Edgeによるサイト全体ログイン保護込みの構成）がベースである。そこから認証ゲート部分を除いた、純粋なホスティング部分を切り出したものである。サイト全体をログイン必須にしたい場合（閲覧自体を保護したい場合）は、そちらのCognito + Lambda@Edge構成を検討すること。ログインが必要な場合の標準はAPI呼び出し単位の認証（[`standard-tech-stack.md`](../intro/standard-tech-stack/README.md)「2. ログイン」参照）であり、フロントエンド自体は誰でも閲覧できる前提とする。

## 全体構成

- S3バケット（静的サイトの格納先）。`PublicAccessBlockConfiguration`で完全非公開にする
- CloudFrontディストリビューション。**Origin Access Control**（OAC）経由でのみS3への読み取りを許可する
- SPAのクライアントサイドルーティングを使う場合、CloudFrontの`CustomErrorResponses`でS3の403/404を200の`index.html`へフォールバックさせる
- 配信自体はアクセスが無い間の実行コストがゼロに近い（S3・CloudFrontは従量課金）

## キャッシュヘッダー戦略

静的サイト配信の標準的な戦略として、ファイル種別ごとに異なる`Cache-Control`を明示的に付与する。S3はデフォルトでCache-Controlを付与しないため、明示しないとCloudFrontのDefaultTTLに委ねられる。その結果、更新後も古い内容が配信され続ける不具合の原因になる。

- ハッシュ付きJS/CSS等のビルド成果物: `public, max-age=31536000, immutable`（内容が変われば名前自体が変わるため長期不変キャッシュにしてよい）
- それ以外（`index.html`・`favicon`等、内容が変わってもファイル名が変わらないもの）: `no-cache`（使用前に必ずオリジンへ再検証させる）

デプロイのたびに`aws cloudfront create-invalidation --paths "/*"`でCloudFrontのエッジキャッシュを無効化する。ただしこれはユーザーのブラウザ本体のキャッシュまでは無効化しない。そのためPWA化する場合はService Workerの更新パターン（[`service-worker-update-pattern.md`](../frontend/service-worker-update-pattern.md)）と合わせて設計する。

## デプロイ

OSLSの`serverless.yml`でS3バケット・CloudFrontディストリビューションをCloudFormationリソースとして定義する。`osls deploy`でインフラを構築した上で、ビルド成果物をS3へ同期しCloudFrontのキャッシュを無効化する。

```sh
osls deploy
aws s3 sync dist/ s3://<bucket-name>/ --delete --cache-control "no-cache" --exclude "assets/*"
aws s3 sync dist/assets/ s3://<bucket-name>/assets/ --cache-control "public, max-age=31536000, immutable"
aws cloudfront create-invalidation --distribution-id <distribution-id> --paths "/*"
```

`cd.yml`側の`deploy` jobとして、これらのステップを順に実行する。バックエンドAPIを別途構築する場合（[`standard-tech-stack.md`](../intro/standard-tech-stack/README.md)「3. バックエンドAPI」参照）も同じOSLSベースの構成を流用できる。ただし、ホスティング用スタックとバックエンドAPI用スタックは独立したServerless serviceとして分離する。`workspaces`構成のCI/CD入力（[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)参照）でそれぞれデプロイする。

### semantic-release後のcheckoutタイミングに関する注意

`deploy` jobは通常、semantic-releaseを実行する`cd` jobの完了を`needs`で待つ。この`deploy` job自身の`actions/checkout`ステップで`ref`を明示しない場合を考える。デフォルトではワークフローをトリガーしたpush時点のコミット（`github.sha`）がチェックアウトされる。一方、semantic-releaseはそのpushの**後**に「chore(release): X.Y.Z」というバージョン更新コミットを作成・pushする。そのため、`deploy` jobの`needs`はジョブの完了順序を保証するだけである。`Checkout`ステップが取得する内容までは新しくしない。

`package.json`のversionをビルド時に埋め込んで画面表示するなど、リリース後の状態に依存するビルドを行う場合を考える。この差分により表示バージョンが実際のリリースより常に1つ古くなる不具合が起こりうる（`uchi-stock/kingyo` issue #127で発生）。該当する場合は`deploy` jobの`Checkout`ステップに`ref: main`（デフォルトブランチ名）を明示し、semantic-releaseのバージョン更新コミット後の最新状態を取得し直すこと。

```yaml
- name: Checkout
  uses: actions/checkout@v7
  with:
    ref: main
```

## 必要なGitHub Secrets / Variablesの例

| 名前 | 用途 |
|---|---|
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | GitHub ActionsからAWSリソースを操作するIAMユーザーの認証情報（Organizationで設定済み。参照側での個別登録は不要。[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」参照） |

S3バケット名は全AWSアカウント間・リージョン内でグローバルに一意である必要があるため、既定値の重複時に上書きできるVariableとして用意しておく。

## ディストリビューションを、削除・置き換えから守る

ディストリビューションが消えると、`*.cloudfront.net`のURLは、取り直せない。
ディストリビューションにも、`DeletionPolicy: Retain`と`UpdateReplacePolicy: Retain`を付ける。
書き方・守れないもの・テストの例・取り込み手順は、[ディストリビューションの保護](cloudfront-distribution-protection-pattern.md)にある。

## 初回デプロイ時によくある失敗

- **S3バケット名の重複**: `already exists`エラーが出た場合、別名を指定して再実行する
- **IAMユーザーの権限不足**: デプロイ用IAMユーザーにはS3・CloudFront・CloudFormationへの十分な権限が必要である。バックエンドAPIも同じIAMユーザーでデプロイする場合は、Lambda・DynamoDB・IAM関連の権限も追加で必要

## この構成に無いもの

- **サイト全体のログイン保護**（Lambda@Edgeによる全リクエスト認証ゲート）は対象外。[`serverless-static-site-pattern.md`](serverless-static-site-pattern/README.md)を参照
- ログイン・バックエンドAPIが必要な場合の構成自体は[`standard-tech-stack.md`](../intro/standard-tech-stack/README.md)「2. ログイン」「3. バックエンドAPI」を参照（本ドキュメントはホスティングのみを扱う）
