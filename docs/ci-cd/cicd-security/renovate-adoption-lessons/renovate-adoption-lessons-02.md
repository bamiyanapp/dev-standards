# Renovate導入初期の脆弱性と対処方針（2 / 3）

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
