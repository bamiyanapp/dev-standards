# インフラ・認証

インフラ・認証のドキュメントを置く。

## 配信とAPIの構成

- [`static-hosting-pattern.md`](static-hosting-pattern.md): S3 + CloudFrontによる静的サイト配信構成（標準ホスティング）
- [`cloudfront-distribution-protection-pattern.md`](cloudfront-distribution-protection-pattern.md): ディストリビューションを、スタックの削除・置き換えから守る（`Retain`・テストの例・取り込み手順）
- [`serverless-api-dynamodb-pattern/`](serverless-api-dynamodb-pattern/README.md): Google IDトークン直接検証の認証ロジック（デプロイツール自体はAWS SAMの実装例、標準はOSLS）
- [`nextjs-static-lambda-pattern/`](nextjs-static-lambda-pattern/README.md): ログイン不要のバックエンドAPI（Lambda + API Gateway + DynamoDB、OSLS）構成
- [`serverless-spa-pattern/`](serverless-spa-pattern/README.md): 独自バックエンドAPI（WebSocketによるリアルタイム双方向通信を含む）構成
- [`async-job-polling-pattern.md`](async-job-polling-pattern.md): API Gatewayタイムアウトを超える重い処理を扱う「開始→ポーリング」パターンである。Lambda非同期Invoke＋S3ステートレス状態管理で実現する
- [`websocket-client-reconnect-pattern.md`](websocket-client-reconnect-pattern.md): WebSocketクライアントの再接続エンジン設計パターン

## 独自ドメイン

- [独自ドメインとDNSの方針](custom-domain-dns-design.md): サブドメインとパスベースの比較、推奨、判断が要る点
- [取得先と総額の比較](custom-domain-pricing.md): `.com`の料金表と、3年・5年の総額
- [Cloudflare DNSとDNSSECの設定手順](custom-domain-dns-setup.md): CloudFront・GitHub Pages・Cloudflare Pagesへの向け方
- [アプリの公開方法](custom-domain-publishing.md): 同じドメインの下への公開、CORS、1件足すときの作業

## Googleログインの共通化

- [Googleログインの共通化の方針](google-auth-sharing-design.md): 直接認証・共通認証サーバー・パスベースの比較、推奨、現状の方式
- [Client IDの共通化と現状の方式](google-auth-sharing-current.md): 方式ごとの共通化の条件、アプリごとの方式の表
- [Googleログインの構成の詳細](google-auth-sharing-structures.md): オリジンを1つにする条件、共通認証サーバーの安全の要件

## 認証と共通化

- [`oauth-csrf-nonce-pattern.md`](oauth-csrf-nonce-pattern.md): OAuthログインのCSRF対策（サーバー側nonce管理。serverless-static-site-pattern向け）
- [`lambda-api-firebase-auth-pattern/`](lambda-api-firebase-auth-pattern/README.md): GitHub Pages等の静的ホスティングで配信するSPAを対象とする。専用の認証プロキシ層（serverless-static-site-pattern.mdのLambda@Edge構成）を持たない構成である。フロントエンドが直接IdP（Firebase Authentication）のID Tokenを取得し、バックエンドAPI側でその都度検証する。uchi-stock（bamiyanapp/uchi-stock）がベースである。そこからプロダクト固有の業務ロジック（在庫管理等）を除いた。他プロダクトでも再利用できるバックエンドAPI・認証・CI/CDの構成部分を切り出したものである。
- [`serverless-static-site-pattern/`](serverless-static-site-pattern/README.md): 標準索引（standard-tech-stack.md）からは外れた構成。dev-standardsの標準では、ログインが必要な場合もフロントエンド自体は誰でも閲覧できるAPI単位認証（「2. ログイン」参照）とする。ホスティングはログイン要否によらずS3 + CloudFront（static-hosting-pattern.md）に統一している。本ドキュメントは、サイトの閲覧自体をログイン必須にしたい（トップページ等を含め非公開にしたい）場合の構成として残す。
- [`short-lived-bearer-token-pattern.md`](short-lived-bearer-token-pattern.md): CloudFront + Lambda@Edge + Cognitoでログイン管理する静的サイトを対象とする。そこから別オリジンで動くバックエンドAPI（API Gateway + Lambda等）をブラウザから直接呼びたい場合の認証パターンである。examinationの/_voice-token（examination#62）で採用している設計を、他プロダクトでも参考にできるようレシピ化する。コードの共有ではなく、Cognito/CloudFront/Lambda@Edgeという特定インフラに強く結合した設計判断の共有が目的。
- [`invitation-accept-confirm-pattern.md`](invitation-accept-confirm-pattern.md): 招待・共有リンクを、開いただけで成立させない（受諾前の確認・承認の操作・テストの観点）
- [`unshare-relationship-pattern.md`](unshare-relationship-pattern.md): 双方向の共有関係を解除する（冪等な削除・2段階の確認・テストの観点）
- [`demo-guest-readonly-pattern.md`](demo-guest-readonly-pattern.md): デモ・ゲスト利用を読み取り専用にするパターン（サーバー側の403ガード・画面の案内・サンプルデータ・認可テスト）
- [`shared-resource-permission-pattern.md`](shared-resource-permission-pattern.md): 共有リソースの操作ごとの権限表と、子レコードの連動削除（画面とAPIの一致・404・25件ずつの削除）
- [`aws-oidc-deploy-pattern.md`](aws-oidc-deploy-pattern.md): AWSデプロイのOIDC化（長期キーをなくす。`role-to-assume`・IAM定義例・移行手順）
- [認証の共通設計](auth-common-design.md)
- [インフラ雛形の共通化](infra-template-commonization.md)
