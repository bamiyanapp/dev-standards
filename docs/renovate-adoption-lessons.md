# Renovate導入初期の脆弱性と対処方針

Renovateを新規導入した直後のリポジトリでは、しばらくの間CIが依存更新PRで頻繁に失敗する時期が発生しやすい。本ドキュメントは、karutaリポジトリでのRenovate導入（issue #285、2026-07-05）直後の約1〜2ヶ月間に実際に発生した事象を事例として整理する。そのうえで、他の参照側リポジトリが同じ時期を通過する際の対処方針を共通知見としてまとめる。

## なぜ導入直後に集中して問題が起きるのか

Renovate導入前のリポジトリは、依存パッケージの更新が長期間放置された状態（各パッケージが異なるタイミングで個別に手動更新される、または全く更新されない）になっていることが多い。Renovateを入れると、それまで蓄積していた「本来もっと早く追従すべきだった更新」が短期間に一括して提案される。この一括追従の過程で、以下の3種類の問題が集中して表出する。

1. **関連パッケージ間の足並みの乱れ**: peer dependencyで結びついた複数パッケージ（vite本体とプラグイン、eslint本体と各プラグイン等）がある。これらは、Renovateの既定動作では個別のPRに分かれて提案される。片方だけ更新されると`npm ci`がpeer dependency不整合（ERESOLVE）で失敗する
2. **テストコード側の暗黙の前提の破綻**: テストフレームワーク（vitest等）のメジャー更新で、テストコードが依存していた細かい実装詳細（モック関数の`this`バインディング等）の仕様が変わる。これにより、アプリケーションコードは無傷でもテストだけが落ちる
3. **実行環境・外部サービスの要求とのバージョン不整合**: ランタイム（Node.js等）やCLIツール（Serverless Framework等）のメジャー更新がある。これが、依存関係グラフには表れない制約と衝突する。この制約とは、Lambda等の実行環境の対応バージョンや外部サービスのサインイン要件である

## 実際に発生した事象と対処

### 1. peer dependency不整合によるCI失敗（ERESOLVE）

vite本体とプラグイン（`@vitejs/plugin-react`）が個別PRで提案され、片方のみがマージされるとpeer dependency要求を満たせず`npm ci`が失敗した。eslint本体と周辺プラグイン（`eslint-plugin-react-hooks`等）でも同様の事象が発生した。

**対処**: `renovate.json`の`packageRules`で関連パッケージをグループ化し、単一PRにまとめて提案されるようにした。さらに、グループ化しただけではメジャー更新と非メジャー更新が別PRに分離される既定動作までは止まらず、同じ問題が再発した。そのため`separateMajorMinor: false`を追加し、グループ内の更新種別を問わず単一PRに統合した。

```jsonc
{
  "packageRules": [
    {
      "groupName": "vite",
      "matchPackageNames": ["vite", "@vitejs/plugin-react"],
      "separateMajorMinor": false
    }
  ]
}
```

### 2. テストコードのみがフレームワーク更新で破綻する

テスト側では、`vi.fn().mockImplementation(...)`内でアロー関数を使った`new`呼び出し可能なモック（`window.Audio`・`jsPDF`等のモック）を使用していた。vitest v3→v4更新で、これらのモックが失敗するようになった。これは、JS仕様上元々コンストラクタ不可だったアロー関数の扱いが、v4でより厳格に検証されるようになったためである。これにより「... is not a constructor」エラーになった。

**対処**: テスト側のモック実装をアロー関数から通常の関数式へ修正した。アプリケーションコード自体への影響は無かった。この種の問題は依存更新PRのCI失敗を個別に調査しないと気づけない。そのため、「Renovate PRのCI失敗は依存先のバグではなく自分のテストコードの前提が古い」という可能性を優先して疑う姿勢が有効だった。

### 3. ランタイム・外部サービス要件との不整合

- Serverless Framework v3→v4更新で、CLIバイナリがv4系ではSaaS（app.serverless.com）へのサインインを必須とするようになった。これにより、CI環境でのデプロイが`You must sign in or use a license key...`で失敗した。`frameworkVersion`をv3系の完全バージョン番号（`3.40.0`、メジャーのみの指定`'3'`は解決不可だった）で固定した。さらに、`renovate.json`に`<4.0.0`の`packageRules`を追加して再度の自動更新を防止した
- `puppeteer-core`のメジャー更新が要求する`engines.node`の下限値が、当時のLambdaランタイムのNode.jsバージョンと非互換だった。ランタイム側を先に上げてから制約を緩めるか、制約が解消するまで`renovate.json`側でバージョン上限を固定する運用で対応した
- Node.jsのメジャーバージョンには、Renovateが検知できる参照（`.nvmrc`等）とできない参照（ワークフローの`node_version`入力等）が混在する。この状態で自動更新させると、一部の参照だけが更新される。その結果、CI・CD・実行環境間でバージョンが食い違う状態になった。Node.jsのメジャーバージョン自動更新自体を`renovate.json`で無効化した。メジャー更新時は全参照を手動で揃える運用に切り替えた

