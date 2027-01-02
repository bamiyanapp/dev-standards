# dev-standards

複数リポジトリで共有する開発ルール・設定の共通化リポジトリ。

開発したアプリの一覧（他のアプリもどうぞ）は、[ハブページ](https://bamiyanapp.github.io/dev-standards/)から開ける。

目的と範囲は、[インセプションデッキ](docs/intro/inception-deck.md)に書く。

## 新規プロジェクトを始める

技術選定がまだ決まっていない、アイデアをまずAI駆動で動かしてみたい場合は[`docs/ai/ai-driven-app-curriculum.md`](docs/ai/ai-driven-app-curriculum.md)（アイデア→アプリ化→モダナイズのカリキュラム）から始める。技術選定済みで構成を組み立てる段階になったら[`docs/intro/standard-tech-stack/README.md`](docs/intro/standard-tech-stack/README.md)（標準技術スタックの索引・立ち上げ手順）を参照する。

## AIが開発する際のルール

[`CLAUDE.md`](CLAUDE.md)に、Claude Codeが常に守るべき恒久的なルール・制約（Issue駆動の原則、PR承認・マージ禁止等）と、各ドキュメント・Skillへの索引をまとめている。人間向けの本README、プロダクト固有の知識をまとめる`docs/`、特定作業の手順をまとめる[`.claude/skills/`](.claude/skills)とは役割を分けている。

## dev-standardsの導入方法

参照側リポジトリへの取り込み方（git submodule追加・`bootstrap.js`によるセットアップ）を知りたい場合を考える。取り込み漏れを確かめる一覧は、[`docs/intro/adoption-checklist.md`](docs/intro/adoption-checklist.md)を参照する。[`docs/ai-ops/automerge/reusable-workflows-reference/README.md`](docs/ai-ops/automerge/reusable-workflows-reference/README.md)を参照。`reusable-ci.yml` / `reusable-cd.yml` / `reusable-codeql.yml`の全入力パラメータも同ドキュメントを参照。CI/CDパイプライン自体の仕様（各ジョブの実行内容・Architecture）は[`docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md`](docs/ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照。

## このリポジトリの構成

`CLAUDE.md`・Skill・`.github/workflows/`等、リポジトリに含まれる各ファイルの一覧は[`docs/intro/repository-contents/README.md`](docs/intro/repository-contents/README.md)を参照。

## ドキュメント目次（`docs/`）

ドキュメントは、Web版と同じ分類・小分類の階層で`docs/`配下に置く。全体の索引は[`docs/README.md`](docs/README.md)である。新規ドキュメントを追加した場合は、該当する分類（小分類）の索引へ追記すること。

- [かんたんAI駆動開発ガイド](docs/ai/README.md): AI駆動開発の進め方（フェーズ0から6）
- [入門・全体像](docs/intro/README.md): 19件
- [AIエージェント運用](docs/ai-ops/README.md): 35件
- [フロントエンド](docs/frontend/README.md): 19件
- [インフラ・認証](docs/infra-auth/README.md): 25件
  - [独自ドメインとDNSの方針](docs/infra-auth/custom-domain-dns-design.md): 取得先の総額比較と、公開の構成の推奨
  - [Googleログインの共通化の方針](docs/infra-auth/google-auth-sharing-design.md): Client IDの共通化の条件と、構成の比較・推奨
- [バックエンド実装パターン](docs/backend/README.md): 35件
- [CI/CD・品質](docs/ci-cd/README.md): 28件
- [個人情報・秘密情報](docs/privacy-ops/README.md): 7件
- [CLAUDE.mdとスキル](docs/skills/README.md): 31件
- [サンプルコード](docs/examples/README.md): 6件

## 参照側アプリ一覧

本リポジトリを参照している各アプリの一覧。参照方法・適用状況等の技術的な登録簿は[`docs/ci-cd/test-quality/consumer-repositories/README.md`](docs/ci-cd/test-quality/consumer-repositories/README.md)を参照する。

**新しい参照側アプリが増えた場合は、[`site/apps.json`](site/apps.json)に用途（`category`）を付けて追記すること**。次に`npm run fetch:apps`を実行し、概要とアイコンを引用する。続けて`npm run generate:apps`を実行し、この一覧・ハブページ（後述）を再生成する。どちらの結果もコミットする。登録済みのアプリの取得し直しは、週1回の定期実行か、[スマホからの手動実行](docs/intro/hub-page-fetch-apps.md)で行える。用途の名前は、同ファイルの`categories`で変える。使っている技術は、公開リポジトリから自動で拾う。足したい技術は`tech`、外したい技術は`techExclude`に、同ファイルの`techs`（語彙）のidで書く。語彙に無いidは、生成時に失敗する。並び順は、コミットの多い順である。詳細は[`docs/intro/hub-page-fetch-apps.md`](docs/intro/hub-page-fetch-apps.md)を参照する。手動でこの表を直接編集しても、CIの同期チェック（`scripts/check-apps-sync.test.js`）が次のコミットで検知して失敗する。

<!-- apps-table:start -->
### 遊び・ゲーム

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| karuta（読み手がいなくても、全員で札を取れる。声で遊ぶ、かるた。） | [d2o6qgma31ysgl.cloudfront.net](https://d2o6qgma31ysgl.cloudfront.net/) | [bamiyanapp/karuta](https://github.com/bamiyanapp/karuta) |
| Electric-Chair-Arena（あの電気イスゲームを、AI 相手に。駆け引きと心理戦を勝ち抜け。） | [bamiyanapp.github.io/Electric-Chair-Arena/](https://bamiyanapp.github.io/Electric-Chair-Arena/) | [bamiyanapp/Electric-Chair-Arena](https://github.com/bamiyanapp/Electric-Chair-Arena) |
| hanko-master-kentei（その捺印、失礼です。ハンコの作法を、風刺で学ぶ検定。） | [bamiyanapp.github.io/hanko-master-kentei/](https://bamiyanapp.github.io/hanko-master-kentei/) | [bamiyanapp/hanko-master-kentei](https://github.com/bamiyanapp/hanko-master-kentei) |
| machiasobi（歩いて、話して、謎を解く。仙川の歴史をめぐる、まち歩き謎解き。） | [d5i46j27t5ydl.cloudfront.net](https://d5i46j27t5ydl.cloudfront.net/) | [uchi-stock/machiasobi](https://github.com/uchi-stock/machiasobi) |
| bird-finder（鳴き声、見た目、場所。手がかりから、野鳥を言い当てる「とりのめ」。） | [uchi-stock.github.io/bird-finder/](https://uchi-stock.github.io/bird-finder/) | [uchi-stock/bird-finder](https://github.com/uchi-stock/bird-finder) |
| kingyo（スマホをふって、金魚をすくう。目の前の空間に、金魚が泳ぐ。） | [dmuxvf1bg8ldn.cloudfront.net](https://dmuxvf1bg8ldn.cloudfront.net/) | [uchi-stock/kingyo](https://github.com/uchi-stock/kingyo) |

### 暮らしの実用

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| uchi-stock（うちの「あと何個」が、ひと目でわかる在庫帳。うちストック） | [bamiyanapp.github.io/uchi-stock/](https://bamiyanapp.github.io/uchi-stock/) | [bamiyanapp/uchi-stock](https://github.com/bamiyanapp/uchi-stock) |
| Camp-Stock（積み忘れゼロのキャンプへ。「使う」「積んだ」を持ち物ごとにチェック。） | 🔒 [d2mfi7ve53o8zl.cloudfront.net](https://d2mfi7ve53o8zl.cloudfront.net/) | [bamiyanapp/Camp-Stock](https://github.com/bamiyanapp/Camp-Stock) |
| opinion-map（意見の違いを、対話のきっかけに。匿名で集めて、AI で整理する。） | [dq63ds5qh9abj.cloudfront.net](https://dq63ds5qh9abj.cloudfront.net/) | [uchi-stock/opinion-map](https://github.com/uchi-stock/opinion-map) |
| suku2park（すくすくぱーくのサイト） | [bamiyanapp.github.io/suku2park/](https://bamiyanapp.github.io/suku2park/) | [bamiyanapp/suku2park](https://github.com/bamiyanapp/suku2park) |
| AutoPalette（用途と性能から中古車を探し、気になる車両を登録・比較できる。） | [d3pvyep7dvx2he.cloudfront.net](https://d3pvyep7dvx2he.cloudfront.net/) | [uchi-stock/AutoPalette](https://github.com/uchi-stock/AutoPalette) |
| youtube-radar（お気に入りのYouTubeチャンネルをAIが巡回し、新着を要約してLINEへ通知する。） | 🔒 [d1e8a9j924hr0r.cloudfront.net](https://d1e8a9j924hr0r.cloudfront.net/) | [uchi-stock/youtube-radar](https://github.com/uchi-stock/youtube-radar) |

### 学習

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| examination（家族で育てる、受験対策ノート。読んで、声でも学べる。） | 🔒 [d3b80dryg4uis7.cloudfront.net](https://d3b80dryg4uis7.cloudfront.net/) | [bamiyanapp/examination](https://github.com/bamiyanapp/examination) |
| shock-lab（巨大スピードバンプに、愛車は耐えられるか。サスペンションを、物理シミュで試す。） | [bamiyanapp.github.io/shock-lab/](https://bamiyanapp.github.io/shock-lab/) | [bamiyanapp/shock-lab](https://github.com/bamiyanapp/shock-lab) |
| toio-Racing-Lab（AI ドライバーを育てて、toio の実機で競う。シミュレーターから、本番へ。） | [d30ikm157go1ne.cloudfront.net](https://d30ikm157go1ne.cloudfront.net/) | [uchi-stock/toio-Racing-Lab](https://github.com/uchi-stock/toio-Racing-Lab) |
| Kids-game（スマホを傾けて、振って、タップして。物理現象そのものを楽しむゲーム。） | [uchi-stock.github.io/Kids-game/](https://uchi-stock.github.io/Kids-game/) | [uchi-stock/Kids-game](https://github.com/uchi-stock/Kids-game) |

### 技術・AI

| アプリ名 | アプリのリンク | Gitプロジェクトのリンク |
|---|---|---|
| dev-standards（アプリ開発の共通ルール・CI・文書の置き場。作ったアプリが、そろって取り込む。） | [bamiyanapp.github.io/dev-standards/docs/](https://bamiyanapp.github.io/dev-standards/docs/) | [bamiyanapp/dev-standards](https://github.com/bamiyanapp/dev-standards) |

### 注記

- **karuta**: 公開URLはCloudFrontのドメインで、旧URLのhttps://bamiyanapp.github.io/karuta/は新URLへの案内ページ。
- **machiasobi**: 公開URLはCloudFrontのドメインで、旧URLのhttps://uchi-stock.github.io/machiasobi/はここへ転送する。運営画面（スタッフのみ）はLINEログイン。
- **kingyo**: CloudFormationのスタック出力から動的に取得したドメイン。ログイン機構は無く全員共通ランキングを扱う仕様のため、一般公開の入り口として案内して問題ない。
- **Camp-Stock**: cd.yml実行時にCloudFormation/SAMのスタック出力からCloudFrontドメインを動的に取得する構成である。そのため、コードの静的確認だけでは固定URLを特定できない。Google OAuthログインで保護されている（許可リスト等は無く、Googleアカウントを持つ人であれば誰でもログインしフルアクセスの利用者になれる点に留意）。
- **opinion-map**: 参加者はログイン不要で投稿できる。管理画面（/admin）だけ、管理者の一覧に載ったGoogleアカウントでログインする。公開URLはCloudFrontのドメインで、deploy workflowで作成したスタックから得た。
- **suku2park**: 元のWordPressサイトはhttps://suku2park.jp/で、GitHub Pagesはそのコピー。
- **AutoPalette**: 公開URLはCloudFrontのドメインで、旧URLのGitHub Pagesは新URLへの案内ページ（AutoPaletteのREADMEに明記）。ログイン無し、データはブラウザ内に保存する。
- **youtube-radar**: 公開URLはCloudFrontのドメインで、ソースには記録が無く2026-12-30に本人が提示した。Googleアカウントでログインして使う。
- **examination**: CloudFront配信で、現時点で確認できた実際のドメイン。スタックを削除・再作成しない限り変わらない想定だが、Google OAuthログインで保護された家族限定利用。
- **toio-Racing-Lab**: 公開URLはCloudFrontのドメインで、旧URLのhttps://uchi-stock.github.io/toio-Racing-Lab/は新URLへの案内ページ。
- **Kids-game**: 公開URLはGitHub Pagesで、リポジトリ名の大文字小文字をそのまま使う（Kids-gameのREADMEに明記）。
- **dev-standards**: 「開く」は、開発共通ドキュメント（このサイトの /docs/）へ向ける。ハブページ自身へ向けると、押しても同じ画面に戻るため。READMEへは、repoUrl（Gitプロジェクトのリンク）から行ける。アイコンは、リンク先のページから取得せず（noIcon）、リポジトリに置いた画像（fixedIcon）を使う。

ハブページ（[bamiyanapp.github.io/dev-standards](https://bamiyanapp.github.io/dev-standards/)）からも同じ一覧・各アプリへのリダイレクト用ショートカット（`/go/<id>/`）にアクセスできる。
<!-- apps-table:end -->
