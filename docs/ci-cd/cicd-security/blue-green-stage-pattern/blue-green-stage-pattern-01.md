# ブルーグリーン（stable/canary）デプロイパターン

独自ドメインを持たないサーバーレスプロダクト（S3+CloudFront静的配信＋API Gateway/Lambda＋DynamoDB）向けのブルーグリーンデプロイパターンをまとめる。一定割合のトラフィックをcanaryへ流しつつ段階的に昇格させる方式である。karuta（issue #1319、親issue）での実装を一般化したものである。


## 全体構成

- `stable`・`canary`の2ステージを、同一のコードベースから独立したCloudFormationスタックとしてデプロイする
- 両ステージが共有するDynamoDBテーブル等のステートフルリソースは、ステージ別デプロイの対象から分離した専用スタックに置く
- フロントエンドの配信はCloudFront Functionsによる重み付けルーティングで両ステージへ振り分ける
- 新しいcanaryは1週間（運用に応じて調整可能な猶予期間）経過後、問題が無ければ自動的に`stable`へ昇格する
- 同時に進行中のcanaryトライアルは1件に制限し、新しい更新はキュー待ちにする


## S3 + CloudFrontの最小インフラ

独自ドメインを取得せず、CloudFrontの既定ドメイン（`*.cloudfront.net`）で静的サイトを配信する最小構成。[`serverless-static-site-pattern.md`](../../../infra-auth/serverless-static-site-pattern/README.md)のLambda@Edge認証付きパターンとは異なり、認証を持たない公開サイト向け。

- S3バケットは単一。stable/canaryのビルド成果物をそれぞれ`stable/`・`canary/`プレフィックス配下に配置する
- CloudFrontのデフォルトキャッシュビヘイビアはオリジンパスを空にする。リクエストパスがそのままS3のキーに対応する。ルーティング用のCloudFront Functions（後述）がプレフィックスを付与する
- S3へのアクセスはOrigin Access Control（OAC）経由に限定する。レガシーなOrigin Access Identityは新規では使わない
- このスタックはステージ別デプロイ（backend/frontendのビルド成果物の入れ替え）とは独立した、固定の1つのスタックとして常時存在する
- CloudFrontディストリビューションの初回作成・更新は伝播に15〜20分程度かかる。このため、頻繁に走る通常のCD（backend/frontendのデプロイ）とは別の、専用の手動ワークフローで管理する
