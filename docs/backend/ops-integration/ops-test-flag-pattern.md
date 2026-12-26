# テスト用フラグの外し忘れを検知するパターン

本番の環境で動作を確かめるために、テスト用の機能をフラグで出すことがある。このフラグの外し忘れを、人の注意だけに頼らず、機械的に検知する型である（[#1957](https://github.com/bamiyanapp/dev-standards/issues/1957)）。

## 対象

次の条件を満たすフラグを対象とする。

- 本番の環境で、オンにできる
- オンの間は、利用者が正規の手順を飛ばせる。または、データを消せる

例は「次の地点に着いたことにする」「最初からやり直す」といったボタンである。景品や順位に結びつくサービスでは、外し忘れが不正の入口になる。

[`lambda-api-firebase-auth-pattern.md`](../../infra-auth/lambda-api-firebase-auth-pattern/README.md)の「テストモード」は、ログイン前の試用のための仕組みであり、本書の対象ではない。

## 全体像

| 段階 | 仕組み | 防ぐこと |
| --- | --- | --- |
| 1. 既定 | 既定でオフにし、サーバー側でも拒否する | 設定漏れ・画面を通さない操作 |
| 2. 表示 | オンの間、運営画面に赤い帯を出す | オンであることに気づかない |
| 3. 検知 | 定期の健康チェックが、Issueで知らせる | 開催中の外し忘れ |
| 4. テスト | E2Eで、オンとオフの両方を確かめる | オフの画面への混入 |
| 5. 手順 | 手順書に、外す作業を書く | 作業そのものの漏れ |

## 1. 既定でオフにし、サーバー側でも拒否する

- 値が`true`のときだけ、オンとみなす。未設定や不正な値は、オフとして扱う
- テスト用の操作を受けるAPIは、同じフラグを見る。オフなら`403`を返す
- 画面でボタンを隠すだけでは足りない。APIを直接呼べば、操作できてしまう

## 2. オンの間は、常に分かるようにする

- 運営画面の全ページの上部に、赤い帯で「テストモード中」と出す
- 色だけに頼らず、必ず文字でも示す
- 運営画面に健康チェックの一覧があれば、そこにもフラグの状態を出す

## 3. 健康チェックで検知する

定期実行のworkflowで、フラグの状態と開催期間を読む。開催期間の初日から最終日までの間にオンなら、`priority: high`のIssueで知らせる。

### 状態の読み取り元

認証なしの公開APIか、運営用のAPIから読む。公開APIに含める場合は、フラグの真偽値と開催期間だけを返す。

運営用のAPIから読む場合は、認証情報をGitHub Secretsに置く。ログに出さない方法は、[`public-repo-secrets-in-actions-pattern.md`](../../privacy-ops/public-repo-secrets-in-actions-pattern/README.md)を参照する。

### 判定の例

```js
// scripts/check-test-flag.mjs
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// 開催期間中にフラグがオンならtrueを返す。読み取れない値は、オフとみなさず例外にする
export function isTestFlagLeftOn({ testMode, startDate, endDate }, now = new Date()) {
  if (typeof testMode !== "boolean" || !DATE.test(startDate) || !DATE.test(endDate)) {
    throw new Error("フラグの状態か開催期間を読み取れない");
  }
  // sv-SEはYYYY-MM-DD形式になるため、文字列のまま比べられる
  const today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  return testMode && startDate <= today && today <= endDate;
}
```

- 日付は、日本時間で比べる。GitHub Actionsの実行環境はUTCのため、そのまま比べると、朝9時まで前日の扱いになる
- **読み取れないときは、jobを失敗させる**。オフとみなすと、APIの停止や項目名の変更で、検知が黙って止まる
- 開催期間を持たない常設のサービスでは、オンなら常に知らせる。確認作業の間だけは、期限を決めて除外する

### Issueで知らせる例

Issueの作成・更新・クローズには、`tracking-issue-sync`複合actionを使う。オンの間は1つのIssueを更新し続け、オフに戻ると自動でクローズする。

```yaml
on:
  schedule:
    - cron: "7 * * * *" # 1時間ごと。短い開催でも、期間中に検知できる間隔にする
  workflow_dispatch: {}

permissions:
  contents: read
  issues: write

jobs:
  test-flag:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      # APIを読み、isTestFlagLeftOnの結果をhas_findingsとして$GITHUB_OUTPUTへ書く
      - id: check
        run: node scripts/run-test-flag-check.mjs
      - uses: bamiyanapp/dev-standards/.github/actions/tracking-issue-sync@vX.Y.Z
        with:
          title: "開催中にテスト用フラグがオンになっている"
          has-findings: ${{ steps.check.outputs.has_findings }}
          body: "運営画面でテストモードをオフにする。手順は docs/operations.md を参照する。"
          labels: '["bug","priority: high"]'
          github-token: ${{ github.token }}
```

`schedule`は、遅れたり実行されなかったりすることがある。この検知は安全網であり、開催前に外す手順（後述の5）の代わりにはならない。

## 4. E2Eで、オンとオフの両方を確かめる

オンの内容だけでE2Eを動かすと、本番と同じオフの画面は、一度も確かめられない。両方の画面を撮り、オフの画面にテスト用の表示が無いことを検査する。

```js
test("オフ: テスト用の表示が無い", async ({ page }) => {
  await openApp(page, { testMode: false }); // プロダクト側で用意する補助関数
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("テスト用")).toHaveCount(0);
});

test("オン: テスト用の表示がある", async ({ page }) => {
  await openApp(page, { testMode: true });
  await expect(page.getByText("テスト用").first()).toBeVisible();
});
```

- テスト用の部品には、必ず「テスト用」の文字を添える。検査の目印を、1つにそろえるためである
- オフの検査は、画面の表示を待ってから行う。描画の前に調べると、常に成功してしまう
- オンの検査も残す。文言が変わったときに、オフの検査が無意味になったことへ気づける
- サーバー側では、オフのときに`403`を返すことを、APIのテストで確かめる

## 5. 切り替えの手順書に書く

プロダクトの手順書（`docs/operations.md`など）に、次を書く。

- 開催の前に、フラグを外す
- 外した後に、運営画面の赤い帯が消えたことと、参加者の画面にテスト用の表示が無いことを確かめる
- 確認は、スマートフォンのブラウザだけで終えられる手順にする

## 参考: machiasobiの事例

本書は、machiasobi（LINE bot・Lambda・DynamoDBによる謎解き）での気づきを一般化したものである。

- フラグは、コンテンツの`meta.testMode`である。既定のオフと、サーバー側の`403`は、本書の作成前から実装されていた（`backend/src/testing.js`）
- 手順は、`docs/operations.md`の「プレ参加から当日への切り替え」にある
- 起票の時点では、外す手順が手順書に1行あるだけで、機械的な検知と常時の表示は無かった

## 関連ドキュメント

- [`ops-monitoring-pattern.md`](ops-monitoring-pattern/README.md): 運用監視の全体構成
- [`test-strategy.md`](../../ci-cd/test-quality/test-strategy/README.md): テスト戦略と、CIのテストジョブの対応
