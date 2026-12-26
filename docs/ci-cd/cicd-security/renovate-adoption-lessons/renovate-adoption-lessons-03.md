# Renovate導入初期の脆弱性と対処方針（3 / 3）

### 固定を追加するときの書き方（issue #1374）

`allowedVersions`・`enabled: false`・`ignoreDeps`で更新を止めるときは、`description`に3点を書く。

- 固定の理由。例: Lambdaのランタイムが、新しいメジャーに未対応である
- 解除条件。例: ランタイムがNode.js 24に対応したら外す
- 見直しの時期。例: 2027-03に、ランタイムの対応状況を確認する

解除条件が無い固定は、条件を満たしても誰も気づかない。
固定したラインがサポート終了すると、脆弱性の修正が上位のメジャーにしか出なくなる。
その場合も、Renovateは提案しない。
`pr-sweep` Skillが、固定中のパッケージを定期的に一覧にして、脆弱性の検知と突き合わせる。

```jsonc
{
  "description": "理由: ランタイムが未対応。解除条件: Node.js 24対応後。見直し: 2027-03",
  "matchPackageNames": ["osls"],
  "allowedVersions": "<4.0.0"
}
```


### 6. 更新が承認待ちのまま、PRが1件も作られない（toio-Racing-Lab#348）

Renovateは動いている。ダッシュボードも更新される。
しかし、更新が「Pending Approval」に並び、チェックを付けるまで、PRが作られない。

調べた結果は、次のとおりである。

- 共通設定（`default.json`）に、承認を求める記述は無い。dev-standards自身のダッシュボードには、承認待ちが無い
- `renovate.json`に`mode: full`と`dependencyDashboardApproval: false`を足しても、直らなかった
- このため、原因は、リポジトリの外（Mendのアプリ・組織の設定）にある可能性が高い。ただし、推測である

確認の手順は、スマホのブラウザで足りる。

1. [Mendのポータル](https://developer.mend.io/)を開き、GitHubでログインする
2. 対象の組織を選び、対象のリポジトリを開く
3. 設定のうち、モード・承認に関する項目の名前と値を控える
4. 組織の設定にも、同様の項目が無いかを確かめる

ダッシュボードの本文には、2つのチェックがある。

- 再実行（本文は「Check this box to trigger a request for Renovate to run again」で始まる）: Renovateを、すぐに再実行させる。設定を変えた後の確認に使う。更新の承認ではない
- 「Create all pending approval PRs at once」: 承認待ちの全件を、PRにする。メジャー更新も含む。今後の更新は、また承認待ちになる

確認の結果（項目の名前と値、直し方）は、分かりしだい、この節に追記する。


## 導入時に先回りで検討すべきこと

上記の事象は、Renovate導入前には予測しづらく、実際にCIが落ちてから対処する形になったものが大半である。一方で、以下は導入時点であらかじめ設定しておくことで、同種の問題の発生頻度を下げられる。

- **関連パッケージのグループ化**: vite・eslintのように、本体とプラグインがpeer dependencyで密結合しているエコシステムがある。このようなエコシステムは、導入時点で`packageRules`によるグループ化・`separateMajorMinor: false`を設定しておく
- **`rebaseWhen: "behind-base-branch"`**: mainへのマージ頻度が高いリポジトリでは、導入時点から設定しておく
- **実行環境依存のパッケージの洗い出し**: ランタイムのバージョン（Lambda・Node.js等）、デプロイツールのCLI挙動（Serverless Framework等）に依存するパッケージがある。こうしたパッケージは、メジャー更新を自動マージ対象から外すことを検討する。または`minimumReleaseAge`（karuta issue #1309）でリリース直後のパッケージを一定期間経過するまで提案しない猶予期間を設ける
- **自動マージとの組み合わせに注意する**: 自動マージを有効にしている場合、上記の問題は「CIが落ちたPRがマージ待ちで溜まる」ではなく「問題のある更新がそのままmainへ入る」形で表面化する。経路を体で理解するまでは、少なくともメジャー更新は自動マージ対象外にしておくことも選択肢になる


## 脆弱性修正の更新は、minimumReleaseAgeの対象にしない（issue #2082）

共有プリセットの`minimumReleaseAge`（3日）は、脆弱性修正の更新には効かない。
Renovateの`vulnerabilityAlerts`の既定値が、待ち日数を無効にするためである（v45.50.2のソースで確認した）。
以前は「脆弱性修正も待つ」方針だった（issue #1370）。修正を早く取り込むため、#2082で変えた。
脆弱性の検知は、定期スキャンと通知が、独立に担保する。
`osvVulnerabilityAlerts`との組み合わせの挙動は、未確認である。実際の脆弱性アラートが出たときに確かめ、この節へ追記する。


## 関連ドキュメント

- [`dependency-risk-judgment-renovate-logic.md`](../dependency-risk-judgment-renovate-logic/README.md): 依存更新PRのリスク判定とmerge gate連携
