# プロダクトをハブページに載せ、技術タグを付ける（2 / 3）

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

絞り込みのURLは、`#c=用途&g=区分&t=技術`である。`g`・`t`は、無ければ省ける。
ページ送りは無く、「すべて」では全アプリをそのまま表示する。用途を選ぶと、その用途のアプリを全件出す。
以前のURLに付いていた`p=ページ`と、旧形の`#用途のid-ページ`は、ページ指定を無視して用途・技術の絞り込みだけを生かす形で開ける。
技術を選んでいるときは技術を優先し、その技術が属さない区分（`g`）は捨てる。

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
| `text` | 決まったファイルの本文に、その語がそのまま出てくる（部分一致）。読むファイルは、[`hub-page-fetch-apps.md`](../hub-page-fetch-apps.md)を参照する | `["navigator.bluetooth"]` |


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

- 取得は、毎週月曜の5:37（日本時間）に、自動で動く。すぐ反映したいときは、手動で動かす（[手順](../hub-page-fetch-apps.md)）
- 結果のPRがマージされると、ハブページへ自動で反映される
- 反映後に、ハブページで、タグと絞り込みを確かめる
