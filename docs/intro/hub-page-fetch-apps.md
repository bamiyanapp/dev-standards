# ハブページのアプリの概要・アイコン・コミット数・技術を取得し直す

[ハブページ](https://bamiyanapp.github.io/dev-standards/)に載せる概要・アイコン・並び順・技術は、各アプリから取得した結果を使う。
取得は、workflow「Fetch Apps」（`.github/workflows/fetch-apps.yml`）が行う（[#2083](https://github.com/bamiyanapp/dev-standards/issues/2083)）。

## 動くとき

- **定期**: 毎週月曜の5:37（日本時間）。GitHubの混雑で、遅れることがある
- **手動**: アプリのアイコンや説明を変え、すぐに反映したいとき

新しいアプリの追加は、この取得では行わない。手順は、[`hub-page-add-product.md`](hub-page-add-product/README.md)と、[`README.md`](../../README.md)の「参照側アプリ一覧」を参照する。

## スマートフォンから動かす

1. ブラウザで、[Fetch Appsの画面](https://github.com/bamiyanapp/dev-standards/actions/workflows/fetch-apps.yml)を開く
2. 「Run workflow」を押し、ブランチは`main`のまま、緑の「Run workflow」を押す
3. 数分待ち、画面を更新して、実行の結果を開く
4. 結果の画面（Summary）に出た、PRのURLか「変更が無いため、PRを作りませんでした」を確認する

画面が見つからないときは、workflowがまだ適用されていない。#2083の状況を確認する。

## 動いたあと

- **変更があるとき**: `chore/fetch-apps`ブランチから、PRが出る。前回のPRが開いたままなら、そのPRの内容が最新の結果に置き換わる
- **変更が無いとき**: PRは出ない
- **PRのマージ**: 他のPRと同じ扱いである。CIが通ると、承認を待たずにマージされることがある。マージされると、ハブページへ自動で反映される
- **一部のアプリの取得に失敗したとき**: 失敗したアプリは、前回の結果を保つ。取れた分はPRになり、実行は失敗と表示される

## 取り込む内容

- 概要は、`site/apps.json`の手書きの説明を優先する。無いときだけ、GitHubの説明・READMEから引用する
- 非公開リポジトリの説明は、取り込まない
- READMEの「参照側アプリ一覧」も、同じPRで作り直す
- リンク先がGitHubなどの汎用のページのアプリは、`apps.json`で`noIcon: true`にする。そのサイトのアイコンを拾わない。画像を使うなら、`site/icons/`に置き、`fixedIcon`にファイル名を書く。無ければ、頭文字で出す

## コミット数と技術（#2228）

- **コミット数**: 各リポジトリのコミットの数である。ハブページの並び順（多い順）にだけ使い、画面には出さない。非公開リポジトリも、数だけは数える
- **技術**: 公開リポジトリだけを読み、`site/apps.json`の`techs`（語彙）に載せた技術を、自動で拾う。非公開リポジトリは読まず、手書きの`tech`だけを使う
- **拾う元**は、次の7つである
  - `package.json`の依存
  - `pyproject.toml`・`requirements.txt`の依存
  - `infra/`などのCloudFormationのリソース型（`backend/`・`deploy/`などの下は、yamlだけを読む）
  - `serverless.yml`の中身（関数を定義しているか。深さ3まで）
  - GitHubの言語の内訳（全体の10%以上）
  - ファイルの置き場
  - 決まったファイルの本文（`text`。下の「本文の読み方」）
- **語彙の`detect`**: 技術ごとに、拾うための印を持つ。`npm`・`python`・`cfn`・`serverless`・`languages`・`paths`・`text`のどれかが当てはまれば、その技術を出す
- **Lambdaの拾い方**: CloudFormationの型、`serverless.yml`の`functions:`、Lambda向けの依存（`serverless-http`など）のどれかで拾う。`serverless.yml`があっても、関数を定義しない（S3・CloudFrontだけ）ときは、Lambdaにしない（#2241）
- **手書きとの合成**: 拾った技術に、アプリの`tech`を足す。拾った技術を外したいときは、`techExclude`に書く
- **取得に失敗したとき**: コミット数と技術だけ、前回の値を保つ。概要とアイコンは、そのまま取り込む
- **新しい技術を足す**: `techs`に、`id`・`name`・`group`・`detect`を足す。語彙に無い技術は、画面に出ない

### 本文の読み方（#2282）

LINE・Gemini・音声・Bluetoothのように、依存に出ない技術は、ソースやworkflowの本文の語で拾う。
リポジトリ全体は読まない。読むのは、次のファイルだけで、**1リポジトリあたり16件まで**である（GitHubのAPIの呼び出しを抑えるため）。

- **配備のworkflow**（6件まで）: `.github/workflows/`のうち、名前に`deploy`か`cd`を含むもの。秘密情報の名前（例: `LINE_CHANNEL_SECRET`）を拾う
- **ソース**: `.ts`・`.tsx`・`.js`・`.jsx`・`.py`のうち、**ファイル名**に手がかりの語（`speech`・`bluetooth`・`line`・`maps`など）を含むもの。`timeline`の`line`のように、語の途中は、当てはまらない。語ごとに1件ずつ順に選ぶため、1つの語のファイルが多くても、ほかの語のファイルを読める
- **すでに読んだファイル**: `serverless.yml`とインフラ定義の本文も、手がかりに使う（読み直さない）

次は、証拠にしない。

- README・`docs/`・変更履歴（`changelog*`）・テスト（`*.test.*`・`*.spec.*`・`tests/`・`e2e/`）・生成物（`dist/`・`build/`）
- 開発用のAI（`agent.yml`）と、評価（`*eval*.yml`）のworkflow。製品の技術ではない
- 効果音の`AudioContext`。音声は、認識と読み上げ（`SpeechRecognition`・`speechSynthesis`・Amazon Polly）だけである

ファイル名に手がかりの語が無いソースは、読まれず、拾われない。その場合は、`apps.json`の`tech`に、手書きで足す。

ハブページは、技術のチップで絞り込める。用途のタブと重ねると、両方に当てはまるアプリだけが残る。

`BOT_TOKEN`が無いときも、PRは出るが、CIが起動しない。PRを一度閉じて開き直すと、起動する。`BOT_TOKEN`の有無の確かめ方は、[`bot-token-setup.md`](../ai-ops/automerge/bot-token-setup.md)を参照する。
