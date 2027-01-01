# デプロイ直後のスモークテストの標準

デプロイの直後に、本番が応答することをCDで確かめる型である（[#2640](https://github.com/bamiyanapp/dev-standards/issues/2640)）。デプロイコマンドの成功は、本番が動くことを意味しない。

定期の健康チェックは、別の仕組みである。[`ops-health-check-pattern.md`](../../backend/ops-integration/ops-health-check-pattern.md)を参照する。

## 標準

| 項目 | 決まり |
| --- | --- |
| バックエンド | 副作用の無い読み取りAPIをGETし、200と応答の中身を確かめる |
| フロントエンド | 公開URLをGETし、200を確かめる |
| URL | デプロイツールの出力から取得する。workflowへ直接書かない |
| 回数と間隔 | 最大6回。失敗のたびに10秒待つ。1回の通信は20秒で打ち切る |
| 失敗の条件 | URLを取得できない。または、全ての回で、200でないか中身が条件に合わない |
| 失敗の扱い | ジョブを失敗させる。`continue-on-error`は付けない |

- データを作る・変える操作は呼ばない。認証の要る経路も使わない
- 応答の本文は、ログへ出さない。公開リポジトリのログは、誰でも読める

## 置き場所

参照側のCDの、デプロイするjobの末尾へstepを足す。共通workflowへは入れない。

- `reusable-cd.yml`が行うのはリリースだけで、デプロイはしない
- 確かめるAPIと中身の条件は、プロダクトごとに違う

## 導入手順

### 1. スクリプトを置く

次の内容を、`scripts/smoke-test.sh`として置く。

```bash
#!/usr/bin/env bash
# 使い方: smoke-test.sh <ベースURL> <パス> [応答のJSONが満たすjqの条件式]
set -u
base_url=${1:-}
path=${2:-/}
filter=${3:-}

if [ -z "$base_url" ]; then
  echo "::error::確認先のURLを、デプロイツールの出力から取得できない"
  exit 1
fi

url="${base_url%/}$path"
body=$(mktemp)
trap 'rm -f "$body"' EXIT

for attempt in 1 2 3 4 5 6; do
  : > "$body"
  status=$(curl -sSL --max-time 20 -o "$body" -w '%{http_code}' "$url") || status=000
  if [ "$status" = 200 ] && { [ -z "$filter" ] || { [ -s "$body" ] && jq -e "$filter" "$body" > /dev/null; }; }; then
    echo "疎通確認に成功した（${attempt}回目）: $url"
    exit 0
  fi
  echo "疎通確認の${attempt}回目に失敗した: HTTP $status"
  if [ "$attempt" -lt 6 ]; then sleep 10; fi
done
echo "::error::デプロイ後の疎通確認に失敗した（HTTP $status）: $url"
exit 1
```

### 2. バックエンドのjobへ足す

Serverless Framework（`osls`を含む）では、`info --verbose`の出力からURLを取る。REST APIは`ServiceEndpoint`、HTTP APIは`HttpApiUrl`である。

パスと条件式は、プロダクトの読み取りAPIに置き換える。次の例は、`players`が1件以上あることを確かめる。

```yaml
- name: バックエンドのURLを取得する
  id: api
  working-directory: backend
  # デプロイのstepと同じenvを渡す（serverless.ymlが読む変数も含む）。OIDCでは認証の2行は不要
  env:
    AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
    AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
  run: |
    url=$(npx serverless info --stage prod --verbose | sed -nE 's/^ *(ServiceEndpoint|HttpApiUrl): *//p' | head -n 1)
    echo "url=$url" >> "$GITHUB_OUTPUT"
- name: バックエンドを疎通確認する
  env:
    BASE_URL: ${{ steps.api.outputs.url }}
  run: bash scripts/smoke-test.sh "$BASE_URL" /get-players '.players | length > 0'
```

### 3. フロントエンドのjobへ足す

GitHub Pagesでは、`deploy-github-pages`の出力`page-url`を使う。デプロイのstepに`id: deploy`を付ける。

```yaml
- name: フロントエンドを疎通確認する
  env:
    BASE_URL: ${{ steps.deploy.outputs.page-url }}
  run: bash scripts/smoke-test.sh "$BASE_URL" /
```

S3とCloudFrontの構成では、URLをCloudFormationのStack Outputsから取る。キャッシュを削除する場合は、`aws cloudfront wait invalidation-completed`の後に確かめる。

### 4. 失敗の通知と確認

- CDの失敗は、`notify-cd-failure`で通知する。[入力の一覧](../../ai-ops/automerge/reusable-workflows-reference/README.md)を参照する
- 存在しないパスを指定してスクリプトを実行し、終了コード1になることを確かめる
- 失敗しても、自動では戻さない。原因のPRは、GitHubの画面の「Revert」で戻せる

workflowを変えるPRは、自動でマージせず、人がマージする。

## `deploy-serverless`の`smoke-test-url`との違い

`smoke-test-url`は、200だけを確かめる簡易な入力である。最大3回、5秒おきに試す。デプロイの前にURLが決まっている必要があり、中身は確かめない。本書の標準を満たすには、上の手順を使う。

## 適用状況

2027-01-01時点である。

| リポジトリ | 状況 |
| --- | --- |
| bamiyanapp/dev-standards | 対象外（適用先ではなく、正の側） |
| bamiyanapp/Electric-Chair-Arena | 未適用（[Electric-Chair-Arena#516](https://github.com/bamiyanapp/Electric-Chair-Arena/issues/516)で追跡） |
| 上記以外（[参照側リポジトリ一覧](../test-quality/consumer-repositories/README.md)） | 未確認 |
