# 依存更新Risk判定：Renovateの判断ロジック

本ドキュメントは、Renovate等が作成した依存更新PR単位で動作する判定ロジック（`reusable-ci.yml`の`dependency-risk-summary` job本体）を扱う。本仕組み全体の位置関係・外部データソース一覧は[`dependency-risk-judgment.md`](dependency-risk-judgment.md)を参照する。PRの作成を待たずに動作する定期スキャンは[`dependency-risk-judgment-periodic-scans.md`](dependency-risk-judgment-periodic-scans.md)を参照する。

以下は、判定フロー全体を分岐を含む処理フローとして可視化したもの（[bamiyanapp/dev-standards#695](https://github.com/bamiyanapp/dev-standards/issues/695)）。本ドキュメントの各節がどこに対応するかの目次としても使える。個別の昇格ルールの詳細は本ドキュメントの各節、および`scripts/dependency-risk-classifier.js`のコードコメントを正本とし、ここでは全体構造のみを示す。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[依存更新PR] --> B{package-lock.jsonまたは<br/>GitHub Actions参照が変更された?}
    B -->|いいえ| C[risk_level/stale_risk_levelは生成されない]
    B -->|変更あり| D[update type・直接/間接判定]
    subgraph 情報収集
        D --> E[新バージョンの<br/>CVE/CVSS/KEV/EPSS取得]
        D --> F[旧バージョンの<br/>CVE/CVSS/KEV/EPSS取得]
        D --> G[Supply Chain<br/>チェック]
        D --> H[業務影響度<br/>（ブラスト半径）判定]
        D --> P[deprecated検知・<br/>放置検知・Scorecard取得]
    end
    subgraph 分類
        E --> I[適用リスク分類<br/>classifyRisk]
        G --> I
        H --> I
        F --> J[維持リスク分類<br/>classifyStaleRisk]
        H --> J
        P --> J
    end
    I --> K{適用リスク<br/>+ vulnerability_only_high}
    J --> L{維持リスク}
    K --> M{merge gateの判定}
    L --> M
    M -->|適用High かつ<br/>救済条件不成立| N[自動マージ停止]
    M -->|それ以外| O[自動マージ継続]
```

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![依存更新Risk判定フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-1.png?beb71737bdbeb49528789ad5abe978120c826f13)

## Risk Summaryの投稿（`enable_dependency_risk_summary`）

対象は`package-lock.json`・`.github/workflows/*.yml`・`.github/actions/*/action.yml`のいずれかが変更されたPRである。このPRに対し、以下をまとめたRisk Summaryを投稿する。Phase 1は[#646](https://github.com/bamiyanapp/dev-standards/issues/646)、Phase 3は[#648](https://github.com/bamiyanapp/dev-standards/issues/648)を参照。目的は、Renovate等が作成した依存更新PRのリスク判断を補助する情報を用意することである。人間が調査を始める前にこの情報を提示する。各ステップは`continue-on-error: true`のため、このjobの失敗が`merge` jobをブロックすることはない。

- **update type・直接/間接判定**（CVE/CVSS/EPSS/KEV・CI結果・ファンアウト（dev-standards自体の更新の場合）の算出元にもなる、詳細は次節）
- GitHub Actions/reusable workflow参照の更新（dev-standards自体を含むworkflow参照のバージョン更新）
- **Supply Chainチェック**（新規install script・メンテナ変更・SBOM、詳細は次々節）
- **業務影響度（ブラスト半径）**: 変更された直接依存のimport元が、重要パスに該当する場合を考える。重要パスはリポジトリルートの`dependency-risk-critical-paths.json`で宣言する。形式は`{"criticalPaths": ["frontend/src/payment/"]}`で、パスのprefix文字列を指定する（globは使わない）。該当する場合、適用リスクを1段階昇格する。宣言が無い場合は昇格しない（[#689](https://github.com/bamiyanapp/dev-standards/issues/689)）

## update type・直接/間接判定（`dependency-update-info.js`）

更新前後2つの`package-lock.json`を比較し、変更されたパッケージごとに以下を判定する。この比較は`packages`セクション全体の新旧diffである。Renovateが直接依存を更新した結果npmが連動して解決し直す従属（transitive）依存のバージョン変化も、直接依存と同様に対象へ含む。後続の適用リスク分類（`classifyRisk()`）・維持リスク分類（`classifyStaleRisk()`）のCVE/CVSS取得は、いずれもこの全件（直接・間接問わず）を入力として使う。そのため、直接依存の更新に連動した従属依存側の脆弱性変化（新規混入・既存脆弱性の偶発的解消のいずれも）も、適用リスク・維持リスクの両方で捕捉される。業務影響度（ブラスト半径）判定のみ、次項の通り直接依存に限定する。

- **update type**: 新旧バージョンのsemver（major.minor.patch）を比較し、`major`/`minor`/`patch`のいずれかに分類する。プレリリース等でバージョン比較ができない場合・バージョンが不変の場合・ダウングレードの場合は`other`として扱う。`other`はRisk判定側で保守的にHigh相当として扱う
- **直接/間接判定**: `package-lock.json`のルートエントリ（`packages[""]`）が宣言する依存であれば直接依存とする。npm workspaces構成（`packages[""].workspaces`）の場合は、各ワークスペースメンバー自身の`package.json`が宣言する依存も合算する。karutaの実環境では、この合算が漏れており全依存が常に「間接」と誤分類されていたことが発覚し修正した（[#720](https://github.com/bamiyanapp/dev-standards/issues/720)参照）。業務影響度（ブラスト半径）判定は、直接依存のみを対象にする

## ルート以外にlockfileを持つ構成（[#1368](https://github.com/bamiyanapp/dev-standards/issues/1368)）

examinationのように、npm workspacesを使わず、`app/*/`・`infra/*/`・ルートに複数の`package-lock.json`を持つ構成がある。以前は、変更判定がルートの`package-lock.json`の完全一致だけで、`app/top/package-lock.json`等の変更は、どの判定も受けなかった。examination#673（viteの更新、9アプリのlockfileを変更）は、CVE・install script・メンテナ変化の判定を受けずにマージされた。

- 変更判定は、任意の階層の`package-lock.json`（`node_modules`配下は除く）を対象にする。パスの一覧は、`package_lock_paths`として出す
- ルートの`package-lock.json`だけを変更したPRは、従来と同じ処理になる。出力は変わらない
- 複数のlockfile（またはルート以外）を変更したPRは、`scripts/dependency-lockfiles.js`で、パスごとにbase側と比べ、結果を集約する。既存のスクリプトの引数仕様は変えていない
- 同じパッケージの同じ更新が複数のlockfileに現れる（vite更新が9アプリ同時）。`name@旧→新`で重複排除し、「影響するlockfile」の列に、パスを並べる。重複排除しないと、コメントが9倍になる
- `direct`・`production`は、いずれかのlockfileで真なら真とする。1箇所でも本番到達経路があれば対象にする、という既存の考え方をlockfile間に広げている
- リスク分類は、重複排除後の集合に対して、1回だけ行う
- **SBOMの判定は、複数のlockfileを変更したPRではスキップする**。スキップした旨を、コメントへ出す。
- **ブラスト半径は、複数のlockfileを変更したPRでも判定する**（#1381）。`scripts/dependency-blast-radius-dirs.js`が、直接依存が更新されたlockfileのディレクトリを選ぶ。そのディレクトリだけ、`npm ci`と`dependency-cruiser`を実行する。9アプリ分の依存インストールを避けるためである
- 対象は、`<dir>/src`があればそれ、無ければ`<dir>`である。ルートのlockfileは、`src`があるときだけ対象にする。ルート全体を渡すと、他のアプリの配下まで解析するためである
- 結果は、ディレクトリごとの`modules`を連結して、1つにする。import元のファイルパスにアプリのディレクトリが付くため、「どのアプリの、どのファイルから使われているか」が分かる。同じパッケージが複数のアプリで使われたときは、全アプリのファイルが並ぶ
- 同じパッケージが、あるアプリでは直接依存、別のアプリでは間接依存のとき、両方を対象にする（`direct`が、いずれかで真なら真のため。安全側）
- このPRで新しく追加されたlockfileは、base側に無いため、空のlockfileと比べる

定期スキャンの複数指定は、[`dependency-risk-judgment-periodic-scans.md`](dependency-risk-judgment-periodic-scans.md)の「複数lockfileの指定」を参照する。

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

### SBOM（Software Bill of Materials）

SBOMはRisk判定そのものには使わない。**「何が入っているか」を記録するための証跡**である（本体はartifactとして保存し、要約のみRisk Summaryコメントに掲載する）。artifact（zip）をスマートフォンで開いて確認するのは現実的ではないため、ライセンス不明のコンポーネントだけは名前・バージョンをコメント内へ直接列挙する（[#716](https://github.com/bamiyanapp/dev-standards/issues/716)）。

依存関係を記録しておくことで、将来新たなCVEが公表された際に影響範囲を逆引きできる。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    App[Application] --> A[library A] --> B[library B] --> C[library C]
```

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![依存関係チェーンの例 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-2.png?beb71737bdbeb49528789ad5abe978120c826f13)

上記の依存関係が分かっていれば、`library C`に新規CVEが公表された場合、`library B`・`library A`経由で`Application`まで影響が及ぶことを即座に追跡できる。

### Risk Engineとの接続

install script・メンテナ変更の検知結果は、適用リスク分類（`classifyRisk()`、`scripts/dependency-risk-classifier.js`）へそのまま入力される。install scriptの検知は無条件でHighへ格上げする。メンテナ変更の検知は、新旧メールドメインが一致する場合（フリーメールブロックリスト対象外）、または新バージョンがnpm Trusted Publishing経由の場合のみMediumへ緩和する。それ以外はHighへ格上げする。一方、SBOMの生成結果（`sbom.json`・要約）は適用リスク分類には渡されない。Risk Summaryコメント上の別セクションとして表示されるのみである。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    I1["install script検知: NEW"] --> R["classifyRisk()"]
    I2["メンテナ変更検知: CHANGED"] --> R
    R --> O["適用リスク（Low/Medium/High）"]
    I3["SBOM生成: 実施済み"] -.->|Risk判定へは渡らない、証跡として別表示のみ| S[証跡表示のみ]
```

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![Risk Engineとの接続 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-3.png?beb71737bdbeb49528789ad5abe978120c826f13)

## deprecated（サポート終了）検知（[#945](https://github.com/bamiyanapp/dev-standards/issues/945)）

CVE/CVSS/KEV/EPSSは「既知の脆弱性が公表されているか」を見る指標である。aws-sdk（v2系）のようにメンテナンスモード・サポート終了（EOL）となり、今後の脆弱性の修正が出なくなったパッケージがある。このようなパッケージは、CVEが公表されない限り検知できない（karuta#1656・#1658の調査で判明）。npm registryの各バージョンレスポンス（`GET /{name}`）が持つ`deprecated`フィールドを見ることで、この状態を機械的に検知する。この検知は`scripts/dependency-deprecation-info.js`が担う。

- 旧バージョン（更新前、現行バージョン）がdeprecatedの場合: 維持リスク（`classifyStaleRisk()`）をKEVと同様にhighへ昇格する。サポート終了したバージョンに留まり続けること自体が危険であるため
- 新バージョン（更新後）がdeprecatedの場合: 適用リスク（`classifyRisk()`）はエスカレーションしない。deprecatedはパッケージの運用状態を示すのみで、PRの内容自体が危険であることを意味しないため。Risk Summary上のreasonにのみ表示し、自動マージはブロックしない

**既知の限界（[#969](https://github.com/bamiyanapp/dev-standards/issues/969)で対応）**: 上記はいずれも更新PR（`package-lock.json`の変更）が存在する場合にのみ動作する。aws-sdk（v2系）のように後継バージョン自体が存在しないまま非推奨化されたパッケージは、Renovateが更新PRを作らないため一度も評価されない。この限界は[`dependency-risk-judgment-periodic-scans.md`](dependency-risk-judgment-periodic-scans.md)の定期スキャンで別途補う。

## 放置検知（[#1076](https://github.com/bamiyanapp/dev-standards/issues/1076)）

サポートが脆弱・利用者が少ないマイナーなパッケージの場合、メンテナが明示的にdeprecated化しないまま単に更新が止まっている状態がある。この場合、脆弱性が見つかってもCVEとして報告されず、修正版も出ないまま放置されるリスクがあるが、deprecated検知（上記）・CVE/KEV検知のいずれにも引っかからない。

npm registryの各パッケージレスポンス（`GET /{name}`）は`time.modified`（そのパッケージの最新バージョンが公開された日時）を持つ。これを見て、直近2年間（既定値）新バージョンが一度も公開されていないパッケージを機械的に検知する（`scripts/dependency-staleness-info.js`）。現行バージョン（旧バージョン）のみを対象にする（維持リスクの判定に使うため）。

これは、メンテナによる明示的な意思表示ではなく単に更新が無いという事実のみであり、deprecated検知より弱い信号として扱う。このため、維持リスクへの昇格は**low→mediumのみ**に限定する（下記「維持リスク判定マトリクス」参照）。放置の事実はあっても脆弱性の深刻度自体は不明なため、highへの昇格はCVE/KEV・deprecated検知のみを根拠とする既存設計を維持する。

`dependency-update-info.js`の`diffPackageLocks()`は、各変更に`production`フィールド（`!lockEntry.dev`）を付与する。放置検知・Scorecard確認は`production: false`（devDependency経由のみで到達し、本番コードに含まれないパッケージ）を対象外にする（issue #1156）。ビルド・テスト・リリース作業にのみ使うパッケージが古くなっていても実害が無く、対象に含めると本番コードの依存（`dependencies`経由）が埋もれるためである。CVE/KEV検知（既知の脆弱性）は`production`フィールドの影響を受けず、direct/transitiveを問わず全件を対象とする従来の挙動を維持する。

## OpenSSF Scorecardによる質的評価（[#1077](https://github.com/bamiyanapp/dev-standards/issues/1077)）

放置検知（上記）は「更新が止まっているか」という一次シグナルのみを見る。コントリビューター数・CI/テストの有無・ブランチ保護設定等、パッケージの質的なメンテナンス状態まで含めた評価には、[OpenSSF Scorecard](https://github.com/ossf/scorecard)のスコアを使う。

scorecard CLIを自前で実行する方式ではなく、認証不要の公開データセットAPIを使う。APIのURLは`https://api.securityscorecards.dev/projects/github.com/{owner}/{repo}`である。npm registryの`repository`フィールドからGitHubのowner/repoを特定する。これにより、Scorecardスコア（10点満点）を取得する（`scripts/dependency-scorecard-info.js`）。GitHub以外（GitLab等）のパッケージ、Scorecard未評価のプロジェクトは対象外とする。これらは判定不能として「不明」扱いし、昇格の根拠にしない。

スコアが閾値未満（既定3点、OpenSSF Scorecardの一般的な「懸念あり」水準）の場合は、放置検知と同様に扱う。すなわち、維持リスクへの昇格は**low→mediumのみ**に限定する。これは、質的評価が既知のCVE/KEV・deprecated検知と同じ確度を持たないためである。

## Risk Summaryコメントでの常時表示（[#1086](https://github.com/bamiyanapp/dev-standards/issues/1086)）

放置検知・Scorecard確認は、閾値に該当した場合のみ`classifyStaleRisk()`の`reasons`（維持リスクの理由欄）に出力される。該当が無い場合は何も表示されず、実際の依存更新PRでこれらのチェックが動作したかどうかが、コメントを見ても分からない。

このため、`dependency-staleness-info.js`・`dependency-scorecard-info.js`は、閾値に該当したパッケージのみでなく全パッケージを対象にする。チェック対象になった全パッケージの実測値（`ageDays`・`score`）と判定結果（`flagged`）を返す。`dependency-stale-risk-classifier.js`は`flagged`なエントリのみを維持リスク昇格の根拠にする。

一方、`dependency-maintenance-summary.js`は全件をそのまま列挙しない（issue #1152）。これはRisk Summaryコメントへ「### メンテナンス状態（放置検知・Scorecard確認）」セクションを追記する関数である。対象パッケージ数が多い依存更新PR（実例: karuta#1860、273件）では、ほぼ全件が「問題なし」のまま延々と表示されてしまう。この結果、本来注目すべき該当行が埋もれる問題があった。

このため`flagged: true`の該当行が1件も無い場合は、「N件を確認し、該当はありませんでした」という件数のみの要約1行に留める。該当がある場合は、該当行のみを問題が大きい順（放置検知は経過日数の降順、Scorecardはスコアの昇順）で列挙する。チェックが実際に動いたことを示す（issue #1086の目的）という点は、件数のみの要約でも引き続き満たされる。

## 適用リスク

このPRを適用する場合のLow/Medium/High判定。Highへ到達した理由がCVE/KEV残存のみかどうかを示す`vulnerability_only_high`も合わせて出力する（[#700](https://github.com/bamiyanapp/dev-standards/issues/700)）。新バージョンのdeprecated検知（上記）はreasonにのみ反映され、Highへの昇格には使わない。

### 適用リスク判定マトリクス（`classifyRisk()`）

既定値は`low`。以下の条件に当てはまるたびに`escalate()`で段階的に昇格し（down-gradeしない）、最終的に最も高い段階が結果になる。

| 条件 | 昇格先 | 補足 |
|---|---|---|
| major update、またはバージョン比較不能な更新（ダウングレード等）を含む | 🔴 High | `update type`が`other`の場合も含む。ただし変更が全てdevDependency（`production: false`、下記参照）の場合は昇格しない（[#1351](https://github.com/bamiyanapp/dev-standards/issues/1351)） |
| Critical/High severityのCVEが残っている | 🔴 High | |
| KEV（Known Exploited Vulnerability）に該当する | 🔴 High | |
| 既知flakyパターンで説明できないCI失敗がある | 🔴 High | |
| 新規install scriptを持つようになったパッケージがある | 🔴 High | Supply Chainチェック。異常検知は確実にHighへ（[#648](https://github.com/bamiyanapp/dev-standards/issues/648)） |
| メンテナ（公開者）が変化したパッケージがある | 🔴 High | Supply Chainチェック |
| CVE/CVSS/EPSS/KEV情報の取得に失敗した（不明） | 🟡 Medium | 「不明」を安全側＝Medium以上として扱う |
| dev-standards自体の更新で、既知の参照側リポジトリ（ファンアウト）が1件以上ある | 🟡 Medium | |
| 既知flakyパターンに該当するCI失敗がある（説明可能な失敗のみ） | 🟡 Medium | |
| 変更された直接依存が重要パス（宣言済み）からimportされている（ブラスト半径） | 🟡 Mediumへキャップ（lowのみ変化、medium/highは変化なし） | ブラスト半径単独ではHighまで昇格しない。重要パス未宣言時は常にfalseで影響なし（[#689](https://github.com/bamiyanapp/dev-standards/issues/689)、[#1040](https://github.com/bamiyanapp/dev-standards/issues/1040)） |
| 上記いずれにも該当しない | 🟢 Low | |

`vulnerability_only_high`は、最終判定がHighかつmajor update・説明不能なCI失敗・Supply Chain異常のいずれにも該当しない場合に限り`true`になる。すなわち、CVE/KEVの残存のみが理由の場合である（ブラスト半径はMedium止まりのためHigh到達の理由にはならない）。

### devDependency（lint/test/buildツール等）のmajor updateの扱い（[#1351](https://github.com/bamiyanapp/dev-standards/issues/1351)）

karuta#2136（`stylelint` 17→18）・karuta#2138（`eslint-plugin-import-x`のrangeダウングレード扱い）を考える。いずれもmajor update・バージョン比較不能な更新を理由にHigh判定・自動クローズされた。実際にはテスト結果が全てsuccessだった。CIが通ること自体で安全性を確認できていた。breaking changeの影響は主にビルドエラー・lintエラーとしてCIに現れる。このため、production依存のmajor updateとは危険度の性質が異なる。

このため、`dependency-update-info.js`の`changes`（`production`フィールド付き、「update type・直接/間接判定」参照）を使う。major update・バージョン比較不能な更新に該当する変更を考える。これが**全て**`production: false`（devDependency経由のみで到達し、本番コードに含まれないパッケージ）の場合は、この理由によるHighへの昇格は行わない。production依存の変更が1件でも混在する場合は、安全側に倒して従来通りHighのままとする。

本緩和の対象はmajor update判定のみである。CVE/KEV・Supply Chainチェック（install script異常・メンテナ変化）等、他のエスカレーション条件はdevDependencyであっても引き続きそのまま適用される。`classifyRisk()`が`changes`を受け取らない（`null`）場合を考える。既存の呼び出し元との後方互換性のため、この場合は従来通り`updateSummary`のみで判定する。

以前は直接依存の更新件数が閾値（既定2件）以上の場合も「変更の複雑さ」を理由にMediumへ昇格させていたが、この条件は削除した（issue #1159）。判定結果マトリクス上、適用リスクLow/Medium行はいずれも維持リスクを問わず常に「自動適用」である。このため、この条件はマージを止める実効性を持たなかった。件数自体は破壊的変更・脆弱性・サプライチェーン異常のいずれとも相関しない。また`lockFileMaintenance`等の正常な運用でも頻繁に発生する。このため、本来注目すべき理由（major update・CVE/KEV等）をreason欄で埋もれさせるノイズになっていた。

## 維持リスク

このPRを適用せず現行バージョンに留まる場合のLow/Medium/High判定（更新前バージョンのCVE/KEVを見る、[#690](https://github.com/bamiyanapp/dev-standards/issues/690)）。業務影響度に該当する場合はlowからmediumへ1段階昇格する。維持リスクのhighへの昇格は既知のCVE/KEV、または旧バージョンのdeprecated検知（上記、[#945](https://github.com/bamiyanapp/dev-standards/issues/945)）のみを根拠とする設計のため、ブラスト半径単独ではhighへ昇格しない（[#701](https://github.com/bamiyanapp/dev-standards/issues/701)）。

### 維持リスク判定マトリクス（`classifyStaleRisk()`）

既定値は`low`。`classifyRisk()`とは異なり、情報不明時は安全側（＝自動マージ対象を広げない方向）として`low`へフォールバックする点に注意する。

| 条件 | 昇格先 | 補足 |
|---|---|---|
| 現行バージョンの脆弱性情報の取得に失敗した（不明） | 昇格なし（lowのまま） | `classifyRisk()`とは逆方向の安全側。「不明だから自動マージ対象を広げる」を避ける |
| 現行バージョンにKEVに該当する脆弱性がある | 🔴 High | |
| 現行バージョンにCritical/High severityのCVEが残っている（KEVに該当しない場合のみ） | 🟡 Medium | KEVがある場合はHigh判定が優先され、この行は評価されない |
| 現行バージョン（更新前）がnpm registry上でdeprecatedである | 🔴 High | サポート終了により今後の脆弱性修正が期待できないため（[#945](https://github.com/bamiyanapp/dev-standards/issues/945)） |
| 現行バージョンが直近2年間（既定値）新バージョンを公開していない（放置検知） | 🟡 Mediumへキャップ（lowのみ変化） | deprecated検知より弱い信号のためhighへは昇格しない（[#1076](https://github.com/bamiyanapp/dev-standards/issues/1076)）。既にMedium/Highならreasonのみ追記 |
| 現行バージョンのOpenSSF Scorecardスコアが3点未満（既定値） | 🟡 Mediumへキャップ（lowのみ変化） | 質的評価のためhighへは昇格しない（[#1077](https://github.com/bamiyanapp/dev-standards/issues/1077)）。既にMedium/Highならreasonのみ追記 |
| 変更された直接依存が重要パス（宣言済み）からimportされている（ブラスト半径） | 🟡 Mediumへキャップ（lowのみ変化） | medium→highへの昇格は行わない（[#701](https://github.com/bamiyanapp/dev-standards/issues/701)）。既にMedium/Highならreasonのみ追記 |
| 上記いずれにも該当しない | 🟢 Low | |

## 判定結果マトリクス（適用リスク×維持リスク）

以下の節で説明する個別のロジックを、最終結果の一覧として整理したもの。

| 適用リスク（行）↓ ／ 維持リスク（列）→ | 🟢 Low | 🟡 Medium | 🔴 High |
|---|---|---|---|
| **🟢 Low** | 自動適用 | 自動適用 | 自動適用 |
| **🟡 Medium** | 自動適用 | 自動適用 | 自動適用 |
| **🔴 High** | スキップ\*1 | 人が判定\*2 | 自動適用\*3 または 人が判定\*2 |

\*1 自動クローズ。bot作成PRのみ対象（「適用リスクHigh・維持リスクLowのPRの自動クローズ」参照）。人間作成PRは対象外で、通常のCI判定に委ねる。
\*2 自動マージ停止。「新旧どちらも選べない」ケース（major update・CI失敗・supply chain異常が理由のHigh）で、人間の判断を待つ。
\*3 `vulnerability_only_high`（Highの理由がCVE/KEV残存のみであること）の場合のみ。放置の方が危険なため、依存リスク判定では止めない。ただし、`risk: high`ラベルにより、`merge` jobは人の確認を残す（「merge gateとの連携」参照）。

適用リスクLow/Medium行が常に「自動適用」なのは、本仕組みが適用リスクHighの場合のみ介入する設計のため。

## merge gateとの連携（`enable_dependency_risk_gating`）

適用リスク（risk_level、Low/Medium/High）がhighのPRでは`merge` jobによる自動マージを行わない。この仕様は[bamiyanapp/dev-standards#647](https://github.com/bamiyanapp/dev-standards/issues/647)「Phase 2」Task 3による。対象をHighのみへ縮小した経緯は[#685](https://github.com/bamiyanapp/dev-standards/issues/685)を参照。

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A{適用リスク} -->|Low/Medium、または未生成| Z[従来どおりのCI条件のみで判定]
    A -->|High| B{vulnerability_only_high<br/>かつ維持リスクHigh?}
    B -->|Yes: CVE/KEV残存のみが理由で<br/>放置の方が危険| C[自動マージを止めない]
    B -->|No: major update・CI失敗・<br/>supply chain異常が理由| D[自動マージを止める]
```

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![merge gate判定フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/dependency-risk-judgment-renovate-logic-4.png?beb71737bdbeb49528789ad5abe978120c826f13)

- `vulnerability_only_high`による救済は、放置（維持リスクHigh）の方が危険な場合に限る（[#690](https://github.com/bamiyanapp/dev-standards/issues/690)）。新旧どちらを選ぶかという比較が成り立たないmajor update・CI失敗・supply chain異常が理由のHighは対象外（[#700](https://github.com/bamiyanapp/dev-standards/issues/700)）。ブラスト半径はMedium止まりのためHighの理由にはならない（[#1040](https://github.com/bamiyanapp/dev-standards/issues/1040)）
- 上の救済に当たるPRにも、`risk: high`ラベルは付く。そのため、[自動マージ方針](repository-security-settings.md#自動マージ方針)が、`merge` jobの自動マージを止め、人の確認を残す（[#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)）
- `enable_dependency_risk_summary`が`false`の場合はrisk_level・stale_risk_level自体が生成されないため、常に従来どおりの動作になる

## 適用リスクHigh・維持リスクLowのPRの自動クローズ（`enable_dependency_risk_auto_close`）

適用リスクHigh・維持リスクLow（このPRを適用するのは危険だが、適用せず現行バージョンに留まるのは安全）の組み合わせを考える。この場合、人間が確認するまでもなく「適用しない」が明確な結論である（[#746](https://github.com/bamiyanapp/dev-standards/issues/746)）。`enable_dependency_risk_auto_close`が`true`の場合、この組み合わせを検知したPRへ理由をコメントした上で自動的にクローズする（マージはしない）。

- 誤って人間作成のPRを自動クローズしてしまう事故を避けるため、PR作成者がbotアカウント（GitHub APIの`user.type === 'Bot'`、Renovate等）の場合のみ対象とする
- 判定が誤っていると思われる場合は、クローズされたPRを再オープンすれば従来どおり扱われる（再クローズする仕組みは無い）
- 本機能は`enable_dependency_risk_gating`（merge gateとの連携）とは独立している。gatingを無効化していても、auto_closeが有効であればこの組み合わせのPRはクローズされる

## プロダクト側（karuta等）での利用（issue #746 Phase 2b）

`chore(deps): update bamiyanapp/dev-standards action to vX.Y.Z`等、dev-standards自身への参照を更新するPRを考える。このPRでは`dependency-risk-summary` jobが`scripts/dependency-risk-history-lookup.js`を実行する。これはdev-standards自身が[`dependency-risk-judgment-periodic-scans.md`](dependency-risk-judgment-periodic-scans.md)で生成する判定履歴を読み出す側の処理である。

- このスクリプトは新ref（タグ）時点の`docs/generated/dependency-risk-history.json`を`raw.githubusercontent.com`経由で取得する
- 旧refより新しくかつ新ref以下のバージョン（複数バージョンを一度に飛び越える更新PRも含む）に該当する履歴エントリを絞り込む
- 絞り込んだ結果をRisk Summaryコメントへ「dev-standards側で既に評価済みのRisk」セクションとして追記する。dev-standards自身が自らのリリース時点で下した判定結果を、プロダクト側でゼロから再評価する重複作業を避けるのが目的
- ネットワーク呼び出しを伴うため、このステップは`continue-on-error`にしている。履歴ファイルが存在しない場合（本機能導入前の古いタグ等）や取得に失敗した場合は、セクション自体を省略する安全側の動作とする
- dev-standards自身への参照更新を含まないPRでは、このステップは何も出力しない