**共通の対処方針**: 依存関係グラフだけでは見えない制約（実行環境の対応バージョン、外部サービスのサインイン要件等）がある。これに抵触するパッケージは、個別のバージョン固定ルールを`renovate.json`に追加する。固定した直後にRenovateが同じ更新を再度提案してくる場合がある。そのため、`packageRules`での制約を確実に設定ファイルへ反映する（コミットメッセージに経緯を書くだけでは、Renovateの提案自体は止まらない）。

### 4. Renovate PRのCIがすぐ陳腐化する

mainへのマージ頻度が高いリポジトリでは、Renovate PRのブランチがRenovate作成時点のmainから分岐したまま更新されなかった。そのため、CIの検証結果が実際には無関係な依存関係の組み合わせに基づいた古い状態に固定されていた。これにより、PR自体には問題が無くても、他の変更との組み合わせでlint/testが失敗する状態が繰り返し発生した。

**対処**: `renovate.json`に`rebaseWhen: "behind-base-branch"`を設定し、mainが更新されるたびにRenovateがブランチを自動的に作り直すようにした。これにより、CIが常に最新mainとの組み合わせで実行されるようになった。

### 5. 更新PRをマージせずクローズすると、そのメジャーラインが恒久的に提案されなくなる（issue #1290）

karutaで`vite-plugin-pwa`のメジャー更新PR（`risk: high`ラベル付き）が、`不要と判断する`という1行コメントのみでクローズされていた。Renovateはこのクローズを検知すると、以下の自動返信を残す。

> Because you closed this PR without merging, Renovate will ignore this update. You will not get PRs for any future `2.x` releases. But if you manually upgrade to `2.x` then Renovate will re-enable minor and patch updates automatically.

つまり、クローズという1アクションが「そのメジャーライン全体を今後一切提案しない」という恒久的な抑制につながる。この抑制の重さに対して、クローズ時に要求される記録は実質無い（空コメントでも成立する）。抑制された更新はDependency Dashboardの「PR Closed (Blocked)」節に残り続けるが、これを定期的に確認する仕組みが無いと、理由も再検討の機会も失われたまま放置される。

**対処方針**:

- **クローズ時の記録を必須化する**: Renovateの更新PR（特に`risk: high`等メジャー更新）を人間判断でマージせずにクローズする際は、理由・再検討条件を本文程度の分量でコメントに残す。理由が複雑な場合は追跡issueを起票し、PRコメントからリンクする
- **再検討のきっかけを作る**: `pr-sweep` Skillの巡回対象へ、Dependency Dashboardの「PR Closed (Blocked)」節の一覧化・報告を追加する。アクションはせず、再開の判断は人間に委ねる（詳細は`pr-sweep` Skill参照）

### クローズによる抑制は、後からCVEが見つかっても自動では解除されない（issue #1292）

クローズによる恒久停止は、クローズ理由を問わずメジャーライン全体へ無条件にかかる。抑制後にそのバージョンへ新規CVEが見つかった場合も、同様に提案が止まったままになりうる。

Renovateには脆弱性アラート専用の仕組み（`vulnerabilityAlerts`/`osvVulnerabilityAlerts`）があり、`schedule`制約等は明示的にバイパスするとされる。しかし、「クローズ済みPRによるメジャーライン恒久抑制」までバイパスするかは公式ドキュメントに明記が無い。GitHub Discussion上でも挙動が不安定という未解決の報告があるのみである（確証度: 不明）。この不確実な挙動に安全性を委ねる設計は避ける。

**対処方針**: Renovateの提案状態を一切見ない独立したスキャン（`dependency-full-scan.js`、issue #1095/#1288）がある。これが、抑制の有無に関わらずCVE自体を確実に検知する安全網として機能する。`pr-sweep` Skillは、抑制中パッケージ一覧とこのスキャンの検知結果を突き合わせ、「提案停止中かつ脆弱性検知済み」の状態を一覧化・報告する（詳細は`pr-sweep` Skill参照）。

```jsonc
{
  "rebaseWhen": "behind-base-branch"
}
```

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

- [`dependency-risk-judgment-renovate-logic.md`](dependency-risk-judgment-renovate-logic.md): 依存更新PRの適用リスク・維持リスク判定とmerge gate連携（本ドキュメントが扱う「CIが落ちる」問題とは別観点の、「危険な更新を自動マージさせない」ための仕組み）
