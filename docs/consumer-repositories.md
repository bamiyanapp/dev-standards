# 参照側リポジトリ一覧

dev-standardsを参照している既知のリポジトリの一覧。`docs/`配下に参照側プロダクトでの個別適用を要する規約（UIコンポーネント規約等）を新設・変更する際、この一覧を「適用状況を確認すべきリポジトリの正」として使う。

特定セッションが以下すべてのリポジトリへのアクセス権を持つとは限らない。アクセスできないリポジトリについては、規約ドキュメントの適用状況セクションへ「未確認」と記載する。そのリポジトリにアクセス可能な別セッション・人間が後追いで確認・対応する運用とする。セッションのアクセス範囲に依存して一覧からリポジトリが漏れることを防ぐため、一覧自体はこのファイルで一元管理する。規約ドキュメント側では都度全件を書き写さない。

## 一覧

| リポジトリ | 参照方法 | 備考 |
|---|---|---|
| [bamiyanapp/dev-standards](https://github.com/bamiyanapp/dev-standards) | 自己参照（dogfooding） | 本リポジトリ自身。`.github/workflows/cd.yml`が相対パスで`reusable-cd.yml`を参照 |
| [bamiyanapp/karuta](https://github.com/bamiyanapp/karuta) | submodule + reusable workflow | もっとも古くからの参照側リポジトリ。`docs/`各所で個別issueへの参照が多数存在する |
| [bamiyanapp/Camp-Stock](https://github.com/bamiyanapp/Camp-Stock) | submodule + reusable workflow | キャンプ道具管理アプリ |
| [bamiyanapp/examination](https://github.com/bamiyanapp/examination) | submodule + reusable workflow | 家族向けナレッジベース（小学校の受験対策）。`app/`配下の複数React（Vite）アプリ構成 |
| [bamiyanapp/uchi-stock](https://github.com/bamiyanapp/uchi-stock) | submodule + `reusable-ci.yml`のみ（`cd.yml`は独自運用） | 家庭用品の在庫管理アプリ。Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDB構成（[`lambda-api-firebase-auth-pattern.md`](lambda-api-firebase-auth-pattern.md)参照） |
| [uchi-stock/kingyo](https://github.com/uchi-stock/kingyo) | submodule + reusable workflow | 金魚すくい体験アプリ。`bamiyanapp/uchi-stock`とは別リポジトリ（GitHub Org自体が`uchi-stock`）。ログイン不要のバックエンドAPI（OSLS + Lambda + API Gateway + DynamoDB）構成。`cd.yml`にS3 + CloudFrontへのデプロイjobがあり、公開URLはREADME.mdの「アプリ一覧」表を参照 |
| [bamiyanapp/Electric-Chair-Arena](https://github.com/bamiyanapp/Electric-Chair-Arena) | submodule + reusable workflow（`deploy-github-pages`複合action使用） | 電気イスゲームAI対戦。Next.js静的エクスポート＋GitHub Pages配信＋OSLSのバックエンドAPI（Lambda、Gemini API連携）構成。[`standard-tech-stack.md`](standard-tech-stack.md)の標準フロントエンド（Vite+React+Bootstrap）とは異なりNext.jsを採用（[`nextjs-static-lambda-pattern.md`](nextjs-static-lambda-pattern.md)参照） |
| [bamiyanapp/hanko-master-kentei](https://github.com/bamiyanapp/hanko-master-kentei) | submodule + `reusable-ci.yml` + 独自`cd.yml`（`deploy-github-pages`/`deploy-serverless`複合action使用） | ハンコ捺印の作法をテーマにした風刺Webアプリ。Next.js静的エクスポート＋GitHub Pages配信＋OSLSのバックエンドAPI構成。Electric-Chair-Arenaと同様、標準フロントエンド（Vite+React+Bootstrap）とは異なりNext.jsを採用 |
| [bamiyanapp/shock-lab](https://github.com/bamiyanapp/shock-lab) | submodule + reusable workflow（`deploy-github-pages`複合action使用） | 車両サスペンション物理シミュレータ。認証・バックエンドAPIが一切不要な完全クライアントサイド構成（React 19 + Vite + TypeScript、単一`frontend/`パッケージ、GitHub Pagesのプロジェクトページへ直接デプロイ）。[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)のベースとなったリポジトリ |
| [uchi-stock/opinion-map](https://github.com/uchi-stock/opinion-map) | submodule + `reusable-ci.yml`（`deploy.yml`は独自運用） | イベントの意見を匿名で集め、AIで整理する地図。React + Vite、バックエンドはOSLS + Lambda + API Gateway + DynamoDB、配信はS3 + CloudFront。広聴AI（OSS）を分析のたびにFargateで一回だけ動かす。管理画面はGoogleログイン（[`lambda-api-firebase-auth-pattern.md`](lambda-api-firebase-auth-pattern.md)とは別の独自方式）。参加者はログイン不要 |
| [uchi-stock/youtube-radar](https://github.com/uchi-stock/youtube-radar) | submodule + `reusable-ci.yml`/`reusable-cd.yml`/`reusable-codeql.yml`（`deploy-serverless`複合action使用） | お気に入りのYouTubeチャンネルの新着動画をAIが要約し、LINEへ通知するアプリ。バックエンドはLambda（EventBridge Schedule）+ DynamoDB、frontendはS3 + CloudFront。公開URLはスタック出力から動的に決まるため、`site/apps.json`には未掲載 |

## 一覧の更新

新しい参照側リポジトリでdev-standardsの利用を開始した場合を考える。具体的には`git submodule add`・`reusable-ci.yml`/`reusable-cd.yml`の呼び出しである。この一覧に追記する。既知のリポジトリが参照をやめた場合は削除する（削除の判断がつかない場合は残したまま「参照終了・要確認」等の注記を添える）。

## startup_failureの定期検知

`.github/workflows/consumer-ci-health.yml`が、この一覧の全リポジトリを毎日調べる（#1546）。
直近7日のrunのうち、`startup_failure`のものを探す。
壊れたworkflow自身は、1件も起動しないため、自分では検知できない。
一覧は、この表から機械的に読む。二重管理はしない。

1件でもあれば、dev-standardsのIssueを1つ作る。同じタイトルのopenなIssueがあれば、本文を更新する。
検知されなくなれば、自動でクローズする。結果は、Job Summaryにも出る。

読めないリポジトリは、失敗させない。「読めなかった」と、表とIssueへ明記する。
これは、運用の安全網である。dev-standardsのIssueの完了条件にはしない（#1527）。

## 必須チェック名の不一致の定期検知

同じworkflow（`consumer-ci-health.yml`）が、ルールセットの必須チェック名と、実際に報告されたチェック名を突き合わせる（#2099）。
ジョブ名が変わったあとも旧名が必須のまま残ると、PRは「報告なし」で止まる（#2097）。次のどちらかなら、警告する。

- 既定ブランチの直近のCIでも、直近のマージ済みPRでも、報告されていない
- 開いているPR（更新の新しい順に5件まで）のCIが終わったのに、報告されていない。版上げのPRが止まっている間は、既定ブランチが旧名を報告し続けるため、こちらで気づく

警告は、startup_failureと同じIssueに載せる。workflowは失敗させない。
取得できないリポジトリは、「取得できません」と書くだけにする。CIが実行中・承認待ち・取り消しのPRは、判定しない。
直し方は、[`dev-standards-adoption`](../.claude/skills/dev-standards-adoption/SKILL.md) Skillの手順5を参照する。
古いブランチ保護（ルールセットではない設定）の必須チェックは、対象外である。

## 取り込み状況の定期検知

同じworkflow（`consumer-ci-health.yml`）の`consumer-adoption-health` jobが、毎日、調べる（#1600）。
対象は、この一覧の全リポジトリである（dev-standards自身を除く）。
見る項目は、2つである。

- Renovateの設定ファイルの有無と、共有プリセット（`github>bamiyanapp/dev-standards`）の継承
- `.github/workflows/`の、dev-standardsへの参照（`uses:`の`@タグ`と`self_ref`）の版と、最新との差

Renovateの設定が無い、または、最新から30版（マイナーバージョン）以上遅れていれば、dev-standardsのIssueを1つ作る（重要度`low`）。
検知されなくなれば、自動でクローズする。結果は、Job Summaryにも出る。

これは、気づくための情報である。取り込みは、各プロダクトの管理で、dev-standardsのIssueの完了条件にしない（#1527）。
submoduleの参照は、タグでなくコミットで固定されるため、見ない。
非公開のリポジトリは、このworkflowの権限では読めない。「読めなかった」と、表へ明記する。
