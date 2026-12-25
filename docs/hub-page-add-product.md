# プロダクトをハブページに載せ、技術タグを付ける

[ハブページ](https://bamiyanapp.github.io/dev-standards/)に、新しいプロダクトを載せる手順と、技術タグの付け方である。
技術タグは、公開リポジトリから自動で拾う（[#2228](https://github.com/bamiyanapp/dev-standards/issues/2228)）。
人が手で書くのは、足りない分と、余計な分の調整だけである。

対象は、次の2つである。

- ハブに載せていないプロダクト（未掲載の3件など。[#2206](https://github.com/bamiyanapp/dev-standards/issues/2206)）
- すでに載っていて、技術の表示を直したいプロダクト

すべての手順は、スマートフォンのブラウザ（GitHubのWeb・モバイルアプリ）で完結する。

## 1. 載せる前に決めること

次の5つを、先に決める。掲載の可否は、本人が決める。

| 項目 | 決めること |
|---|---|
| 掲載の可否 | ハブに載せてよいか |
| 公開か非公開か | リポジトリが公開なら、技術を自動で拾える |
| 用途 | `play`（遊び・ゲーム）・`life`（暮らしの実用）・`study`（学習）・`tech`（技術・AI）のどれか |
| ログイン | 利用にログインが要るか（要るなら、ハブに🔒が付く） |
| 概要 | 1〜2文。利用者に向けた言葉で書く |

## 2. 載せる

### 依頼の出し方（おすすめ）

JSONの編集は、スマホでは、間違えやすい。次の依頼文を、Claudeへの依頼として貼る。
イシューに貼って、`ready-for-auto`を付けてもよい。

```text
次のプロダクトを、ハブページに載せて。
- プロダクト名:
- リポジトリのURL:
- 公開URL:
- 用途: play / life / study / tech
- ログイン: 要る / 要らない
- 概要（1〜2文）:
```

依頼を受けた側は、次の順で進める。

1. `site/apps.json`の`apps`へ、1件を追記する
2. Fetch Appsを手動で動かし、結果のPRを出す（[手順](hub-page-fetch-apps.md)）
3. PRに載った技術を確かめ、過不足を直す（後述）
4. `npm run generate:apps`で、READMEとハブページを作り直す

### `apps.json`の書き方

必須の項目は、次のとおりである。

| 項目 | 内容 |
|---|---|
| `id` | 英小文字とハイフン。変えない（`go/<id>/`のURLになる） |
| `name` | 画面に出す名前 |
| `category` | 用途のid |
| `description` | 概要（手書きが優先される） |
| `url` | 「開く」の行き先 |
| `repoUrl` | 「ソース」の行き先 |
| `loginRequired` | `true`または`false` |

任意の項目は、次のとおりである。

- `note`: READMEの注記に載る補足
- `noIcon`: `true`にすると、アイコンを取得しない。リンク先がGitHubなどの汎用のページのときに使う
- `tech`: 手で足す技術のid
- `techExclude`: 自動で拾った技術のうち、外すもののid

## 3. 技術を確かめる

1. ハブページを開き、「技術で絞り込む」を押す
2. 載せたプロダクトのカードを開き、技術のタグを見る
3. 使っているのに無い技術と、使っていないのにある技術を、メモする

技術のチップを押すと、その技術を使うプロダクトだけが残る。
「区分」の行を押すと、その区分の技術を1つでも使うプロダクトが残る。区分を選ぶと、下の技術のチップは、その区分のものだけになる。
載せたプロダクトが、期待した技術の下に出るかを、確かめる。

## 4. 過不足を直す

| 状況 | 直し方 |
|---|---|
| 足りない（語彙にある） | `tech`にidを足す |
| 余計に出ている | `techExclude`にidを足す |
| 足りない（語彙に無い） | `techs`へ、`id`・`name`・`group`・`detect`を足す。そのあと、`tech`にも足す |
| 技術の区分を変えたい | `techs`の`group`を、`techGroups`の`id`に直す |
| 新しい区分を足したい | `techGroups`へ、`id`・`name`を足す。並びが、画面の並びである |

語彙に無いidを`tech`・`techExclude`に書くと、生成が失敗する。書き間違いに気づくための仕組みである。

`techs`の`group`は、`techGroups`のidで書く。`techGroups`に無いidを書くと、生成が失敗する。
区分のidは、絞り込みのURLに出るため、一度決めたら変えない（`frontend`・`backend-ai`・`test`・`infra`・`google`・`auth`・`device`）。名前（`name`）は、いつでも直せる。

絞り込みのURLは、`#c=用途&g=区分&t=技術&p=ページ`である。`g`・`t`・`p`は、無ければ省ける。
`g`が無い以前のURLと、旧形の`#用途のid-ページ`は、これまでどおり開ける。技術を選んでいるときは技術を優先し、その技術が属さない区分（`g`）は捨てる。

### `detect`の書き方

技術を自動で拾うための印である。どれか1つが当てはまれば、その技術を出す。

| 印 | 当てはまる条件 | 例 |
|---|---|---|
| `npm` | `package.json`の依存にある | `["react"]` |
| `python` | `pyproject.toml`・`requirements.txt`の依存にある | `["gymnasium"]` |
| `cfn` | CloudFormationのリソース型がある。`"*"`は、どれか1つでも | `["AWS::S3::Bucket"]` |
| `serverless` | `serverless.yml`の中身。`"functions"`は関数を定義しているとき、`"framework"`は設定があるとき | `["functions"]` |
| `languages` | GitHubの言語の内訳で、10%以上を占める | `["TypeScript"]` |
| `paths` | ファイルがある。末尾が`/`なら、そのディレクトリの下 | `[".github/workflows/"]` |
| `text` | 決まったファイルの本文に、その語がそのまま出てくる（部分一致）。読むファイルは、[`hub-page-fetch-apps.md`](hub-page-fetch-apps.md)を参照する | `["navigator.bluetooth"]` |

## 5. 非公開リポジトリ

非公開リポジトリは、技術を自動で拾わない。リポジトリの中身を、公開のページへ出さないためである。
手書きの`tech`だけが使われる。コミット数は、並び順にだけ使い、画面に出さない。

## 6. 拾われやすくする

プロダクト側を、次のようにすると、拾われやすい。直さなくても、手書きで補える。

- `package.json`は、リポジトリのルートか、1階層下に置く
- インフラの定義（CloudFormation）は、`infra/`の下か、ルートの`template.yml`に置く（`backend/`・`deploy/`などの下のyamlも読む）
- Serverless Frameworkの`serverless.yml`は、深さ3までに置く。Lambdaは、`functions:`に`handler:`を書けば拾われる
- Pythonの依存は、`pyproject.toml`か`requirements.txt`に書く
- ブラウザの機能（音声・位置情報・Bluetoothなど）を使うソースは、ファイル名に、機能の語を入れる（例: `useSpeechRecognition.ts`・`bluetooth.ts`）。ファイル名に語が無いと、本文を読まれず、拾われない
- GitHub Actionsは、`.github/workflows/`に置く

## 7. 反映と確認

- 取得は、毎週月曜の5:37（日本時間）に、自動で動く。すぐ反映したいときは、手動で動かす（[手順](hub-page-fetch-apps.md)）
- 結果のPRがマージされると、ハブページへ自動で反映される
- 反映後に、ハブページで、タグと絞り込みを確かめる

## つまずいたとき

| 症状 | 原因と直し方 |
|---|---|
| 技術が1件も出ない | リポジトリが非公開か、取得に失敗している。実行の結果で、失敗の表示を確かめる。非公開なら、`tech`を手で書く |
| 取得の実行が失敗と表示される | 一部のアプリの取得に失敗している。失敗したアプリは、前回の結果を保つ。取れた分は、PRになる |
| 結果のPRで、CIが動かない | `BOT_TOKEN`が無い。PRを一度閉じて開き直す（[手順](bot-token-setup.md)） |
| 並び順が、名前順になる | コミット数が、まだ取れていない。取得を、もう一度動かす |
| リンクの先が、ハブ自身になる | `url`を、READMEなどの別のページにする。`noIcon: true`も付ける |

## 関連

- [`hub-page-fetch-apps.md`](hub-page-fetch-apps.md): 取得の動き方と、手動での動かし方
- [`shared-ui-components.md`](shared-ui-components.md): 各アプリからハブへ飛ぶ共通部品（`OtherApps`）
- [`README.md`](../README.md)の「参照側アプリ一覧」: 一覧の全体と、追記の手順
