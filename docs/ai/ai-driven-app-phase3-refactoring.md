# フェーズ3: 構成のリファクタリング

[AI駆動アプリ開発カリキュラム](ai-driven-app-curriculum.md)のフェーズ3の詳細である。このフェーズのプロンプトは、[リンク集のフェーズ3のプロンプト](ai-driven-app-curriculum.md#フェーズ3のプロンプト)にある。

前: [フェーズ2](ai-driven-app-phase2-minimum-app.md)　／　次: [フェーズ4](ai-driven-app-phase4-modernize.md)

アプリの方向性が固まったら、フェーズ2のミニマムな構成（ログイン無し、最も簡単な配信先等）を見直し、必要な技術要素を本来の構成へ移行する。dev-standardsの取り込み自体はフェーズ2で既に済んでいるため、本フェーズは設計判断とその反映のみを扱う。

## 進め方

1. **技術選定を見直す**。[`standard-tech-stack.md`](../intro/standard-tech-stack/README.md)「選定の考え方」に沿って、ログイン・バックエンドAPI・PWA等の要否を改めて判断する。判断が変わった要素（例: ログインを追加する、フロントエンドをGitHub PagesからS3 + CloudFrontへ移行する）を洗い出す
2. 洗い出した要素ごとにissueを起票してから進める
3. [`standard-tech-stack.md`](../intro/standard-tech-stack/README.md)「新規プロジェクトの立ち上げ手順」の手順2以降を、手順1で洗い出した見直し内容を反映しつつ、フェーズ2で作った画面・機能に後から当てはめる形で適用する
4. 移行後も既存の画面・機能が同じように動くことを確認する。テストカバレッジ等の品質基準の厳格化はフェーズ4で扱うため、本フェーズでは構成の移行自体に集中する
