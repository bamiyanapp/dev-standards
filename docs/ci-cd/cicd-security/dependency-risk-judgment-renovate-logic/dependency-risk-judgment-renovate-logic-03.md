# 依存更新Risk判定：Renovateの判断ロジック（3 / 9）

## Supply Chainチェック（[#648](https://github.com/bamiyanapp/dev-standards/issues/648) Phase 3）

CVE/CVSS/KEVチェック（上記）は「既知の脆弱性があるかどうか」を見る。Supply Chainチェックはこれとは別の観点で、OSSパッケージそのものに不自然な変化が無いかを見る。CVEが0件でも、install script追加や公開者変更等の別のリスクシグナルが存在し得るため、両方を独立に見る。

**重要**: いずれの検知結果も、悪性であることを証明するものではない。通常のバージョン更新では見落としやすい変化を検出し、人間による確認が必要かどうかを判断するための**シグナル**である。「検知＝Riskを上げる材料」ではあるが、「検知＝即危険」ではない。

| チェック | 検知対象 | Riskへの使い方 |
|---|---|---|
| 新規install script | インストール時に実行されるコードの有無の変化（`package-lock.json`の`hasInstallScript`フラグ比較のみ、外部通信無し） | 異常変化としてHighへ格上げする材料 |
| メンテナ（公開者）変更 | npm registryの公開者情報（`_npmUser.name`）の変化 | takeover等のシグナルとしてHighへ格上げする材料。新旧メールドメインが一致する場合、または新バージョンがnpm Trusted Publishing経由の場合はMediumへ緩和する（詳細は次節） |
| SBOM生成 | 実際に含まれるコンポーネントと依存関係そのもの | Risk判定には使わない。影響範囲の追跡・監査のための証跡 |


### 新規install scriptの検知（例）

`@scope/pkg`が`1.0.0`（`hasInstallScript: false`）から`1.1.0`（`hasInstallScript: true`）へ更新された場合を検知する。`package-lock.json`（lockfileVersion 3）は実際のscript本文ではなく`hasInstallScript`という真偽値フラグのみを記録する。本文自体はpackage.json側にあり、lockfileには含まれない。このフラグが新規に`true`へ変化したパッケージを検知する（`scripts/dependency-package-anomaly-info.js`）。既存パッケージがinstall scriptを失う（`true`→`false`）変化は、より安全な状態への変化のため検知対象としない。


### メンテナ（公開者）変更の検知（例）

npm registry上の公開者（npmアカウント名）が異なる場合に検知する（`scripts/dependency-maintainer-info.js`）。例えば旧バージョンの公開者が`alice`、新バージョンが`mallory`のような変化である。暗号学的な署名検証（provenance attestation等）は対象外である（詳細は同ファイルのコードコメント参照）。

**ドメイン一致によるリスク緩和（issue #1320）**: karuta#2054のレビューで`tslib`のメンテナ変化が見つかった。公開者は`typescript-bot@microsoft.com`から`microsoft1es@microsoft.com`へ変わっていた。これは実際には同一組織内の公開パイプライン移行だった。無条件Highへ格上げする必要の無いケースだと判明した。このため、新旧メンテナのメールドメインが一致する場合はHighではなくMediumへ緩和する。

固定の「信頼できるドメイン」のホワイトリストは採用しない。npm registryの`_npmUser.email`は暗号学的に検証されていない公開者の自己申告値である。そのため、ホワイトリストに載ったドメインへ偽装するだけでエスカレーション自体を回避できてしまう。代わりに「新旧メールドメインが一致するか」のみを見るが、これにも別種の抜け道がある。`gmail.com`等のフリーメール・パブリックメールプロバイダは誰でも同一ドメインで新規アカウントを作成できる。そのため、攻撃者が旧メンテナと同じフリーメールプロバイダの別アカウントを使えばドメイン一致を偽装できる。この抜け道を防ぐため、既知のフリーメール・パブリックメールプロバイダをブロックリスト化する。該当する場合はドメイン一致でも緩和しない（`FREE_EMAIL_DOMAINS`、`scripts/dependency-maintainer-info.js`）。

このブロックリスト方式は、ホワイトリスト方式と安全側の性質が異なる。ホワイトリストはリスト漏れが安全側（過剰にHighのまま）だが「リストに載ったドメインへの偽装」で回避される弱点を持つ。ブロックリストはリスト漏れ（未知のフリーメールプロバイダ）が「誤って緩和してしまう」側に倒れる。ただし、既知の主要プロバイダを押さえておけば同一ドメインの別アカウント取得という安易な回避は防げる。1回の更新に複数のメンテナ変化が含まれる場合、1件でもドメイン不一致（または判定不能）があれば安全側に倒してHighのまま確実にエスカレーションする。

**npm Trusted Publishingへの移行によるリスク緩和（issue #1326）**。dev-standards#1322のレビューで、間接依存`tr46`のメンテナ変化を確認した。公開者は`domenic`から`GitHub Actions`へ変わっていた。メールドメインは一致しない（`d@domenic.me`→`npm-oidc-no-reply@github.com`）。しかし実際にはnpmのTrusted Publishing（GitHub Actions OIDC経由での自動publish）への移行だった。ドメイン一致判定では救えない正当なケースである。

`_npmUser.trustedPublisher`フィールドは、公開者の自己申告値であるemail/nameとは異なる。**npm registry自身がGitHub ActionsのOIDCトークンを検証した結果**として記録する値である（`isNpmTrustedPublisher()`で判定する）。実体は`scripts/dependency-maintainer-info.js`にある。これを偽装するには対象パッケージに紐づくGitHubリポジトリへの書き込み権限（Actions実行権限）自体を奪取する必要がある。その時点で既に別の重大なサプライチェーン侵害が成立している。そのためドメインホワイトリストより安全性の高い緩和根拠として扱える。ただし乗っ取り後に攻撃者自身のGitHub ActionsでTrusted Publisherを設定してpublishするケースも理論上あり得る。そのため無条件にLowへ緩和するのではなく、ドメイン一致と同様「Highからmediumへの緩和」に留める。
