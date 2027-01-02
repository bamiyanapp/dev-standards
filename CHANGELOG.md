# [2.324.0](https://github.com/bamiyanapp/dev-standards/compare/v2.323.0...v2.324.0) (2027-01-02)


### Features

* **ci:** ラベル照合で、正に無い名前のラベルを余分として出す ([#2852](https://github.com/bamiyanapp/dev-standards/issues/2852)) ([0178b40](https://github.com/bamiyanapp/dev-standards/commit/0178b40b86546fbef734dc96a31c76372e4421b7))

# [2.323.0](https://github.com/bamiyanapp/dev-standards/compare/v2.322.2...v2.323.0) (2027-01-02)


### Features

* **ci:** コミット種別とリリースの対応を表にし、食い違いを知らせる ([cb2e021](https://github.com/bamiyanapp/dev-standards/commit/cb2e0217a78d370814d775357f1f2cc45d9f5bf6)), closes [#2575](https://github.com/bamiyanapp/dev-standards/issues/2575)

## [2.322.2](https://github.com/bamiyanapp/dev-standards/compare/v2.322.1...v2.322.2) (2027-01-02)


### Bug Fixes

* **ci:** DynamoDB Localのイメージ取得を再試行する ([917b2f0](https://github.com/bamiyanapp/dev-standards/commit/917b2f066bc2a0c8d75c8e5a8dd9e43d0a9d610e)), closes [#2554](https://github.com/bamiyanapp/dev-standards/issues/2554)

## [2.322.1](https://github.com/bamiyanapp/dev-standards/compare/v2.322.0...v2.322.1) (2027-01-02)


### Bug Fixes

* **ci:** claude-resumeの権限の判定を、再利用workflowの中へ移す ([95f1880](https://github.com/bamiyanapp/dev-standards/commit/95f188097af5684ef183d4fe02aeed14c159a7d8)), closes [toio-Racing-Lab#655](https://github.com/toio-Racing-Lab/issues/655) [#2794](https://github.com/bamiyanapp/dev-standards/issues/2794)

# [2.322.0](https://github.com/bamiyanapp/dev-standards/compare/v2.321.4...v2.322.0) (2027-01-02)


### Features

* **site:** ハブのアプリ一覧に、リンク共有（URLのコピーとQRコードの表示）を足す ([#2837](https://github.com/bamiyanapp/dev-standards/issues/2837)) ([685e981](https://github.com/bamiyanapp/dev-standards/commit/685e981b236d4c6f281b1cd5609102704d6d1263)), closes [#2594](https://github.com/bamiyanapp/dev-standards/issues/2594)

## [2.321.4](https://github.com/bamiyanapp/dev-standards/compare/v2.321.3...v2.321.4) (2027-01-02)


### Bug Fixes

* **site:** ハブの共有用画像のURLに、画像の中身のハッシュを付ける ([#2827](https://github.com/bamiyanapp/dev-standards/issues/2827)) ([4deb486](https://github.com/bamiyanapp/dev-standards/commit/4deb4860f218942674c7d97fe334a283ff3453ee)), closes [#2785](https://github.com/bamiyanapp/dev-standards/issues/2785)

## [2.321.3](https://github.com/bamiyanapp/dev-standards/compare/v2.321.2...v2.321.3) (2027-01-02)


### Bug Fixes

* **ci:** カバレッジの「想定外のパス」の許可を、呼び出し側から渡せるようにする ([c68dffb](https://github.com/bamiyanapp/dev-standards/commit/c68dffbcc5798823698a62f8dd62900adeac6491)), closes [#2813](https://github.com/bamiyanapp/dev-standards/issues/2813) [#2702](https://github.com/bamiyanapp/dev-standards/issues/2702)

## [2.321.2](https://github.com/bamiyanapp/dev-standards/compare/v2.321.1...v2.321.2) (2027-01-01)


### Bug Fixes

* **ci:** needs-human へ移す前の理由コメントを必須にし、決定節を優先する ([#2609](https://github.com/bamiyanapp/dev-standards/issues/2609)) ([df1bfd1](https://github.com/bamiyanapp/dev-standards/commit/df1bfd18bbb2280de216cbecc0a8ced2b588ac79))
* **ci:** カバレッジの「想定外のパス」警告を、src/を持たない構成で消せるようにする（workflowはパッチで残す） ([25ca285](https://github.com/bamiyanapp/dev-standards/commit/25ca2852d845aca3f6314df8469392bb322a0a2a)), closes [#2702](https://github.com/bamiyanapp/dev-standards/issues/2702)
* **ci:** 作業中の印の外し忘れをrepickで直し、1日の件数は自動着手のものだけを数える ([f785bd9](https://github.com/bamiyanapp/dev-standards/commit/f785bd979163bd3283f279207a1b0c05127ac99c)), closes [#2816](https://github.com/bamiyanapp/dev-standards/issues/2816) [#2704](https://github.com/bamiyanapp/dev-standards/issues/2704)
* **ci:** 着手とCI失敗修正で、基盤の失敗の原因（ping）を調べ、停止の記録へ渡す ([39679e3](https://github.com/bamiyanapp/dev-standards/commit/39679e35dcb5c6249d137855eb4da0ccb92add27)), closes [#2815](https://github.com/bamiyanapp/dev-standards/issues/2815) [#2662](https://github.com/bamiyanapp/dev-standards/issues/2662)

## [2.321.1](https://github.com/bamiyanapp/dev-standards/compare/v2.321.0...v2.321.1) (2027-01-01)


### Bug Fixes

* **ai-ops:** 作業中の印の外し忘れを自動で直し、1日の件数は自動着手のものだけを数える ([#2816](https://github.com/bamiyanapp/dev-standards/issues/2816)) ([c47bd00](https://github.com/bamiyanapp/dev-standards/commit/c47bd00b89e8c50f0d6476db80edf2c958fc63f1)), closes [#2704](https://github.com/bamiyanapp/dev-standards/issues/2704)

# [2.321.0](https://github.com/bamiyanapp/dev-standards/compare/v2.320.2...v2.321.0) (2027-01-01)


### Features

* **claude-batch:** 基盤の失敗の原因を、pingで調べて、停止の記録と失敗のコメントに書く ([#2815](https://github.com/bamiyanapp/dev-standards/issues/2815)) ([b6f5d77](https://github.com/bamiyanapp/dev-standards/commit/b6f5d77109216dfbdca6d2d708d03b38f7031a60)), closes [#2662](https://github.com/bamiyanapp/dev-standards/issues/2662)

## [2.320.2](https://github.com/bamiyanapp/dev-standards/compare/v2.320.1...v2.320.2) (2027-01-01)


### Bug Fixes

* **shared/lambda:** llmClientの回数を、LLMを呼ぶ前に、条件付きの加算で数える ([#2810](https://github.com/bamiyanapp/dev-standards/issues/2810)) ([c0de36a](https://github.com/bamiyanapp/dev-standards/commit/c0de36ae3e088c8449fc9cb29d88c22fa436c4f0)), closes [#2678](https://github.com/bamiyanapp/dev-standards/issues/2678)

## [2.320.1](https://github.com/bamiyanapp/dev-standards/compare/v2.320.0...v2.320.1) (2027-01-01)


### Bug Fixes

* **shared/api:** apiClientのtimeoutMsを、本文の読み取りまで効かせる ([#2809](https://github.com/bamiyanapp/dev-standards/issues/2809)) ([87424a1](https://github.com/bamiyanapp/dev-standards/commit/87424a1df10a2b35182fa60c8af0950895df1a1d)), closes [#2687](https://github.com/bamiyanapp/dev-standards/issues/2687)

# [2.320.0](https://github.com/bamiyanapp/dev-standards/compare/v2.319.1...v2.320.0) (2027-01-01)


### Bug Fixes

* **ci:** 手で付けたrisk: highラベルを、依存リスク判定が外さないようにする ([#2633](https://github.com/bamiyanapp/dev-standards/issues/2633)) ([#2795](https://github.com/bamiyanapp/dev-standards/issues/2795)) ([c3472d4](https://github.com/bamiyanapp/dev-standards/commit/c3472d48d134ca4f204d9e6e7dcbcdbbfcf98980))
* **renovate:** 引用符付き・.yamlのself_refも1つのPRに束ね、参照側の移行手順を文書化する ([#2775](https://github.com/bamiyanapp/dev-standards/issues/2775)) ([9b5744b](https://github.com/bamiyanapp/dev-standards/commit/9b5744be09972c4c46787a54673388ab46aec364)), closes [#1674](https://github.com/bamiyanapp/dev-standards/issues/1674)


### Features

* **skills:** 協業の完了報告に、着手フラグ別の件数表とゴール判定を付ける ([#2601](https://github.com/bamiyanapp/dev-standards/issues/2601)) ([#2806](https://github.com/bamiyanapp/dev-standards/issues/2806)) ([609e9ae](https://github.com/bamiyanapp/dev-standards/commit/609e9aed5a1e37559e0d419516d77d16808c1bfa))

## [2.319.1](https://github.com/bamiyanapp/dev-standards/compare/v2.319.0...v2.319.1) (2027-01-01)

# [2.319.0](https://github.com/bamiyanapp/dev-standards/compare/v2.318.0...v2.319.0) (2027-01-01)


### Features

* **shared:** fetch直接使用の警告に例外の書き方を示し、テストと文書を足す（[#2248](https://github.com/bamiyanapp/dev-standards/issues/2248)） ([#2797](https://github.com/bamiyanapp/dev-standards/issues/2797)) ([65b9a52](https://github.com/bamiyanapp/dev-standards/commit/65b9a52279d4bd90dea6b044401362a91b482362))

# [2.318.0](https://github.com/bamiyanapp/dev-standards/compare/v2.317.0...v2.318.0) (2027-01-01)


### Features

* **intro:** 公開アプリ全件の、インセプションデッキの有無を一覧にする ([#2791](https://github.com/bamiyanapp/dev-standards/issues/2791)) ([9d657c7](https://github.com/bamiyanapp/dev-standards/commit/9d657c7052712e96eb1faf612f5fe25e6fa0db95)), closes [#2790](https://github.com/bamiyanapp/dev-standards/issues/2790) [#2274](https://github.com/bamiyanapp/dev-standards/issues/2274)

# [2.317.0](https://github.com/bamiyanapp/dev-standards/compare/v2.316.2...v2.317.0) (2027-01-01)


### Features

* **shared:** センサー値の有限性ガードと角度差の正規化を共通ユーティリティにする ([#2745](https://github.com/bamiyanapp/dev-standards/issues/2745)) ([d129b8d](https://github.com/bamiyanapp/dev-standards/commit/d129b8da54d14b20941d4ec12b9453aaf84a1242)), closes [#2615](https://github.com/bamiyanapp/dev-standards/issues/2615)

## [2.316.2](https://github.com/bamiyanapp/dev-standards/compare/v2.316.1...v2.316.2) (2027-01-01)


### Bug Fixes

* **audit:** 分類フォルダの中の仕様・構成の文書も、プロダクトのドキュメントとして判定する ([#2739](https://github.com/bamiyanapp/dev-standards/issues/2739)) ([42ce8c8](https://github.com/bamiyanapp/dev-standards/commit/42ce8c80eee9c9914d14652b3315c017c90a424e)), closes [#2555](https://github.com/bamiyanapp/dev-standards/issues/2555)

## [2.316.1](https://github.com/bamiyanapp/dev-standards/compare/v2.316.0...v2.316.1) (2027-01-01)


### Bug Fixes

* **shared:** 共有フックを1ファイルで完結させ、symlink取り込みのlint失敗を直す ([#2730](https://github.com/bamiyanapp/dev-standards/issues/2730)) ([ffce032](https://github.com/bamiyanapp/dev-standards/commit/ffce032e315a06223119592b2ae93d1854e114a8)), closes [#2729](https://github.com/bamiyanapp/dev-standards/issues/2729)

# [2.316.0](https://github.com/bamiyanapp/dev-standards/compare/v2.315.5...v2.316.0) (2027-01-01)


### Features

* **ai-ops:** 承認済みの変更範囲の内側なら、影響の大きい変更も自動マージする ([d521b29](https://github.com/bamiyanapp/dev-standards/commit/d521b29ad9767baedccb814caa63502eeb1a24cf)), closes [#2726](https://github.com/bamiyanapp/dev-standards/issues/2726)

## [2.315.5](https://github.com/bamiyanapp/dev-standards/compare/v2.315.4...v2.315.5) (2027-01-01)


### Bug Fixes

* **claude-batch:** workflowをパッチで残すPRは、Closesではなく、Refsを書くよう指示する ([e37f31a](https://github.com/bamiyanapp/dev-standards/commit/e37f31a0916e13b619ae5d607184e69724d2abe9)), closes [#2721](https://github.com/bamiyanapp/dev-standards/issues/2721)

## [2.315.4](https://github.com/bamiyanapp/dev-standards/compare/v2.315.3...v2.315.4) (2027-01-01)


### Bug Fixes

* **shared:** useSessionStorageStateの書き込み失敗で、画面を止めない ([#2722](https://github.com/bamiyanapp/dev-standards/issues/2722)) ([eb3f376](https://github.com/bamiyanapp/dev-standards/commit/eb3f376aa8c0d96d0f837a8cd6a04897d94566b0)), closes [#2720](https://github.com/bamiyanapp/dev-standards/issues/2720)

## [2.315.3](https://github.com/bamiyanapp/dev-standards/compare/v2.315.2...v2.315.3) (2027-01-01)


### Bug Fixes

* **docs-site:** AIエージェント運用の章の重複を解消し、ページ構成を見直す ([#2717](https://github.com/bamiyanapp/dev-standards/issues/2717)) ([9723ae6](https://github.com/bamiyanapp/dev-standards/commit/9723ae66aff49636a756003988444fc107359ca5)), closes [#2642](https://github.com/bamiyanapp/dev-standards/issues/2642)

## [2.315.2](https://github.com/bamiyanapp/dev-standards/compare/v2.315.1...v2.315.2) (2027-01-01)


### Bug Fixes

* **ai-ops:** 自動着手以外のエージェントは auto-running を付けない決まりを足す ([#2712](https://github.com/bamiyanapp/dev-standards/issues/2712)) ([c2e4f11](https://github.com/bamiyanapp/dev-standards/commit/c2e4f11dc107a482295512516da6242fefacab00))

## [2.315.1](https://github.com/bamiyanapp/dev-standards/compare/v2.315.0...v2.315.1) (2027-01-01)

# [2.315.0](https://github.com/bamiyanapp/dev-standards/compare/v2.314.3...v2.315.0) (2027-01-01)


### Features

* **ai-ops:** 着手の実行記録に、ツール別のターン数（探索の割合）を出す ([#2706](https://github.com/bamiyanapp/dev-standards/issues/2706)) ([#2707](https://github.com/bamiyanapp/dev-standards/issues/2707)) ([17664fc](https://github.com/bamiyanapp/dev-standards/commit/17664fcb0680d39aa7404d6d501b49d81209a8d8)), closes [#2700](https://github.com/bamiyanapp/dev-standards/issues/2700)

## [2.314.3](https://github.com/bamiyanapp/dev-standards/compare/v2.314.2...v2.314.3) (2027-01-01)

## [2.314.2](https://github.com/bamiyanapp/dev-standards/compare/v2.314.1...v2.314.2) (2027-01-01)


### Bug Fixes

* **ai-ops:** 軽量LLMのPR前に重複追加と無関係な変更を機械的に弾く ([#2684](https://github.com/bamiyanapp/dev-standards/issues/2684)) ([#2696](https://github.com/bamiyanapp/dev-standards/issues/2696)) ([db326c9](https://github.com/bamiyanapp/dev-standards/commit/db326c937276d0d8fb88d843b2d767919f2f0c64))

## [2.314.1](https://github.com/bamiyanapp/dev-standards/compare/v2.314.0...v2.314.1) (2027-01-01)


### Bug Fixes

* **ai-ops:** 軽量LLMの出力予算と打ち切り・時間切れの分離記録を入れる ([#2682](https://github.com/bamiyanapp/dev-standards/issues/2682)) ([#2691](https://github.com/bamiyanapp/dev-standards/issues/2691)) ([c38ea2a](https://github.com/bamiyanapp/dev-standards/commit/c38ea2a3593685c5e7105f813f0fb19a6e546c22))

# [2.314.0](https://github.com/bamiyanapp/dev-standards/compare/v2.313.0...v2.314.0) (2027-01-01)


### Features

* **ai-ops:** 軽量LLMの台帳に純削減量を記録し、実測と推定を分けて集計する ([#2681](https://github.com/bamiyanapp/dev-standards/issues/2681)) ([#2690](https://github.com/bamiyanapp/dev-standards/issues/2690)) ([5669f1b](https://github.com/bamiyanapp/dev-standards/commit/5669f1b7ea02b408cddd16a0b78b0ffe080c4ba2))

# [2.313.0](https://github.com/bamiyanapp/dev-standards/compare/v2.312.4...v2.313.0) (2027-01-01)


### Features

* **ai-ops:** 軽量LLMへ回せる候補を毎日洗い出して、理由つきの一覧を出す ([#2686](https://github.com/bamiyanapp/dev-standards/issues/2686)) ([3921ff1](https://github.com/bamiyanapp/dev-standards/commit/3921ff1d37204529be18fad3488c06bc94424a9b))

## [2.312.4](https://github.com/bamiyanapp/dev-standards/compare/v2.312.3...v2.312.4) (2026-12-31)


### Bug Fixes

* **ci:** ESLint必須ルール検査をルートpackage構成でも実行できるようにする保留パッチを追加する ([#2675](https://github.com/bamiyanapp/dev-standards/issues/2675)) ([#2676](https://github.com/bamiyanapp/dev-standards/issues/2676)) ([9707883](https://github.com/bamiyanapp/dev-standards/commit/97078838279f29e842e79042ec3298b207ba0db0))

## [2.312.3](https://github.com/bamiyanapp/dev-standards/compare/v2.312.2...v2.312.3) (2026-12-31)


### Bug Fixes

* **ci:** ESLint検査の対象確認で、ルートのロックファイルも対象にする ([808785d](https://github.com/bamiyanapp/dev-standards/commit/808785d0d3dd098da31c9b218f6aa6d49397f68e)), closes [#2666](https://github.com/bamiyanapp/dev-standards/issues/2666)

## [2.312.2](https://github.com/bamiyanapp/dev-standards/compare/v2.312.1...v2.312.2) (2026-12-31)


### Bug Fixes

* **release:** ciの変更でも、パッチ版を切る ([e2b1759](https://github.com/bamiyanapp/dev-standards/commit/e2b1759a8be5076a279816e1247500702a7f1ec0)), closes [#2663](https://github.com/bamiyanapp/dev-standards/issues/2663)

## [2.312.1](https://github.com/bamiyanapp/dev-standards/compare/v2.312.0...v2.312.1) (2026-12-31)


### Bug Fixes

* **skills:** operation-modesの相対リンクを絶対URLに直し、再発を防ぐテストを足す ([bd2fb02](https://github.com/bamiyanapp/dev-standards/commit/bd2fb02dc522f34826d34f0c5c8def51fe3e1639)), closes [#2607](https://github.com/bamiyanapp/dev-standards/issues/2607)

# [2.312.0](https://github.com/bamiyanapp/dev-standards/compare/v2.311.0...v2.312.0) (2026-12-30)


### Features

* **site:** youtube-radarをアプリ一覧へ追加する（[#2590](https://github.com/bamiyanapp/dev-standards/issues/2590)） ([#2599](https://github.com/bamiyanapp/dev-standards/issues/2599)) ([4c4a2b6](https://github.com/bamiyanapp/dev-standards/commit/4c4a2b636185335a0338f8e1085f2b1f1bf25e07)), closes [#2206](https://github.com/bamiyanapp/dev-standards/issues/2206)

# [2.311.0](https://github.com/bamiyanapp/dev-standards/compare/v2.310.0...v2.311.0) (2026-12-30)


### Features

* **site:** add share image and OGP tags to the hub page ([#2592](https://github.com/bamiyanapp/dev-standards/issues/2592)) ([ea032d4](https://github.com/bamiyanapp/dev-standards/commit/ea032d47c1132f8d551e2f55e312ba89b442a783)), closes [#2588](https://github.com/bamiyanapp/dev-standards/issues/2588)

# [2.310.0](https://github.com/bamiyanapp/dev-standards/compare/v2.309.1...v2.310.0) (2026-12-30)


### Features

* **site:** Kids-gameとAutoPaletteをアプリ一覧へ追加する（[#2206](https://github.com/bamiyanapp/dev-standards/issues/2206)） ([#2589](https://github.com/bamiyanapp/dev-standards/issues/2589)) ([0677cc2](https://github.com/bamiyanapp/dev-standards/commit/0677cc27928c81a152793169df9f18ae804f2eeb))

## [2.309.1](https://github.com/bamiyanapp/dev-standards/compare/v2.309.0...v2.309.1) (2026-12-29)


### Bug Fixes

* **pr-watch:** 取得対象に pr-watch-log.js を足し、同じ漏れを防ぐテストを足す ([81bde93](https://github.com/bamiyanapp/dev-standards/commit/81bde93fe7875c5a1ba7cf306a692b3c7e4345c5)), closes [#2544](https://github.com/bamiyanapp/dev-standards/issues/2544) [#2562](https://github.com/bamiyanapp/dev-standards/issues/2562)

# [2.309.0](https://github.com/bamiyanapp/dev-standards/compare/v2.308.0...v2.309.0) (2026-12-29)


### Features

* **pr-watch:** 失敗ログに出たパスから、関係しそうなファイルの候補を、ルールだけで挙げて渡す ([#2557](https://github.com/bamiyanapp/dev-standards/issues/2557)) ([cb02b30](https://github.com/bamiyanapp/dev-standards/commit/cb02b302d1d72bec18d2ac5b9145ea0589173563)), closes [#2553](https://github.com/bamiyanapp/dev-standards/issues/2553)

# [2.308.0](https://github.com/bamiyanapp/dev-standards/compare/v2.307.0...v2.308.0) (2026-12-29)


### Features

* **ai:** 運転モードを3つにそろえ、着手の順序を更新日時が新しい順にする ([36cc143](https://github.com/bamiyanapp/dev-standards/commit/36cc1430efa339019d45403298dd5e651dae16d4)), closes [#2539](https://github.com/bamiyanapp/dev-standards/issues/2539)

# [2.307.0](https://github.com/bamiyanapp/dev-standards/compare/v2.306.0...v2.307.0) (2026-12-28)


### Features

* **ai:** 状況の要約を、1日1回、固定の1イシューへまとめる ([9f68b4a](https://github.com/bamiyanapp/dev-standards/commit/9f68b4aa030b95697d7ef4e8fb5e113544f9ede7)), closes [#2542](https://github.com/bamiyanapp/dev-standards/issues/2542)

# [2.306.0](https://github.com/bamiyanapp/dev-standards/compare/v2.305.0...v2.306.0) (2026-12-28)


### Features

* **ci:** 自動着手の拾い直しを、24時間にする（毎時17分） ([5f35e5f](https://github.com/bamiyanapp/dev-standards/commit/5f35e5f4745766c0c81df17e7ecbbc548e6fedf5)), closes [#2444](https://github.com/bamiyanapp/dev-standards/issues/2444)

# [2.305.0](https://github.com/bamiyanapp/dev-standards/compare/v2.304.0...v2.305.0) (2026-12-28)


### Features

* **pr-watch:** 失敗ログを、ルールだけで絞ってからClaudeへ渡す ([#2544](https://github.com/bamiyanapp/dev-standards/issues/2544)) ([6574e24](https://github.com/bamiyanapp/dev-standards/commit/6574e2477bd1406675f8ec9f51d071d943290b9c)), closes [#2532](https://github.com/bamiyanapp/dev-standards/issues/2532)

# [2.304.0](https://github.com/bamiyanapp/dev-standards/compare/v2.303.0...v2.304.0) (2026-12-28)


### Features

* **local-llm:** 軽量LLMのPRでCIが失敗したとき、軽量LLM自身が10回まで直し、直せなければClaudeへ渡す ([3132b7e](https://github.com/bamiyanapp/dev-standards/commit/3132b7e013f7e8af92ed0fb6f1cf530a470e318a)), closes [#2531](https://github.com/bamiyanapp/dev-standards/issues/2531)

# [2.303.0](https://github.com/bamiyanapp/dev-standards/compare/v2.302.1...v2.303.0) (2026-12-28)


### Features

* **local-llm:** 軽量LLMのPRに claude-watch を付け、CIの失敗を既存の仕組みに拾わせる ([#2537](https://github.com/bamiyanapp/dev-standards/issues/2537)) ([a1f8a01](https://github.com/bamiyanapp/dev-standards/commit/a1f8a01c6adc0977e331ea1d80811570a62fb313)), closes [#2531](https://github.com/bamiyanapp/dev-standards/issues/2531)

## [2.302.1](https://github.com/bamiyanapp/dev-standards/compare/v2.302.0...v2.302.1) (2026-12-28)


### Bug Fixes

* **site:** 文書サイトの表に列の最小幅を持たせ、縦に潰れず、横にスクロールさせる ([#2524](https://github.com/bamiyanapp/dev-standards/issues/2524)) ([#2526](https://github.com/bamiyanapp/dev-standards/issues/2526)) ([a84344f](https://github.com/bamiyanapp/dev-standards/commit/a84344f69616e4cc344a842beb21e8af23ade190))

# [2.302.0](https://github.com/bamiyanapp/dev-standards/compare/v2.301.0...v2.302.0) (2026-12-28)


### Features

* **site:** add the build-docs-site composite action and a configurable fonts directory ([1afad70](https://github.com/bamiyanapp/dev-standards/commit/1afad70d020ad38831964386709d9d489472af0e)), closes [#2518](https://github.com/bamiyanapp/dev-standards/issues/2518)

# [2.301.0](https://github.com/bamiyanapp/dev-standards/compare/v2.300.3...v2.301.0) (2026-12-28)


### Features

* **site:** 文書サイトの生成を、参照側のリポジトリ向けに、設定で動かせるようにする（段階1）([#2518](https://github.com/bamiyanapp/dev-standards/issues/2518)) ([#2519](https://github.com/bamiyanapp/dev-standards/issues/2519)) ([edcb91d](https://github.com/bamiyanapp/dev-standards/commit/edcb91d0d2a74b38468825e12defc5f9ff393c92))

## [2.300.3](https://github.com/bamiyanapp/dev-standards/compare/v2.300.2...v2.300.3) (2026-12-28)


### Bug Fixes

* **ci:** CI予算レポートが、実行の履歴の受け取りで失敗するのを直す（[#2264](https://github.com/bamiyanapp/dev-standards/issues/2264)） ([#2516](https://github.com/bamiyanapp/dev-standards/issues/2516)) ([d216bfb](https://github.com/bamiyanapp/dev-standards/commit/d216bfb9bcaf56c181dedf72fec048647781a7ef))

## [2.300.2](https://github.com/bamiyanapp/dev-standards/compare/v2.300.1...v2.300.2) (2026-12-28)


### Bug Fixes

* **ci:** 回答再開の workflow で、コメント本文をシェルに埋め込まず、権限を絞る（[#2215](https://github.com/bamiyanapp/dev-standards/issues/2215)） ([6bb57d6](https://github.com/bamiyanapp/dev-standards/commit/6bb57d61e8d36902424c44a822e1524183006dba))

## [2.300.1](https://github.com/bamiyanapp/dev-standards/compare/v2.300.0...v2.300.1) (2026-12-28)


### Bug Fixes

* **ci:** 設定の警告だけで、startup_failureのissueが開かないよう、2つのissueに分ける（[#2461](https://github.com/bamiyanapp/dev-standards/issues/2461)） ([96680de](https://github.com/bamiyanapp/dev-standards/commit/96680de5ba35bd5c8d6d6aec76291bcc59264ef7))

# [2.300.0](https://github.com/bamiyanapp/dev-standards/compare/v2.299.0...v2.300.0) (2026-12-28)


### Features

* **claude:** 利用量の記録に、1行の利用状況（ターン数・所要時間・費用の目安・モデル）を足す（[#2445](https://github.com/bamiyanapp/dev-standards/issues/2445)） ([#2508](https://github.com/bamiyanapp/dev-standards/issues/2508)) ([03a7ca0](https://github.com/bamiyanapp/dev-standards/commit/03a7ca03b256338fafc20475f6538c28325389f5))

# [2.299.0](https://github.com/bamiyanapp/dev-standards/compare/v2.298.0...v2.299.0) (2026-12-28)


### Features

* **ai-ops:** 軽量LLMの結果を台帳に残し、マージでイシューを閉じる（[#2501](https://github.com/bamiyanapp/dev-standards/issues/2501)） ([#2503](https://github.com/bamiyanapp/dev-standards/issues/2503)) ([45b2b47](https://github.com/bamiyanapp/dev-standards/commit/45b2b47d192c29f2dd1409c09dc500d56c6b1c84))

# [2.298.0](https://github.com/bamiyanapp/dev-standards/compare/v2.297.0...v2.298.0) (2026-12-28)


### Features

* **ai-ops:** ラベル local-llm-ok を付けたら、軽量LLMが自動で動く（[#2499](https://github.com/bamiyanapp/dev-standards/issues/2499)） ([c8fc7bd](https://github.com/bamiyanapp/dev-standards/commit/c8fc7bdfa79262ebc33c86615bfb9ad066f36e7c))

# [2.297.0](https://github.com/bamiyanapp/dev-standards/compare/v2.296.0...v2.297.0) (2026-12-28)


### Features

* **ai-ops:** 軽量LLMのジョブが、成功した件はPRにし、失敗した件はClaudeへ渡す（[#2492](https://github.com/bamiyanapp/dev-standards/issues/2492)） ([a5f9bfd](https://github.com/bamiyanapp/dev-standards/commit/a5f9bfde6d16c5d7f70a1079b688dfbf6dd32d88))

# [2.296.0](https://github.com/bamiyanapp/dev-standards/compare/v2.295.0...v2.296.0) (2026-12-28)


### Features

* **ai-ops:** シャドーモードのworkflowに、イシュー番号の入力を足す（[#2481](https://github.com/bamiyanapp/dev-standards/issues/2481)・段階4） ([1bc0fc8](https://github.com/bamiyanapp/dev-standards/commit/1bc0fc847ac4355f94ad88f3b4b00237a61a613d)), closes [#2483](https://github.com/bamiyanapp/dev-standards/issues/2483)

# [2.295.0](https://github.com/bamiyanapp/dev-standards/compare/v2.294.0...v2.295.0) (2026-12-28)


### Features

* **ai-ops:** 検査が通っても、完了の目印が無ければ成功にしない（[#2481](https://github.com/bamiyanapp/dev-standards/issues/2481)・段階3） ([#2486](https://github.com/bamiyanapp/dev-standards/issues/2486)) ([ea0b35e](https://github.com/bamiyanapp/dev-standards/commit/ea0b35e74cbf36c80bddf8d7d177d6c1fe41a9c6)), closes [#2204](https://github.com/bamiyanapp/dev-standards/issues/2204)

# [2.294.0](https://github.com/bamiyanapp/dev-standards/compare/v2.293.0...v2.294.0) (2026-12-28)


### Features

* **ai-ops:** ラベルを付けたイシューを、シャドーモードのケースへ変える（[#2481](https://github.com/bamiyanapp/dev-standards/issues/2481)・段階2） ([#2484](https://github.com/bamiyanapp/dev-standards/issues/2484)) ([b48431c](https://github.com/bamiyanapp/dev-standards/commit/b48431cd455a61b90793d3c2aab3c4030f21039d)), closes [#2073](https://github.com/bamiyanapp/dev-standards/issues/2073) [#2483](https://github.com/bamiyanapp/dev-standards/issues/2483)

# [2.293.0](https://github.com/bamiyanapp/dev-standards/compare/v2.292.0...v2.293.0) (2026-12-28)


### Features

* **ai-ops:** シャドーモードで、モデルの出力に混ざった区切り線を、失敗にする（[#2477](https://github.com/bamiyanapp/dev-standards/issues/2477)） ([#2478](https://github.com/bamiyanapp/dev-standards/issues/2478)) ([82aff27](https://github.com/bamiyanapp/dev-standards/commit/82aff27d1d54caede86ca1c53bd09dd6e15ce0fe)), closes [#2073](https://github.com/bamiyanapp/dev-standards/issues/2073)

# [2.292.0](https://github.com/bamiyanapp/dev-standards/compare/v2.291.0...v2.292.0) (2026-12-28)


### Features

* **site:** ハブページの「開発共通」のカードを、開発共通ドキュメントへ向ける ([#2474](https://github.com/bamiyanapp/dev-standards/issues/2474)) ([4348ff8](https://github.com/bamiyanapp/dev-standards/commit/4348ff85c70ad58b271dbd412b4ac2de58569433))

# [2.291.0](https://github.com/bamiyanapp/dev-standards/compare/v2.290.0...v2.291.0) (2026-12-28)


### Features

* **ai-ops:** シャドーモードで、変更前の行の空白の違いを許して探す（[#2471](https://github.com/bamiyanapp/dev-standards/issues/2471)） ([ec97cf8](https://github.com/bamiyanapp/dev-standards/commit/ec97cf8e207301bdd75a7ab77b32c9fd4feff7fb)), closes [#2073](https://github.com/bamiyanapp/dev-standards/issues/2073) [#2073](https://github.com/bamiyanapp/dev-standards/issues/2073)
* **ai-ops:** シャドーモードで、文書の検査と、本物のイシューを試せるようにする（[#2470](https://github.com/bamiyanapp/dev-standards/issues/2470)） ([8692eca](https://github.com/bamiyanapp/dev-standards/commit/8692ecaf7b3812849a2d30bb2ec5a26c51d5ec34))

# [2.290.0](https://github.com/bamiyanapp/dev-standards/compare/v2.289.0...v2.290.0) (2026-12-28)


### Features

* **site:** ハブページの「開発共通」のカードに、固定のアイコン画像を使えるようにする（[#2465](https://github.com/bamiyanapp/dev-standards/issues/2465)） ([#2466](https://github.com/bamiyanapp/dev-standards/issues/2466)) ([65c69d3](https://github.com/bamiyanapp/dev-standards/commit/65c69d32f964ca67dfd29e66de7b11ae757344a5))

# [2.289.0](https://github.com/bamiyanapp/dev-standards/compare/v2.288.1...v2.289.0) (2026-12-28)


### Features

* **ai-ops:** モデルにdiffを書かせず、変更前後の行を書かせて、diffはgitで作る（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([#2463](https://github.com/bamiyanapp/dev-standards/issues/2463)) ([f457337](https://github.com/bamiyanapp/dev-standards/commit/f457337f3120fedad46cc2d9ec8e4ea4b6e0529f))

## [2.288.1](https://github.com/bamiyanapp/dev-standards/compare/v2.288.0...v2.288.1) (2026-12-28)


### Bug Fixes

* **ai-ops:** シャドーモードの生成が、5分で切れる不具合を直す（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([#2459](https://github.com/bamiyanapp/dev-standards/issues/2459)) ([fadc5ce](https://github.com/bamiyanapp/dev-standards/commit/fadc5cee02ebede49aa657e6f571c4f71cc3ef32))

# [2.288.0](https://github.com/bamiyanapp/dev-standards/compare/v2.287.0...v2.288.0) (2026-12-27)


### Features

* **ai-ops:** シャドーモードの設定ファイルに値を入れ、時間上限をランナーでの実測に合わせる（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([9b6649c](https://github.com/bamiyanapp/dev-standards/commit/9b6649c867889b4667665c4a1e7ae7833b9d1354))

# [2.287.0](https://github.com/bamiyanapp/dev-standards/compare/v2.286.0...v2.287.0) (2026-12-27)


### Features

* **ai-ops:** シャドーモードのケース定義と、基準コミットでの再現・設定ファイル化を追加する（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([2d2f195](https://github.com/bamiyanapp/dev-standards/commit/2d2f19560df85241449a67b7cd7724027d412d59))

# [2.286.0](https://github.com/bamiyanapp/dev-standards/compare/v2.285.0...v2.286.0) (2026-12-27)


### Features

* **ai-ops:** 軽量LLMのシャドーモードのworkflowを適用する（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([fa4a1ce](https://github.com/bamiyanapp/dev-standards/commit/fa4a1cec46829adc0fbc4ffa395c2edc1f72d1ef))

# [2.285.0](https://github.com/bamiyanapp/dev-standards/compare/v2.284.0...v2.285.0) (2026-12-27)


### Features

* **claude:** バッチの実験設定（Sonnet・上限を半分・1日10件）と利用量の記録を適用する（[#2397](https://github.com/bamiyanapp/dev-standards/issues/2397)） ([7e43b33](https://github.com/bamiyanapp/dev-standards/commit/7e43b33cb6593f874b73594f86ff1a9af8da2460)), closes [#2285](https://github.com/bamiyanapp/dev-standards/issues/2285) [#2285](https://github.com/bamiyanapp/dev-standards/issues/2285)

# [2.284.0](https://github.com/bamiyanapp/dev-standards/compare/v2.283.0...v2.284.0) (2026-12-27)


### Features

* **ai-ops:** 軽量LLMの通しの実行器と引き継ぎデータを追加する（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([#2446](https://github.com/bamiyanapp/dev-standards/issues/2446)) ([3a43bac](https://github.com/bamiyanapp/dev-standards/commit/3a43baca979944f9e04ce46cbe403ef550335205))

# [2.283.0](https://github.com/bamiyanapp/dev-standards/compare/v2.282.0...v2.283.0) (2026-12-27)


### Features

* **preflight:** mermaid図の画像リンクの食い違いを、手元で確かめる（[#2269](https://github.com/bamiyanapp/dev-standards/issues/2269)） ([#2436](https://github.com/bamiyanapp/dev-standards/issues/2436)) ([3c765a3](https://github.com/bamiyanapp/dev-standards/commit/3c765a3fff9c2adab1b6cfd45a75ada0fad4e0c6))

# [2.282.0](https://github.com/bamiyanapp/dev-standards/compare/v2.281.0...v2.282.0) (2026-12-27)


### Bug Fixes

* **site:** マージ済みPR [#2425](https://github.com/bamiyanapp/dev-standards/issues/2425)のbuildPublicAppsをgenerate.jsへ戻す（[#2234](https://github.com/bamiyanapp/dev-standards/issues/2234)） ([a6fe73e](https://github.com/bamiyanapp/dev-standards/commit/a6fe73e62e5322aee2961b4c0bb249e1fa0448ec)), closes [#2222](https://github.com/bamiyanapp/dev-standards/issues/2222)


### Features

* **auto-pickup:** 認証文書統合・回答再開・基盤失敗救済と設計・監査文書を追加する（[#2222](https://github.com/bamiyanapp/dev-standards/issues/2222)・[#2215](https://github.com/bamiyanapp/dev-standards/issues/2215)・[#2240](https://github.com/bamiyanapp/dev-standards/issues/2240)・[#2252](https://github.com/bamiyanapp/dev-standards/issues/2252)・[#2258](https://github.com/bamiyanapp/dev-standards/issues/2258)・[#2260](https://github.com/bamiyanapp/dev-standards/issues/2260)・[#2267](https://github.com/bamiyanapp/dev-standards/issues/2267)・[#2251](https://github.com/bamiyanapp/dev-standards/issues/2251)） ([9be1021](https://github.com/bamiyanapp/dev-standards/commit/9be1021f8ea40205447d4c1261e1a7de95b6511d))

# [2.281.0](https://github.com/bamiyanapp/dev-standards/compare/v2.280.0...v2.281.0) (2026-12-26)


### Features

* **test-quality:** CI予算・Python標準・カバレッジ閾値の検査を追加する（[#2264](https://github.com/bamiyanapp/dev-standards/issues/2264)・[#2272](https://github.com/bamiyanapp/dev-standards/issues/2272)・[#2268](https://github.com/bamiyanapp/dev-standards/issues/2268)） ([#2428](https://github.com/bamiyanapp/dev-standards/issues/2428)) ([c95ce3b](https://github.com/bamiyanapp/dev-standards/commit/c95ce3b8e13e4ca535ba84a77dc8dcdbea00c83e))

# [2.280.0](https://github.com/bamiyanapp/dev-standards/compare/v2.279.0...v2.280.0) (2026-12-26)


### Features

* **backend:** APIクライアントtimeout・LLM入口・検証スキーマ・S3アップロードの共通部品を追加する（[#2248](https://github.com/bamiyanapp/dev-standards/issues/2248)・[#2250](https://github.com/bamiyanapp/dev-standards/issues/2250)・[#2249](https://github.com/bamiyanapp/dev-standards/issues/2249)・[#2270](https://github.com/bamiyanapp/dev-standards/issues/2270)・[#2271](https://github.com/bamiyanapp/dev-standards/issues/2271)） ([#2426](https://github.com/bamiyanapp/dev-standards/issues/2426)) ([4996782](https://github.com/bamiyanapp/dev-standards/commit/4996782cb0604770889fb47194c3ec45ba92ad07))
* **scripts:** PWA設定・文書鮮度・過程記述・長い行の検査を追加する（[#2265](https://github.com/bamiyanapp/dev-standards/issues/2265)・[#2262](https://github.com/bamiyanapp/dev-standards/issues/2262)・[#2415](https://github.com/bamiyanapp/dev-standards/issues/2415)・[#2277](https://github.com/bamiyanapp/dev-standards/issues/2277)） ([#2424](https://github.com/bamiyanapp/dev-standards/issues/2424)) ([bd79a84](https://github.com/bamiyanapp/dev-standards/commit/bd79a84d8c4eee7d618e742aef53276b80eaca37))
* **scripts:** 共通部品の採用状況と依存の版ずれを集計する（[#2253](https://github.com/bamiyanapp/dev-standards/issues/2253)・[#2273](https://github.com/bamiyanapp/dev-standards/issues/2273)） ([#2427](https://github.com/bamiyanapp/dev-standards/issues/2427)) ([903c0c0](https://github.com/bamiyanapp/dev-standards/commit/903c0c0e145369ec68d64356c8e5bac8b431b6a2))
* **ui:** ハブ導線・日時整形・QR・音声・保存・確認ダイアログの共通部品を追加する（[#2233](https://github.com/bamiyanapp/dev-standards/issues/2233)・[#2234](https://github.com/bamiyanapp/dev-standards/issues/2234)・[#2259](https://github.com/bamiyanapp/dev-standards/issues/2259)・[#2261](https://github.com/bamiyanapp/dev-standards/issues/2261)・[#2263](https://github.com/bamiyanapp/dev-standards/issues/2263)・[#2257](https://github.com/bamiyanapp/dev-standards/issues/2257)・[#2255](https://github.com/bamiyanapp/dev-standards/issues/2255)） ([#2425](https://github.com/bamiyanapp/dev-standards/issues/2425)) ([d1d1b58](https://github.com/bamiyanapp/dev-standards/commit/d1d1b58f2c1c507d99f98ec485ba0c4741e19faa))

# [2.279.0](https://github.com/bamiyanapp/dev-standards/compare/v2.278.0...v2.279.0) (2026-12-26)


### Features

* **ci:** Nodeの版の正を.node-versionに置く（[#2256](https://github.com/bamiyanapp/dev-standards/issues/2256)） ([#2420](https://github.com/bamiyanapp/dev-standards/issues/2420)) ([5ad4486](https://github.com/bamiyanapp/dev-standards/commit/5ad448615cb471a122e820720dc9867b593f581e))
* **scripts:** pending patch適用可否とラベル同期ずれの検査を追加する（[#2275](https://github.com/bamiyanapp/dev-standards/issues/2275)・[#2266](https://github.com/bamiyanapp/dev-standards/issues/2266)） ([#2419](https://github.com/bamiyanapp/dev-standards/issues/2419)) ([3f34b89](https://github.com/bamiyanapp/dev-standards/commit/3f34b897306256b04db7190b2007281c29f28114))

# [2.278.0](https://github.com/bamiyanapp/dev-standards/compare/v2.277.0...v2.278.0) (2026-12-26)


### Features

* **preflight:** lint:js追加とCI未カバー表示を入れる（[#2269](https://github.com/bamiyanapp/dev-standards/issues/2269)） ([#2418](https://github.com/bamiyanapp/dev-standards/issues/2418)) ([6f8d08c](https://github.com/bamiyanapp/dev-standards/commit/6f8d08cba6a8ee28683793899d9a61248715a370))

# [2.277.0](https://github.com/bamiyanapp/dev-standards/compare/v2.276.0...v2.277.0) (2026-12-26)


### Features

* **ai-ops:** 軽量LLMで定型タスクを先に試す判定・検証・集計と文書を追加する（[#2402](https://github.com/bamiyanapp/dev-standards/issues/2402)） ([#2413](https://github.com/bamiyanapp/dev-standards/issues/2413)) ([ff39d37](https://github.com/bamiyanapp/dev-standards/commit/ff39d37d30527d31507e7f2256ddbe2d2bd359af))

# [2.276.0](https://github.com/bamiyanapp/dev-standards/compare/v2.275.0...v2.276.0) (2026-12-26)


### Features

* **site:** ドキュメントWebに版チェックによる更新通知を入れる（[#2410](https://github.com/bamiyanapp/dev-standards/issues/2410)） ([#2411](https://github.com/bamiyanapp/dev-standards/issues/2411)) ([2da4499](https://github.com/bamiyanapp/dev-standards/commit/2da44993d27915e7ce83039bd7ac69b79cfc9010))

# [2.275.0](https://github.com/bamiyanapp/dev-standards/compare/v2.274.0...v2.275.0) (2026-12-26)


### Features

* **claude:** 実験の1日の回数上限を20件から10件へ下げる（[#2397](https://github.com/bamiyanapp/dev-standards/issues/2397)） ([#2401](https://github.com/bamiyanapp/dev-standards/issues/2401)) ([0f4aac1](https://github.com/bamiyanapp/dev-standards/commit/0f4aac162fea247c85e2559ed0eaf004a7068d87))

# [2.274.0](https://github.com/bamiyanapp/dev-standards/compare/v2.273.0...v2.274.0) (2026-12-26)


### Features

* **claude:** バッチ利用量の計測と比較、手動停止、実験設定パッチを追加する（[#2397](https://github.com/bamiyanapp/dev-standards/issues/2397)） ([#2398](https://github.com/bamiyanapp/dev-standards/issues/2398)) ([457db96](https://github.com/bamiyanapp/dev-standards/commit/457db96eb5c907a844076734c1906e65f3a16049))

# [2.273.0](https://github.com/bamiyanapp/dev-standards/compare/v2.272.0...v2.273.0) (2026-12-25)


### Features

* **site:** ドキュメント表紙の最下部をガイドへ向け、shock-labとtoioを学習へ移す ([#2394](https://github.com/bamiyanapp/dev-standards/issues/2394)) ([53fbf49](https://github.com/bamiyanapp/dev-standards/commit/53fbf4953f310e805ace48e5928750b6f127c92c)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311) [#1977](https://github.com/bamiyanapp/dev-standards/issues/1977)

# [2.272.0](https://github.com/bamiyanapp/dev-standards/compare/v2.271.0...v2.272.0) (2026-12-25)


### Features

* **site:** トップのユーザーアイコンからGitHubアカウントへ飛べるようにする ([#2391](https://github.com/bamiyanapp/dev-standards/issues/2391)) ([d0fb8bd](https://github.com/bamiyanapp/dev-standards/commit/d0fb8bd138bcb1a98b55eefd6a2f2bf258edf632)), closes [#1977](https://github.com/bamiyanapp/dev-standards/issues/1977)

# [2.271.0](https://github.com/bamiyanapp/dev-standards/compare/v2.270.0...v2.271.0) (2026-12-25)


### Features

* **site:** 技術絞り込みは分野を選んだときだけ詳細技術を出す ([#2388](https://github.com/bamiyanapp/dev-standards/issues/2388)) ([c4d3b2e](https://github.com/bamiyanapp/dev-standards/commit/c4d3b2e62f4333a529d8d36905798381e04c4976)), closes [#1977](https://github.com/bamiyanapp/dev-standards/issues/1977)

# [2.270.0](https://github.com/bamiyanapp/dev-standards/compare/v2.269.0...v2.270.0) (2026-12-25)


### Features

* **site:** アプリカードの開くボタンをやめアイコン・タイトルをリンクにする ([#2386](https://github.com/bamiyanapp/dev-standards/issues/2386)) ([d5c8497](https://github.com/bamiyanapp/dev-standards/commit/d5c849751a300c6fccbe56d058e0199499847282))

# [2.269.0](https://github.com/bamiyanapp/dev-standards/compare/v2.268.1...v2.269.0) (2026-12-25)


### Features

* **site:** かるたと同じ丸いフォントを読み込んで全ページに適用する ([#2383](https://github.com/bamiyanapp/dev-standards/issues/2383)) ([5524155](https://github.com/bamiyanapp/dev-standards/commit/55241557db7c0272a3d76920f9dc177ae426195c))

## [2.268.1](https://github.com/bamiyanapp/dev-standards/compare/v2.268.0...v2.268.1) (2026-12-25)


### Bug Fixes

* **site:** ページツリーボタンの文字色をガイドボタンと同じにする ([#2381](https://github.com/bamiyanapp/dev-standards/issues/2381)) ([ec08670](https://github.com/bamiyanapp/dev-standards/commit/ec086708a60ff910a35e330d2865704f8246d23f)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.268.0](https://github.com/bamiyanapp/dev-standards/compare/v2.267.1...v2.268.0) (2026-12-25)


### Features

* **site:** ページツリーを畳まず全展開し共通CSSを踏襲する ([#2375](https://github.com/bamiyanapp/dev-standards/issues/2375)) ([3e9d1e1](https://github.com/bamiyanapp/dev-standards/commit/3e9d1e1b51ac0be34e6d8a74f78633126833e685)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

## [2.267.1](https://github.com/bamiyanapp/dev-standards/compare/v2.267.0...v2.267.1) (2026-12-25)


### Bug Fixes

* **site:** ページツリーの文字色をガイド本文と同じ色にする ([#2372](https://github.com/bamiyanapp/dev-standards/issues/2372)) ([8237877](https://github.com/bamiyanapp/dev-standards/commit/8237877a25f01966c6f037ec2c0cd8cce95bf9b2)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.267.0](https://github.com/bamiyanapp/dev-standards/compare/v2.266.0...v2.267.0) (2026-12-25)


### Features

* **site:** ページツリーをドキュメント配下だけの階層表示にする ([#2368](https://github.com/bamiyanapp/dev-standards/issues/2368)) ([18413b5](https://github.com/bamiyanapp/dev-standards/commit/18413b58b567f57eb67aae20b4b50f918cbeeff3))

# [2.266.0](https://github.com/bamiyanapp/dev-standards/compare/v2.265.0...v2.266.0) (2026-12-25)


### Features

* **site:** 全ページツリーを生成しトップから辿れるようにする ([#2360](https://github.com/bamiyanapp/dev-standards/issues/2360)) ([5698d8d](https://github.com/bamiyanapp/dev-standards/commit/5698d8d9dae7c1ed5f3bd1308b55f613459e9ce5)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311) [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.265.0](https://github.com/bamiyanapp/dev-standards/compare/v2.264.0...v2.265.0) (2026-12-25)


### Features

* **site:** 2ページ以上のページングを階層構造へ置き換える ([#2361](https://github.com/bamiyanapp/dev-standards/issues/2361)) ([3d8d690](https://github.com/bamiyanapp/dev-standards/commit/3d8d690b25747018ed52cd6e580096955d9299ac)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311) [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.264.0](https://github.com/bamiyanapp/dev-standards/compare/v2.263.9...v2.264.0) (2026-12-25)


### Features

* **site:** 3ページ以上の文書を数値ページングではなく見出し階層で辿れるようにする ([#2357](https://github.com/bamiyanapp/dev-standards/issues/2357)) ([153a291](https://github.com/bamiyanapp/dev-standards/commit/153a291579e66c37485c4db557819a762a4a84ec)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

## [2.263.9](https://github.com/bamiyanapp/dev-standards/compare/v2.263.8...v2.263.9) (2026-12-25)


### Bug Fixes

* **ci:** Renovateのサブモジュールdigest更新を承認なしで自動マージする ([e7caec8](https://github.com/bamiyanapp/dev-standards/commit/e7caec896cdb9fecbf8a0c85a7bbf982854c915b)), closes [#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)

## [2.263.8](https://github.com/bamiyanapp/dev-standards/compare/v2.263.7...v2.263.8) (2026-12-25)


### Bug Fixes

* **ci:** 依存更新PRのriskラベルを、判定のたびに最新の結果へ付け替える（[#2284](https://github.com/bamiyanapp/dev-standards/issues/2284)） ([aa0fabe](https://github.com/bamiyanapp/dev-standards/commit/aa0fabe9b86d18f5cdb78c47f727bd51650b3035))

## [2.263.7](https://github.com/bamiyanapp/dev-standards/compare/v2.263.6...v2.263.7) (2026-12-25)


### Bug Fixes

* **ci:** 大文字で始まる認証ファイル（Login.jsx等）を、自動マージの「人の確認」の対象にする（[#2201](https://github.com/bamiyanapp/dev-standards/issues/2201)） ([fdd030f](https://github.com/bamiyanapp/dev-standards/commit/fdd030f800665b3e2933657f7e97ae941148357b))

## [2.263.6](https://github.com/bamiyanapp/dev-standards/compare/v2.263.5...v2.263.6) (2026-12-25)


### Bug Fixes

* **site:** フェーズタイトルを詳細リンクにし説明入口を💡だけにする（[#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)） ([bfa5572](https://github.com/bamiyanapp/dev-standards/commit/bfa5572f2e63a0310a26f2acb62bbd450b5421c3))

## [2.263.5](https://github.com/bamiyanapp/dev-standards/compare/v2.263.4...v2.263.5) (2026-12-25)


### Bug Fixes

* **ci:** 2278引き継ぎパッチをv2.263.4基点へ更新する（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)） ([#2336](https://github.com/bamiyanapp/dev-standards/issues/2336)) ([b6eabd2](https://github.com/bamiyanapp/dev-standards/commit/b6eabd257a9f6eb54c7f461a8af0e13c6ad9413d))

## [2.263.4](https://github.com/bamiyanapp/dev-standards/compare/v2.263.3...v2.263.4) (2026-12-25)


### Bug Fixes

* **ci:** 自己参照を$/形式にする引き継ぎパッチと回帰防止テストを追加する（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)） ([#2333](https://github.com/bamiyanapp/dev-standards/issues/2333)) ([40ac7aa](https://github.com/bamiyanapp/dev-standards/commit/40ac7aa43f091b21b0d403690e9c8d0d12839e15))

## [2.263.3](https://github.com/bamiyanapp/dev-standards/compare/v2.263.2...v2.263.3) (2026-12-25)


### Bug Fixes

* **scripts:** 導線チェックの認知複雑度を上限以下に下げる ([49f1316](https://github.com/bamiyanapp/dev-standards/commit/49f13166c01d14b1a2ce2d1d2f60bc1727d58b20)), closes [#2330](https://github.com/bamiyanapp/dev-standards/issues/2330)

## [2.263.2](https://github.com/bamiyanapp/dev-standards/compare/v2.263.1...v2.263.2) (2026-12-25)


### Bug Fixes

* **site:** 画像モーダルをピンチでズーム調整できるようにする ([#2327](https://github.com/bamiyanapp/dev-standards/issues/2327)) ([5b88d1a](https://github.com/bamiyanapp/dev-standards/commit/5b88d1ab647df5cb0320d1936ac55d434e355fdc))

## [2.263.1](https://github.com/bamiyanapp/dev-standards/compare/v2.263.0...v2.263.1) (2026-12-25)


### Bug Fixes

* **site:** HTMLコメントの目印を表示せず、画像タップで文字が読める程度までモーダル拡大する ([#2324](https://github.com/bamiyanapp/dev-standards/issues/2324)) ([f20505c](https://github.com/bamiyanapp/dev-standards/commit/f20505c2263ed3c791aa5eac218c8a8f701cfc6d)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.263.0](https://github.com/bamiyanapp/dev-standards/compare/v2.262.0...v2.263.0) (2026-12-25)


### Features

* **site:** ドキュメント階層を1ページ11件以下に組み直し、CLAUDE.mdとスキルを加え、長い文書を分割する ([#2318](https://github.com/bamiyanapp/dev-standards/issues/2318)) ([0f0e573](https://github.com/bamiyanapp/dev-standards/commit/0f0e5730b0d5485e0ae74f3b0232928b27982c8f)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.262.0](https://github.com/bamiyanapp/dev-standards/compare/v2.261.0...v2.262.0) (2026-12-25)


### Features

* **site:** ドキュメント一覧を分類ページへ階層化し、AI駆動の重複を除いてパンくずを付ける ([#2316](https://github.com/bamiyanapp/dev-standards/issues/2316)) ([603180e](https://github.com/bamiyanapp/dev-standards/commit/603180ec64aa54a230fe61b2e667db69328148df)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

# [2.261.0](https://github.com/bamiyanapp/dev-standards/compare/v2.260.4...v2.261.0) (2026-12-25)


### Features

* **site:** 開発共通ドキュメント全量（116件）をWebで再構成し、最下部に一覧ボタンを置く ([#2313](https://github.com/bamiyanapp/dev-standards/issues/2313)) ([3c59941](https://github.com/bamiyanapp/dev-standards/commit/3c59941f385548c1dd880c20277baffc74bc852d)), closes [#2311](https://github.com/bamiyanapp/dev-standards/issues/2311)

## [2.260.4](https://github.com/bamiyanapp/dev-standards/compare/v2.260.3...v2.260.4) (2026-12-25)


### Bug Fixes

* **site:** コピーボタンを「コピー」に短縮しプロンプト右上に置く ([#2310](https://github.com/bamiyanapp/dev-standards/issues/2310)) ([43d955a](https://github.com/bamiyanapp/dev-standards/commit/43d955aecc85fd5273a8cf9ca712a07052640432)), closes [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)

## [2.260.3](https://github.com/bamiyanapp/dev-standards/compare/v2.260.2...v2.260.3) (2026-12-25)


### Bug Fixes

* **site:** フェーズごとのプロンプト説明を💡モーダルで出す ([#2308](https://github.com/bamiyanapp/dev-standards/issues/2308)) ([fce3772](https://github.com/bamiyanapp/dev-standards/commit/fce3772ad97e3c1b11f9df648e04f06068774835)), closes [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)

## [2.260.2](https://github.com/bamiyanapp/dev-standards/compare/v2.260.1...v2.260.2) (2026-12-25)


### Bug Fixes

* **site:** プロンプトのタイトルとガイド表の列を外し、説明を💡モーダルへ移す ([#2305](https://github.com/bamiyanapp/dev-standards/issues/2305)) ([c0c7599](https://github.com/bamiyanapp/dev-standards/commit/c0c759996cdd64f5e82f60905d581abcac8b6fcc)), closes [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)

## [2.260.1](https://github.com/bamiyanapp/dev-standards/compare/v2.260.0...v2.260.1) (2026-12-25)


### Bug Fixes

* **site:** 表の項目列の幅を確保しプロンプト全文表示を差し替えにする ([#2303](https://github.com/bamiyanapp/dev-standards/issues/2303)) ([88cc25a](https://github.com/bamiyanapp/dev-standards/commit/88cc25ac0fa6e7aa56c6df2b8eab9c4c0040cd99)), closes [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)

# [2.260.0](https://github.com/bamiyanapp/dev-standards/compare/v2.259.0...v2.260.0) (2026-12-25)


### Features

* **site:** かんたんAI駆動開発ガイドを見やすくしプロンプトを畳み込む ([#2301](https://github.com/bamiyanapp/dev-standards/issues/2301)) ([e0d0f63](https://github.com/bamiyanapp/dev-standards/commit/e0d0f6348bf598ca6681e6356488f31a06afef08)), closes [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)

# [2.259.0](https://github.com/bamiyanapp/dev-standards/compare/v2.258.0...v2.259.0) (2026-12-25)


### Features

* **site:** かんたんAI駆動開発ガイドに改題しプロンプト全文コピーとWeb再構成にする ([#2298](https://github.com/bamiyanapp/dev-standards/issues/2298)) ([9b10c66](https://github.com/bamiyanapp/dev-standards/commit/9b10c66145b9ed14b11d2fb811805f5f332b474d))

# [2.258.0](https://github.com/bamiyanapp/dev-standards/compare/v2.257.0...v2.258.0) (2026-12-25)


### Features

* **site:** 「あなたもAI駆動開発しよう」LPを生成しハブと相互リンクする ([#2294](https://github.com/bamiyanapp/dev-standards/issues/2294)) ([4d0ea3b](https://github.com/bamiyanapp/dev-standards/commit/4d0ea3bea73861a77713a6dae6dbe65204db1c5c)), closes [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293) [#2293](https://github.com/bamiyanapp/dev-standards/issues/2293)

# [2.257.0](https://github.com/bamiyanapp/dev-standards/compare/v2.256.0...v2.257.0) (2026-12-25)


### Features

* **ci:** workflowの変更が安全な型だけかを判定し、報告だけを書き添える（[#2279](https://github.com/bamiyanapp/dev-standards/issues/2279)） ([dec03da](https://github.com/bamiyanapp/dev-standards/commit/dec03daf89645c75959e62320624636162f850e5))

# [2.256.0](https://github.com/bamiyanapp/dev-standards/compare/v2.255.0...v2.256.0) (2026-12-25)


### Features

* **site:** ハブページで、技術を区分（フロント・インフラなど）ごとにも絞り込めるようにする（[#2283](https://github.com/bamiyanapp/dev-standards/issues/2283)） ([#2290](https://github.com/bamiyanapp/dev-standards/issues/2290)) ([a817696](https://github.com/bamiyanapp/dev-standards/commit/a8176966c6b1f9b35da85e262c571b2d5c04335b))

# [2.255.0](https://github.com/bamiyanapp/dev-standards/compare/v2.254.1...v2.255.0) (2026-12-25)


### Features

* **site:** ハブページの技術タグを広げる（LINE・Google・Cognito・音声・センサー・BLE・PWAなど）（[#2282](https://github.com/bamiyanapp/dev-standards/issues/2282)） ([#2287](https://github.com/bamiyanapp/dev-standards/issues/2287)) ([608c373](https://github.com/bamiyanapp/dev-standards/commit/608c3737b5f1ac3fc72f6676140d6a673569d88e))

## [2.254.1](https://github.com/bamiyanapp/dev-standards/compare/v2.254.0...v2.254.1) (2026-12-25)


### Bug Fixes

* **site:** 技術の自動取得で、Lambda（Serverless Framework）の拾い漏れを直す（[#2241](https://github.com/bamiyanapp/dev-standards/issues/2241)） ([#2242](https://github.com/bamiyanapp/dev-standards/issues/2242)) ([d61093c](https://github.com/bamiyanapp/dev-standards/commit/d61093cb4481c76d17d20e6c945e8687f21748db))

# [2.254.0](https://github.com/bamiyanapp/dev-standards/compare/v2.253.0...v2.254.0) (2026-12-25)


### Features

* **site:** ハブページをコミット数順に並べ、技術を自動で拾って絞り込めるようにする（[#2228](https://github.com/bamiyanapp/dev-standards/issues/2228)） ([#2235](https://github.com/bamiyanapp/dev-standards/issues/2235)) ([af85af3](https://github.com/bamiyanapp/dev-standards/commit/af85af3f8d1797bb0aa2bda21068810641631ad0))

# [2.253.0](https://github.com/bamiyanapp/dev-standards/compare/v2.252.0...v2.253.0) (2026-12-25)


### Features

* **site:** ハブページに開発共通（dev-standards）自身を加える（[#2229](https://github.com/bamiyanapp/dev-standards/issues/2229)） ([#2230](https://github.com/bamiyanapp/dev-standards/issues/2230)) ([f8f7f72](https://github.com/bamiyanapp/dev-standards/commit/f8f7f729e72ec5cb4228e1a7be1aa4579b5fda3c))

# [2.252.0](https://github.com/bamiyanapp/dev-standards/compare/v2.251.5...v2.252.0) (2026-12-25)


### Features

* **site:** ハブページをポートフォリオ風に整理する（[#2120](https://github.com/bamiyanapp/dev-standards/issues/2120)） ([#2224](https://github.com/bamiyanapp/dev-standards/issues/2224)) ([3ff7c2c](https://github.com/bamiyanapp/dev-standards/commit/3ff7c2c07de8b99e34bdcccf731cd4cf608d73b7))

## [2.251.5](https://github.com/bamiyanapp/dev-standards/compare/v2.251.4...v2.251.5) (2026-12-25)


### Bug Fixes

* **test:** 入れ子のテンプレート文字列を、sonarjsの規則に合わせて直す（[#2185](https://github.com/bamiyanapp/dev-standards/issues/2185)） ([8e13148](https://github.com/bamiyanapp/dev-standards/commit/8e13148ad0479e51d816d767a2d32a6b603ec822))

## [2.251.4](https://github.com/bamiyanapp/dev-standards/compare/v2.251.3...v2.251.4) (2026-12-24)


### Bug Fixes

* **iac-check:** CloudFrontの標準の証明書の配信を、CKV_AWS_174の対象から除く ([f71c449](https://github.com/bamiyanapp/dev-standards/commit/f71c4491ec0b91d970543143bddfcae4211aef7c)), closes [#1882](https://github.com/bamiyanapp/dev-standards/issues/1882)

## [2.251.3](https://github.com/bamiyanapp/dev-standards/compare/v2.251.2...v2.251.3) (2026-12-24)


### Bug Fixes

* **ci:** 認証・認可の変更は自動マージせず人の確認を残す ([#2193](https://github.com/bamiyanapp/dev-standards/issues/2193)) ([57214ee](https://github.com/bamiyanapp/dev-standards/commit/57214ee80926dff19e89b9cf42c49e97045d3ba5)), closes [#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)

## [2.251.2](https://github.com/bamiyanapp/dev-standards/compare/v2.251.1...v2.251.2) (2026-12-24)


### Bug Fixes

* **ci:** 自動マージのトークン切り替えのログ文言を直し、表示をテストで守る ([#2192](https://github.com/bamiyanapp/dev-standards/issues/2192)) ([4ffdc85](https://github.com/bamiyanapp/dev-standards/commit/4ffdc8584166fd3348441ad9f6a94308cd76aeed)), closes [#1698](https://github.com/bamiyanapp/dev-standards/issues/1698)

## [2.251.1](https://github.com/bamiyanapp/dev-standards/compare/v2.251.0...v2.251.1) (2026-12-24)


### Bug Fixes

* **ci:** 別Organizationからのsecrets: inheritでBOT_TOKENが渡らないことを、警告と手順に書く ([#2186](https://github.com/bamiyanapp/dev-standards/issues/2186)) ([39a60de](https://github.com/bamiyanapp/dev-standards/commit/39a60ded6bbf81a9bb01e9dc399830c4bb0c4781)), closes [#2169](https://github.com/bamiyanapp/dev-standards/issues/2169)

# [2.251.0](https://github.com/bamiyanapp/dev-standards/compare/v2.250.1...v2.251.0) (2026-12-24)


### Features

* **scripts:** 参照側の必須チェック名と、報告されたチェック名の不一致を警告する ([#2170](https://github.com/bamiyanapp/dev-standards/issues/2170)) ([60f8b4b](https://github.com/bamiyanapp/dev-standards/commit/60f8b4bb0efb66734b955a8adfb119efeb4f5ba7)), closes [#2099](https://github.com/bamiyanapp/dev-standards/issues/2099)

## [2.250.1](https://github.com/bamiyanapp/dev-standards/compare/v2.250.0...v2.250.1) (2026-12-24)


### Bug Fixes

* **ci:** concurrencyのqueueの誤検知を除き、E2Eの同時実行を全体で抑えるパッチと説明を追加 ([#2161](https://github.com/bamiyanapp/dev-standards/issues/2161)) ([f150a94](https://github.com/bamiyanapp/dev-standards/commit/f150a9454f5457885b72b04ee9554e019aefb61d)), closes [#2112](https://github.com/bamiyanapp/dev-standards/issues/2112)

# [2.250.0](https://github.com/bamiyanapp/dev-standards/compare/v2.249.0...v2.250.0) (2026-12-24)


### Features

* **ci:** BOT_TOKENが使えないことを最初に警告し、修復が必要なリンクの一覧を出す ([#2157](https://github.com/bamiyanapp/dev-standards/issues/2157)) ([5289091](https://github.com/bamiyanapp/dev-standards/commit/52890911ebf0c8bb39cafef11f7df3737bedcfe0)), closes [#2107](https://github.com/bamiyanapp/dev-standards/issues/2107)

# [2.249.0](https://github.com/bamiyanapp/dev-standards/compare/v2.248.3...v2.249.0) (2026-12-24)


### Features

* **ci:** watch auto-pickup PRs until CI is healthy and fix failures ([#2156](https://github.com/bamiyanapp/dev-standards/issues/2156)) ([8cf1fdd](https://github.com/bamiyanapp/dev-standards/commit/8cf1fdda8bcb25ab23f595b29d1dc55a688db9e1))

## [2.248.3](https://github.com/bamiyanapp/dev-standards/compare/v2.248.2...v2.248.3) (2026-12-24)


### Bug Fixes

* **claude-pickup:** 自動着手のPRのCIが承認待ちで止まる不具合と、権限不足の405の差分を適用する（[#1876](https://github.com/bamiyanapp/dev-standards/issues/1876)・[#2136](https://github.com/bamiyanapp/dev-standards/issues/2136)） ([#2153](https://github.com/bamiyanapp/dev-standards/issues/2153)) ([9a4a659](https://github.com/bamiyanapp/dev-standards/commit/9a4a65990962bb60bfe25eb7331cc85bfb5df60d))

## [2.248.2](https://github.com/bamiyanapp/dev-standards/compare/v2.248.1...v2.248.2) (2026-12-24)


### Bug Fixes

* **ci:** 新しい再利用workflowを足すだけでは、破壊的変更とみなさない（[#2148](https://github.com/bamiyanapp/dev-standards/issues/2148)） ([#2151](https://github.com/bamiyanapp/dev-standards/issues/2151)) ([45f7668](https://github.com/bamiyanapp/dev-standards/commit/45f7668af8e49d4624560bd3c7a2b7cf64436dbb)), closes [#2146](https://github.com/bamiyanapp/dev-standards/issues/2146)

## [2.248.1](https://github.com/bamiyanapp/dev-standards/compare/v2.248.0...v2.248.1) (2026-12-24)


### Bug Fixes

* **ci:** workflows権限不足の405を警告付き正常終了にする ([#2119](https://github.com/bamiyanapp/dev-standards/issues/2119)) ([0cc549c](https://github.com/bamiyanapp/dev-standards/commit/0cc549c862627754f1260608892f55954826209f)), closes [#1876](https://github.com/bamiyanapp/dev-standards/issues/1876)

# [2.248.0](https://github.com/bamiyanapp/dev-standards/compare/v2.247.0...v2.248.0) (2026-12-24)


### Features

* **site:** アプリ紹介の説明をapps.jsonの手書き文にし、疑問符を除く ([#2141](https://github.com/bamiyanapp/dev-standards/issues/2141)) ([57fac5f](https://github.com/bamiyanapp/dev-standards/commit/57fac5fed7a9535b64c584f1ad146b5c03a6533b)), closes [#2117](https://github.com/bamiyanapp/dev-standards/issues/2117) [#2134](https://github.com/bamiyanapp/dev-standards/issues/2134)

# [2.247.0](https://github.com/bamiyanapp/dev-standards/compare/v2.246.0...v2.247.0) (2026-12-24)


### Features

* **skills:** operation-modes の協業モードの質問を、フォームで聞く形にそろえる ([#2129](https://github.com/bamiyanapp/dev-standards/issues/2129)) ([55c6465](https://github.com/bamiyanapp/dev-standards/commit/55c646585978c8c22bc21405326dc13f04f26468))

# [2.246.0](https://github.com/bamiyanapp/dev-standards/compare/v2.245.0...v2.246.0) (2026-12-24)


### Features

* **ci:** 実行ログに秘密情報の形の値が出ていないかを点検するスクリプトを追加 ([#2124](https://github.com/bamiyanapp/dev-standards/issues/2124)) ([7e525de](https://github.com/bamiyanapp/dev-standards/commit/7e525de853d1e291fd5dd174c798fe8264c9be4f))

# [2.245.0](https://github.com/bamiyanapp/dev-standards/compare/v2.244.0...v2.245.0) (2026-12-24)


### Features

* **ci:** DynamoDBのキー接頭辞を保持期間の一覧と突き合わせる検査を追加 ([#2122](https://github.com/bamiyanapp/dev-standards/issues/2122)) ([6817735](https://github.com/bamiyanapp/dev-standards/commit/681773541e12e135b0bba88a5f15eea2c0d93c60)), closes [#1958](https://github.com/bamiyanapp/dev-standards/issues/1958)

# [2.244.0](https://github.com/bamiyanapp/dev-standards/compare/v2.243.1...v2.244.0) (2026-12-24)


### Bug Fixes

* **skills:** 版を上げる前に必須チェックを入れ替える手順と、ジョブ名変更時の決まりを足す ([#2104](https://github.com/bamiyanapp/dev-standards/issues/2104)) ([605e58e](https://github.com/bamiyanapp/dev-standards/commit/605e58ec84daf0b23b2d54aac04e7eb26d312564)), closes [#2097](https://github.com/bamiyanapp/dev-standards/issues/2097)


### Features

* **ci:** BOT_TOKENが無いときも、マージ後のworkflowを起動できるようにする ([#2113](https://github.com/bamiyanapp/dev-standards/issues/2113)) ([53932ed](https://github.com/bamiyanapp/dev-standards/commit/53932ed777276ba7dd9128b2bac0886d2a6fbcfc)), closes [#1748](https://github.com/bamiyanapp/dev-standards/issues/1748)
* **ci:** 影響の大きいPRを自動マージせず、人の確認を残す判定を追加 ([#2116](https://github.com/bamiyanapp/dev-standards/issues/2116)) ([2c66e41](https://github.com/bamiyanapp/dev-standards/commit/2c66e41b1382d3fac6c1107385294e14d145775f)), closes [#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)

## [2.243.1](https://github.com/bamiyanapp/dev-standards/compare/v2.243.0...v2.243.1) (2026-12-24)


### Bug Fixes

* **textlint:** strip backticks without a backtracking regex in require-doc-link ([#2108](https://github.com/bamiyanapp/dev-standards/issues/2108)) ([e804445](https://github.com/bamiyanapp/dev-standards/commit/e804445ffd2ca9bc3b45fea185463529f6284799))

# [2.243.0](https://github.com/bamiyanapp/dev-standards/compare/v2.242.0...v2.243.0) (2026-12-24)


### Features

* **skills:** operation-modes の協業モードに、時間とトークンの抑え方を足す ([#2096](https://github.com/bamiyanapp/dev-standards/issues/2096)) ([2410cb8](https://github.com/bamiyanapp/dev-standards/commit/2410cb845f3a41fcb35c4898d7fd8ca7b9f49590))

# [2.242.0](https://github.com/bamiyanapp/dev-standards/compare/v2.241.0...v2.242.0) (2026-12-24)


### Features

* **site:** アプリ一覧を用途別に分け、概要とアイコンを各プロジェクトから引用する ([#2087](https://github.com/bamiyanapp/dev-standards/issues/2087)) ([5825d81](https://github.com/bamiyanapp/dev-standards/commit/5825d81e415770e95d44e51943e30e152489031b)), closes [#2045](https://github.com/bamiyanapp/dev-standards/issues/2045)

# [2.241.0](https://github.com/bamiyanapp/dev-standards/compare/v2.240.0...v2.241.0) (2026-12-24)


### Features

* **renovate:** 安全な更新を、CIの成功後に承認なしで自動マージする ([#2092](https://github.com/bamiyanapp/dev-standards/issues/2092)) ([5149205](https://github.com/bamiyanapp/dev-standards/commit/5149205980dec52dba2177387c9fa29fe2d7098c)), closes [#2082](https://github.com/bamiyanapp/dev-standards/issues/2082)
* **skills:** operation-modes の協業モードに、質問フォームと推奨の自動採用を足す ([#2076](https://github.com/bamiyanapp/dev-standards/issues/2076)) ([5373491](https://github.com/bamiyanapp/dev-standards/commit/5373491aead0c131fa42ab29bfd17114905fbe1e))

# [2.240.0](https://github.com/bamiyanapp/dev-standards/compare/v2.239.0...v2.240.0) (2026-12-24)


### Features

* **ci:** 参照側のworkflowが、YAMLとして読めるかを確かめるjobを足す ([#2090](https://github.com/bamiyanapp/dev-standards/issues/2090)) ([f62b2de](https://github.com/bamiyanapp/dev-standards/commit/f62b2dea86df8d19fd5c0439e0d7a0ba4040d237)), closes [toio-Racing-Lab#46](https://github.com/toio-Racing-Lab/issues/46) [#1930](https://github.com/bamiyanapp/dev-standards/issues/1930)

# [2.239.0](https://github.com/bamiyanapp/dev-standards/compare/v2.238.1...v2.239.0) (2026-12-24)


### Features

* **notify-cd-failure:** 失敗した工程・直前の成功run・成功に戻った記録・cd-failureラベルを足す ([#2088](https://github.com/bamiyanapp/dev-standards/issues/2088)) ([2dee7e1](https://github.com/bamiyanapp/dev-standards/commit/2dee7e1c693cc5c4825344153ac774bd808ac94b)), closes [#2058](https://github.com/bamiyanapp/dev-standards/issues/2058) [#2058](https://github.com/bamiyanapp/dev-standards/issues/2058)

## [2.238.1](https://github.com/bamiyanapp/dev-standards/compare/v2.238.0...v2.238.1) (2026-12-24)


### Bug Fixes

* **auto-pickup:** 着手の判定（gate）が、「依存: #N」の依存先が開いている間は、着手しない ([#2085](https://github.com/bamiyanapp/dev-standards/issues/2085)) ([74b5fd5](https://github.com/bamiyanapp/dev-standards/commit/74b5fd5ca829053524d4bb92942e14d939e37575)), closes [#2073](https://github.com/bamiyanapp/dev-standards/issues/2073) [#2074](https://github.com/bamiyanapp/dev-standards/issues/2074)

# [2.238.0](https://github.com/bamiyanapp/dev-standards/compare/v2.237.0...v2.238.0) (2026-12-24)


### Features

* **skills:** operation-modes の協業モードを、自動運行フラグの付与までで完了とする ([#2066](https://github.com/bamiyanapp/dev-standards/issues/2066)) ([012a253](https://github.com/bamiyanapp/dev-standards/commit/012a2536dc7386cf2517b688ff3840e785857494))

# [2.237.0](https://github.com/bamiyanapp/dev-standards/compare/v2.236.0...v2.237.0) (2026-12-24)


### Features

* **ci:** 自動着手のモデルを、Opusにする（入力 model を足す） ([#2053](https://github.com/bamiyanapp/dev-standards/issues/2053)) ([e2597a6](https://github.com/bamiyanapp/dev-standards/commit/e2597a696cda8061202fc5da8d886dbe2d9f8f62)), closes [#2052](https://github.com/bamiyanapp/dev-standards/issues/2052)

# [2.236.0](https://github.com/bamiyanapp/dev-standards/compare/v2.235.0...v2.236.0) (2026-12-24)


### Features

* **claude:** 自動着手は、オーナー自身が投稿し、オーナー自身がラベルを付けたイシューだけを対象にする（[#2039](https://github.com/bamiyanapp/dev-standards/issues/2039)） ([#2040](https://github.com/bamiyanapp/dev-standards/issues/2040)) ([da393b4](https://github.com/bamiyanapp/dev-standards/commit/da393b42d49f7da044c93416329cbe7da9b34267))

# [2.235.0](https://github.com/bamiyanapp/dev-standards/compare/v2.234.0...v2.235.0) (2026-12-24)


### Features

* 他のアプリもどうぞ（ハブページへのリンク）をモダナイズ観点に追加する ([#2038](https://github.com/bamiyanapp/dev-standards/issues/2038)) ([0b210c4](https://github.com/bamiyanapp/dev-standards/commit/0b210c45221a3d6482f0e3fcc8db04af8073dbaa)), closes [#1977](https://github.com/bamiyanapp/dev-standards/issues/1977)

# [2.234.0](https://github.com/bamiyanapp/dev-standards/compare/v2.233.0...v2.234.0) (2026-12-24)


### Features

* **modernize:** 観点「Claudeの自動着手」を足し、監査で未達をIssue化できるようにする ([#2035](https://github.com/bamiyanapp/dev-standards/issues/2035)) ([9dbc80d](https://github.com/bamiyanapp/dev-standards/commit/9dbc80d734b03ec0c4d553db4486464ad8a44b96)), closes [#2034](https://github.com/bamiyanapp/dev-standards/issues/2034)

# [2.233.0](https://github.com/bamiyanapp/dev-standards/compare/v2.232.0...v2.233.0) (2026-12-24)


### Features

* **shared/ui:** ShareButton.jsxに型定義（ShareButton.d.ts）を置く ([#2029](https://github.com/bamiyanapp/dev-standards/issues/2029)) ([62b6d7e](https://github.com/bamiyanapp/dev-standards/commit/62b6d7edbd10761e2ecd770de8fc24d2fa88bfdc)), closes [#1927](https://github.com/bamiyanapp/dev-standards/issues/1927) [#1878](https://github.com/bamiyanapp/dev-standards/issues/1878)

# [2.232.0](https://github.com/bamiyanapp/dev-standards/compare/v2.231.0...v2.232.0) (2026-12-24)


### Features

* **workflows:** 待機したイシューを自動で拾い直し、上限を10件にし、設定手順をまとめる ([#2027](https://github.com/bamiyanapp/dev-standards/issues/2027)) ([bce8e6c](https://github.com/bamiyanapp/dev-standards/commit/bce8e6c9c6903364ec641e62640ecb3025df2b2c)), closes [#2007](https://github.com/bamiyanapp/dev-standards/issues/2007)

# [2.231.0](https://github.com/bamiyanapp/dev-standards/compare/v2.230.1...v2.231.0) (2026-12-24)


### Features

* **workflows:** Claudeが検査とSkillを使い、通ってからPRを出せるようにする ([#2021](https://github.com/bamiyanapp/dev-standards/issues/2021)) ([ca780eb](https://github.com/bamiyanapp/dev-standards/commit/ca780ebe24e9b22a82e5a4310954c2fbf873239b)), closes [#2020](https://github.com/bamiyanapp/dev-standards/issues/2020)

## [2.230.1](https://github.com/bamiyanapp/dev-standards/compare/v2.230.0...v2.230.1) (2026-12-24)


### Bug Fixes

* **workflows:** Claudeが作るPR・コミットを日本語にし、実行していない検査を書かない ([#2014](https://github.com/bamiyanapp/dev-standards/issues/2014)) ([668ad2d](https://github.com/bamiyanapp/dev-standards/commit/668ad2d1b45c5d751a8f18daf00bbaf952b82cbc)), closes [#2013](https://github.com/bamiyanapp/dev-standards/issues/2013)

# [2.230.0](https://github.com/bamiyanapp/dev-standards/compare/v2.229.0...v2.230.0) (2026-12-24)


### Features

* **workflows:** ラベルを付けたイシューへ、自動で着手し、PRまで作る ([#2006](https://github.com/bamiyanapp/dev-standards/issues/2006)) ([7fa1b98](https://github.com/bamiyanapp/dev-standards/commit/7fa1b985c223d47af9398458309d1e1361136fd6)), closes [#2005](https://github.com/bamiyanapp/dev-standards/issues/2005)

# [2.229.0](https://github.com/bamiyanapp/dev-standards/compare/v2.228.0...v2.229.0) (2026-12-24)


### Features

* **workflows:** [@claude](https://github.com/claude) の実装の依頼で、PRの作成まで行えるようにする ([#2002](https://github.com/bamiyanapp/dev-standards/issues/2002)) ([126bfce](https://github.com/bamiyanapp/dev-standards/commit/126bfce2a97543cf43e80b5d051a30abce495313)), closes [#2001](https://github.com/bamiyanapp/dev-standards/issues/2001)

# [2.228.0](https://github.com/bamiyanapp/dev-standards/compare/v2.227.2...v2.228.0) (2026-12-24)


### Features

* **workflows:** 失敗の診断に、トークンの形の確認を足す ([#1996](https://github.com/bamiyanapp/dev-standards/issues/1996)) ([620d738](https://github.com/bamiyanapp/dev-standards/commit/620d738cc40b6337d0ff79d444c75797224b4087)), closes [#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)

## [2.227.2](https://github.com/bamiyanapp/dev-standards/compare/v2.227.1...v2.227.2) (2026-12-24)


### Bug Fixes

* **workflows:** 失敗の診断で、resultの本文を先頭に出す ([#1994](https://github.com/bamiyanapp/dev-standards/issues/1994)) ([b190c86](https://github.com/bamiyanapp/dev-standards/commit/b190c86b692fa3a46c71c09de0165bcd45fe2e05)), closes [#1992](https://github.com/bamiyanapp/dev-standards/issues/1992) [#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)

## [2.227.1](https://github.com/bamiyanapp/dev-standards/compare/v2.227.0...v2.227.1) (2026-12-24)


### Bug Fixes

* **workflows:** 失敗の原因を、注釈とログにも出す ([#1992](https://github.com/bamiyanapp/dev-standards/issues/1992)) ([dcb2d19](https://github.com/bamiyanapp/dev-standards/commit/dcb2d196734a64bbec1b1f100ff3b70c7c861c32)), closes [#1990](https://github.com/bamiyanapp/dev-standards/issues/1990) [#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)

# [2.227.0](https://github.com/bamiyanapp/dev-standards/compare/v2.226.1...v2.227.0) (2026-12-24)


### Features

* **workflows:** Claudeの実行が失敗したとき、原因をJob Summaryに出す ([#1990](https://github.com/bamiyanapp/dev-standards/issues/1990)) ([73fc170](https://github.com/bamiyanapp/dev-standards/commit/73fc1708bc85abcb22e6c595df955b5846127713)), closes [#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)

## [2.226.1](https://github.com/bamiyanapp/dev-standards/compare/v2.226.0...v2.226.1) (2026-12-24)


### Bug Fixes

* **workflows:** [@claude](https://github.com/claude)の起動を、コメントの先頭に合言葉があるときだけにする ([#1988](https://github.com/bamiyanapp/dev-standards/issues/1988)) ([fd3c92d](https://github.com/bamiyanapp/dev-standards/commit/fd3c92d13d167d6f1d77398b0e21a2be30b23e01)), closes [#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)

# [2.226.0](https://github.com/bamiyanapp/dev-standards/compare/v2.225.1...v2.226.0) (2026-12-24)


### Features

* **workflows:** [@claude](https://github.com/claude) メンションに応答する reusable workflow を追加する（[#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)） ([#1985](https://github.com/bamiyanapp/dev-standards/issues/1985)) ([41f8d3e](https://github.com/bamiyanapp/dev-standards/commit/41f8d3e76d32b5447c1cedfb17f37a0c4b2bad0c))

## [2.225.1](https://github.com/bamiyanapp/dev-standards/compare/v2.225.0...v2.225.1) (2026-12-24)


### Bug Fixes

* **textlint:** 二重バックティックのドキュメント参照もリンク漏れとして検知する ([#1983](https://github.com/bamiyanapp/dev-standards/issues/1983)) ([1917aa9](https://github.com/bamiyanapp/dev-standards/commit/1917aa96fcfe4f199265d20abfdcc87bb9f15cf0))

# [2.225.0](https://github.com/bamiyanapp/dev-standards/compare/v2.224.0...v2.225.0) (2026-12-24)


### Features

* **shared-ui:** 「他のアプリもどうぞ」共通部品を追加しアプリ一覧へ4件を載せる ([#1979](https://github.com/bamiyanapp/dev-standards/issues/1979)) ([ae7ced1](https://github.com/bamiyanapp/dev-standards/commit/ae7ced1c1b19139a89d05203638475dc03497db9)), closes [#1977](https://github.com/bamiyanapp/dev-standards/issues/1977)

# [2.224.0](https://github.com/bamiyanapp/dev-standards/compare/v2.223.2...v2.224.0) (2026-12-23)


### Features

* add a short-window option to dailyRateLimit ([#1975](https://github.com/bamiyanapp/dev-standards/issues/1975)) ([005bf4f](https://github.com/bamiyanapp/dev-standards/commit/005bf4f9fdbabdea4ed98837ed8b31ee3529e108))

## [2.223.2](https://github.com/bamiyanapp/dev-standards/compare/v2.223.1...v2.223.2) (2026-12-23)


### Bug Fixes

* **ci:** チェックの集約へテストjobを含め、テスト失敗が赤く見えるようにする ([#1971](https://github.com/bamiyanapp/dev-standards/issues/1971)) ([c1352b3](https://github.com/bamiyanapp/dev-standards/commit/c1352b3e9d2ab75af0667b2b89f98cf2c132403b)), closes [#1919](https://github.com/bamiyanapp/dev-standards/issues/1919)

## [2.223.1](https://github.com/bamiyanapp/dev-standards/compare/v2.223.0...v2.223.1) (2026-12-23)


### Bug Fixes

* **ci:** 承認起点のマージにも、コードスキャンの確認を入れる ([#1970](https://github.com/bamiyanapp/dev-standards/issues/1970)) ([b9756cf](https://github.com/bamiyanapp/dev-standards/commit/b9756cfccd18c00e94b2c2551bd76d9bde6af3ae)), closes [#1961](https://github.com/bamiyanapp/dev-standards/issues/1961)

# [2.223.0](https://github.com/bamiyanapp/dev-standards/compare/v2.222.1...v2.223.0) (2026-12-23)


### Features

* **ci:** 自動マージの前に、コードスキャン（CodeQL）の結果を確かめる ([#1967](https://github.com/bamiyanapp/dev-standards/issues/1967)) ([2054035](https://github.com/bamiyanapp/dev-standards/commit/20540355881ba72126700dacc615fdc0f980a9fc)), closes [#1961](https://github.com/bamiyanapp/dev-standards/issues/1961)

## [2.222.1](https://github.com/bamiyanapp/dev-standards/compare/v2.222.0...v2.222.1) (2026-12-23)


### Bug Fixes

* **shared:** LLM応答の説明文にある括弧をJSON開始と誤認しても本体を救済する ([#1965](https://github.com/bamiyanapp/dev-standards/issues/1965)) ([4a3037b](https://github.com/bamiyanapp/dev-standards/commit/4a3037be790d253bf2f0a18faf98c8df3d251e78)), closes [#1832](https://github.com/bamiyanapp/dev-standards/issues/1832)

# [2.222.0](https://github.com/bamiyanapp/dev-standards/compare/v2.221.0...v2.222.0) (2026-12-23)


### Features

* **skills:** operation-modes に、協業モードの線引きと自動運行への受け渡しを足す ([#1962](https://github.com/bamiyanapp/dev-standards/issues/1962)) ([898c640](https://github.com/bamiyanapp/dev-standards/commit/898c640b61b19d85f7fa3d7ade2b8e014191be27)), closes [#1960](https://github.com/bamiyanapp/dev-standards/issues/1960)

# [2.221.0](https://github.com/bamiyanapp/dev-standards/compare/v2.220.4...v2.221.0) (2026-12-23)


### Features

* 開発の運転モード（自動運行・協業）のSkillを追加（[#1949](https://github.com/bamiyanapp/dev-standards/issues/1949)） ([#1950](https://github.com/bamiyanapp/dev-standards/issues/1950)) ([5b14fff](https://github.com/bamiyanapp/dev-standards/commit/5b14fff94839e465aa249329d8a5a48c8f8e861e))

## [2.220.4](https://github.com/bamiyanapp/dev-standards/compare/v2.220.3...v2.220.4) (2026-12-23)


### Bug Fixes

* **audit:** backend/ 以外の構成のバックエンドを、対象外と誤判定しない ([#1939](https://github.com/bamiyanapp/dev-standards/issues/1939)) ([f00d0d2](https://github.com/bamiyanapp/dev-standards/commit/f00d0d2dcaafea8fea51ab9759d4cbf7fe1ecc72)), closes [#1934](https://github.com/bamiyanapp/dev-standards/issues/1934) [#1934](https://github.com/bamiyanapp/dev-standards/issues/1934)

## [2.220.3](https://github.com/bamiyanapp/dev-standards/compare/v2.220.2...v2.220.3) (2026-12-23)


### Bug Fixes

* **ci:** サブディレクトリのlockfileでも、依存更新のSBOMを生成する ([#1941](https://github.com/bamiyanapp/dev-standards/issues/1941)) ([28121d6](https://github.com/bamiyanapp/dev-standards/commit/28121d6e88517dea93647d106f14cdf6d3754f9b)), closes [#1936](https://github.com/bamiyanapp/dev-standards/issues/1936)

## [2.220.2](https://github.com/bamiyanapp/dev-standards/compare/v2.220.1...v2.220.2) (2026-12-23)


### Bug Fixes

* **audit:** Renovateの判定で、共有プリセットの継承を達成と見なす ([#1938](https://github.com/bamiyanapp/dev-standards/issues/1938)) ([9227675](https://github.com/bamiyanapp/dev-standards/commit/922767543528224bc0144970bdc4039aab568209)), closes [#1935](https://github.com/bamiyanapp/dev-standards/issues/1935)

## [2.220.1](https://github.com/bamiyanapp/dev-standards/compare/v2.220.0...v2.220.1) (2026-12-20)


### Bug Fixes

* **site:** リダイレクトページのURLでscript要素を閉じられないようにし生成を固定する ([#1922](https://github.com/bamiyanapp/dev-standards/issues/1922)) ([#1923](https://github.com/bamiyanapp/dev-standards/issues/1923)) ([0cafb84](https://github.com/bamiyanapp/dev-standards/commit/0cafb84e0b23b3430a6a234f9026e1e99dac6621))

# [2.220.0](https://github.com/bamiyanapp/dev-standards/compare/v2.219.4...v2.220.0) (2026-12-19)


### Features

* **pwa:** sw.jsのナビゲーション戦略を設定で選べるようにする（stale-while-revalidateを足す） ([#1911](https://github.com/bamiyanapp/dev-standards/issues/1911)) ([6b9e0a9](https://github.com/bamiyanapp/dev-standards/commit/6b9e0a9cb02372fd896fd597e0a775203c5e76ea)), closes [#1910](https://github.com/bamiyanapp/dev-standards/issues/1910) [bamiyanapp/examination#175](https://github.com/bamiyanapp/examination/issues/175)

## [2.219.4](https://github.com/bamiyanapp/dev-standards/compare/v2.219.3...v2.219.4) (2026-12-18)


### Bug Fixes

* **audit:** judge multi-package job names such as 単体 (frontend) ([#1896](https://github.com/bamiyanapp/dev-standards/issues/1896)) ([5cd2c1f](https://github.com/bamiyanapp/dev-standards/commit/5cd2c1fc1c16227a57f3f873172b9263e15ce3dc)), closes [#201](https://github.com/bamiyanapp/dev-standards/issues/201)
* **ci:** show the root package job as 単体 (ルート) instead of 単体 (.) ([#1898](https://github.com/bamiyanapp/dev-standards/issues/1898)) ([432f840](https://github.com/bamiyanapp/dev-standards/commit/432f8405a76ebf3509b01191a18210bc6074a42b))

## [2.219.3](https://github.com/bamiyanapp/dev-standards/compare/v2.219.2...v2.219.3) (2026-12-18)


### Bug Fixes

* **a11y:** BackToTopをランドマーク（nav）に入れ、axeのregion違反を解消する（[#1890](https://github.com/bamiyanapp/dev-standards/issues/1890)） ([#1891](https://github.com/bamiyanapp/dev-standards/issues/1891)) ([76a8ceb](https://github.com/bamiyanapp/dev-standards/commit/76a8ceb2c118e87b7ff20b17d771742f93e94008)), closes [bamiyanapp/examination#1265](https://github.com/bamiyanapp/examination/issues/1265)

## [2.219.2](https://github.com/bamiyanapp/dev-standards/compare/v2.219.1...v2.219.2) (2026-12-18)


### Bug Fixes

* **ci:** use fixed names for the single-config unit jobs and ship [#1885](https://github.com/bamiyanapp/dev-standards/issues/1885) and [#1886](https://github.com/bamiyanapp/dev-standards/issues/1886) ([#1888](https://github.com/bamiyanapp/dev-standards/issues/1888)) ([2b36211](https://github.com/bamiyanapp/dev-standards/commit/2b3621106e20b70a35ce44ad1357ac578b4376b6))

## [2.219.1](https://github.com/bamiyanapp/dev-standards/compare/v2.219.0...v2.219.1) (2026-12-18)


### Bug Fixes

* **renovate:** sass v2はBootstrapのSCSSがコンパイルできないため2.0.0未満に保留する ([#1871](https://github.com/bamiyanapp/dev-standards/issues/1871)) ([7f7dcbe](https://github.com/bamiyanapp/dev-standards/commit/7f7dcbe550b69a1a937858a73daad906bacbc496))

# [2.219.0](https://github.com/bamiyanapp/dev-standards/compare/v2.218.2...v2.219.0) (2026-12-18)


### Features

* **shared:** ShareButtonへrenderModalを追加し表示差し替えを可能にする (Camp-Stock[#582](https://github.com/bamiyanapp/dev-standards/issues/582)) ([#1867](https://github.com/bamiyanapp/dev-standards/issues/1867)) ([4685ba1](https://github.com/bamiyanapp/dev-standards/commit/4685ba1cd8c0621c52a3505fe3ad1af8662b5d7d))

## [2.218.2](https://github.com/bamiyanapp/dev-standards/compare/v2.218.1...v2.218.2) (2026-12-18)


### Bug Fixes

* **pwa:** UpdateNotifierの純粋関数をupdateVersionCheck.jsへ分離する ([#1864](https://github.com/bamiyanapp/dev-standards/issues/1864)) ([3ce3556](https://github.com/bamiyanapp/dev-standards/commit/3ce355667c53811502c38d9d248f325640944b16)), closes [#1709](https://github.com/bamiyanapp/dev-standards/issues/1709)

## [2.218.1](https://github.com/bamiyanapp/dev-standards/compare/v2.218.0...v2.218.1) (2026-12-18)


### Bug Fixes

* **ci:** 走査スクリプトのsymlink対策とtheme-init.js共通化 ([#1844](https://github.com/bamiyanapp/dev-standards/issues/1844), [#1843](https://github.com/bamiyanapp/dev-standards/issues/1843)) ([#1855](https://github.com/bamiyanapp/dev-standards/issues/1855)) ([f9c2c37](https://github.com/bamiyanapp/dev-standards/commit/f9c2c371e481c1a400abc27ae66190fe75509360))

# [2.218.0](https://github.com/bamiyanapp/dev-standards/compare/v2.217.0...v2.218.0) (2026-12-18)


### Features

* 進められる変更をまとめる ([#1860](https://github.com/bamiyanapp/dev-standards/issues/1860)) ([a6c3732](https://github.com/bamiyanapp/dev-standards/commit/a6c3732071de39119dc76700d5ef0d5252927d59))

# [2.217.0](https://github.com/bamiyanapp/dev-standards/compare/v2.216.2...v2.217.0) (2026-12-18)


### Features

* 進められる変更をまとめる ([#1856](https://github.com/bamiyanapp/dev-standards/issues/1856)) ([ec2eb5c](https://github.com/bamiyanapp/dev-standards/commit/ec2eb5c4dcb16d87aad3f13d410dfc9878b40bc6)), closes [#1724](https://github.com/bamiyanapp/dev-standards/issues/1724)

## [2.216.2](https://github.com/bamiyanapp/dev-standards/compare/v2.216.1...v2.216.2) (2026-12-17)


### Bug Fixes

* RenovateのminimumReleaseAgeを0日にする ([#1852](https://github.com/bamiyanapp/dev-standards/issues/1852)) ([6383582](https://github.com/bamiyanapp/dev-standards/commit/6383582c0a28f5b82767df3fd2c4611620151b87)), closes [#1755](https://github.com/bamiyanapp/dev-standards/issues/1755)

## [2.216.1](https://github.com/bamiyanapp/dev-standards/compare/v2.216.0...v2.216.1) (2026-12-17)


### Bug Fixes

* 共有ファイルのlint違反を直す ([#1849](https://github.com/bamiyanapp/dev-standards/issues/1849)) ([8f2e971](https://github.com/bamiyanapp/dev-standards/commit/8f2e97170a0e0ff922c4c2c385f09dfe146b0413))

# [2.216.0](https://github.com/bamiyanapp/dev-standards/compare/v2.215.0...v2.216.0) (2026-12-17)


### Features

* 競合解消済みの変更をまとめる ([#1845](https://github.com/bamiyanapp/dev-standards/issues/1845)) ([7276f00](https://github.com/bamiyanapp/dev-standards/commit/7276f007374861ceebac3787bd0ec07c376df778)), closes [#1832](https://github.com/bamiyanapp/dev-standards/issues/1832)

# [2.215.0](https://github.com/bamiyanapp/dev-standards/compare/v2.214.0...v2.215.0) (2026-12-17)


### Features

* 個別プロジェクトの共通ノウハウ移行と健全性チェック改善をまとめる ([#1840](https://github.com/bamiyanapp/dev-standards/issues/1840)) ([7a0359c](https://github.com/bamiyanapp/dev-standards/commit/7a0359cf41dfa26b02b03acee371ad09f4e363bf)), closes [#1832](https://github.com/bamiyanapp/dev-standards/issues/1832) [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658)

# [2.214.0](https://github.com/bamiyanapp/dev-standards/compare/v2.213.1...v2.214.0) (2026-12-17)


### Features

* **shared:** バックフィル・レート制限の包み・CORS判定を、共通部品にする ([#1838](https://github.com/bamiyanapp/dev-standards/issues/1838)) ([9b319cd](https://github.com/bamiyanapp/dev-standards/commit/9b319cdbaea40a740623c96efc2eac2c71897c8b)), closes [#1816](https://github.com/bamiyanapp/dev-standards/issues/1816) [#1748](https://github.com/bamiyanapp/dev-standards/issues/1748) [#1698](https://github.com/bamiyanapp/dev-standards/issues/1698) [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658) [#1802](https://github.com/bamiyanapp/dev-standards/issues/1802) [#1821](https://github.com/bamiyanapp/dev-standards/issues/1821) [#1833](https://github.com/bamiyanapp/dev-standards/issues/1833) [#1834](https://github.com/bamiyanapp/dev-standards/issues/1834) [#1835](https://github.com/bamiyanapp/dev-standards/issues/1835)

## [2.213.1](https://github.com/bamiyanapp/dev-standards/compare/v2.213.0...v2.213.1) (2026-12-17)


### Bug Fixes

* consumer-ci-healthにSECURITY.md確認などを追加する ([#1830](https://github.com/bamiyanapp/dev-standards/issues/1830)) ([eedded4](https://github.com/bamiyanapp/dev-standards/commit/eedded48245b0515481d3fa6cfc14a0b3689753a)), closes [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658)

# [2.213.0](https://github.com/bamiyanapp/dev-standards/compare/v2.212.0...v2.213.0) (2026-12-17)


### Features

* **ci:** consumer-health警告追加とUpdateNotifier誤検知防止などをまとめる ([#1827](https://github.com/bamiyanapp/dev-standards/issues/1827)) ([6f84f59](https://github.com/bamiyanapp/dev-standards/commit/6f84f59a0626b0bbb4602179ffc8e50e7c63849b)), closes [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658) [#1709](https://github.com/bamiyanapp/dev-standards/issues/1709) [#1743](https://github.com/bamiyanapp/dev-standards/issues/1743) [#1755](https://github.com/bamiyanapp/dev-standards/issues/1755) [#1648](https://github.com/bamiyanapp/dev-standards/issues/1648) [#649](https://github.com/bamiyanapp/dev-standards/issues/649)

# [2.212.0](https://github.com/bamiyanapp/dev-standards/compare/v2.211.0...v2.212.0) (2026-12-17)


### Features

* **ci:** preflight改善とdocs一覧の実態反映、テスト追加をまとめる ([#1825](https://github.com/bamiyanapp/dev-standards/issues/1825)) ([b632f99](https://github.com/bamiyanapp/dev-standards/commit/b632f9915d8276e4c50564fe37c93575830aade6)), closes [#1824](https://github.com/bamiyanapp/dev-standards/issues/1824)

# [2.211.0](https://github.com/bamiyanapp/dev-standards/compare/v2.210.1...v2.211.0) (2026-12-17)


### Features

* **ci:** 承認をきっかけに、CIが通ったPRを自動でマージする ([#1822](https://github.com/bamiyanapp/dev-standards/issues/1822)) ([c0686c4](https://github.com/bamiyanapp/dev-standards/commit/c0686c4ab5492ea549577def616127638eb45c76)), closes [#1816](https://github.com/bamiyanapp/dev-standards/issues/1816) [#1748](https://github.com/bamiyanapp/dev-standards/issues/1748) [#1698](https://github.com/bamiyanapp/dev-standards/issues/1698) [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658) [#1802](https://github.com/bamiyanapp/dev-standards/issues/1802) [#1821](https://github.com/bamiyanapp/dev-standards/issues/1821)

## [2.210.1](https://github.com/bamiyanapp/dev-standards/compare/v2.210.0...v2.210.1) (2026-12-17)


### Bug Fixes

* **ci:** 承認待ちの正常終了とマージ後workflow起動を追加する ([#1817](https://github.com/bamiyanapp/dev-standards/issues/1817)) ([99cae62](https://github.com/bamiyanapp/dev-standards/commit/99cae62bf7ec39c875bda3bf12b7b6ddcdf24763)), closes [#1816](https://github.com/bamiyanapp/dev-standards/issues/1816) [#1748](https://github.com/bamiyanapp/dev-standards/issues/1748) [#1698](https://github.com/bamiyanapp/dev-standards/issues/1698) [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658) [#1802](https://github.com/bamiyanapp/dev-standards/issues/1802)

# [2.210.0](https://github.com/bamiyanapp/dev-standards/compare/v2.209.0...v2.210.0) (2026-12-16)


### Features

* **ci:** 波及の大きい経路の変更を要約するスクリプトを追加する ([#1813](https://github.com/bamiyanapp/dev-standards/issues/1813)) ([09943bf](https://github.com/bamiyanapp/dev-standards/commit/09943bf5ccb74e47994d842c893d0ce4a63799d0)), closes [#1755](https://github.com/bamiyanapp/dev-standards/issues/1755)

# [2.209.0](https://github.com/bamiyanapp/dev-standards/compare/v2.208.1...v2.209.0) (2026-12-16)


### Features

* **ci:** リトライで通った不安定なテストを一覧にする ([#1812](https://github.com/bamiyanapp/dev-standards/issues/1812)) ([a32d6de](https://github.com/bamiyanapp/dev-standards/commit/a32d6de5198052bd2e6409500545a9f5c0c703fe)), closes [#1743](https://github.com/bamiyanapp/dev-standards/issues/1743)

## [2.208.1](https://github.com/bamiyanapp/dev-standards/compare/v2.208.0...v2.208.1) (2026-12-16)


### Bug Fixes

* **ci:** 承認待ちの正常終了とマージ後workflow起動を追加する ([#1810](https://github.com/bamiyanapp/dev-standards/issues/1810)) ([83975fb](https://github.com/bamiyanapp/dev-standards/commit/83975fb022f0cf9997c6fefb7afc172d5145b588)), closes [#1748](https://github.com/bamiyanapp/dev-standards/issues/1748) [#1698](https://github.com/bamiyanapp/dev-standards/issues/1698) [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658)

# [2.208.0](https://github.com/bamiyanapp/dev-standards/compare/v2.207.3...v2.208.0) (2026-12-16)


### Features

* **ci:** consumer-ci-healthで参照側のリポジトリ設定を読む ([#1808](https://github.com/bamiyanapp/dev-standards/issues/1808)) ([31ac614](https://github.com/bamiyanapp/dev-standards/commit/31ac61480b5cb04de84f122b5923d8e914a388b7)), closes [#1658](https://github.com/bamiyanapp/dev-standards/issues/1658)

## [2.207.3](https://github.com/bamiyanapp/dev-standards/compare/v2.207.2...v2.207.3) (2026-12-16)


### Bug Fixes

* **ci:** 必須レビュー承認待ちで自動マージを失敗にしない ([#1804](https://github.com/bamiyanapp/dev-standards/issues/1804)) ([30b53c9](https://github.com/bamiyanapp/dev-standards/commit/30b53c999c2aa656fbb72ea3a35f7c53ec0bcc4b)), closes [#1802](https://github.com/bamiyanapp/dev-standards/issues/1802)

## [2.207.2](https://github.com/bamiyanapp/dev-standards/compare/v2.207.1...v2.207.2) (2026-12-16)


### Bug Fixes

* **ci:** semantic-releaseプラグインのメジャー更新も保留する ([#1803](https://github.com/bamiyanapp/dev-standards/issues/1803)) ([413a710](https://github.com/bamiyanapp/dev-standards/commit/413a71062724eee8d10d271cb38c39f15ec239fd)), closes [#1674](https://github.com/bamiyanapp/dev-standards/issues/1674)

## [2.207.1](https://github.com/bamiyanapp/dev-standards/compare/v2.207.0...v2.207.1) (2026-12-16)


### Bug Fixes

* **ci:** 共有プリセットでdev-standards更新を束ね、semantic-release v26を保留する ([#1800](https://github.com/bamiyanapp/dev-standards/issues/1800)) ([efbb544](https://github.com/bamiyanapp/dev-standards/commit/efbb544a7c91598353b89535ff9def1f748fee21)), closes [#1674](https://github.com/bamiyanapp/dev-standards/issues/1674)

# [2.207.0](https://github.com/bamiyanapp/dev-standards/compare/v2.206.0...v2.207.0) (2026-12-16)


### Features

* **e2e:** スクリーンショット撮影のCommonJS版を追加する ([#1792](https://github.com/bamiyanapp/dev-standards/issues/1792)) ([c02111d](https://github.com/bamiyanapp/dev-standards/commit/c02111d9594f30e88d3651f9e796dc0184336a53)), closes [#1697](https://github.com/bamiyanapp/dev-standards/issues/1697) [#1697](https://github.com/bamiyanapp/dev-standards/issues/1697)

# [2.206.0](https://github.com/bamiyanapp/dev-standards/compare/v2.205.0...v2.206.0) (2026-12-16)


### Features

* **docs:** LINEログイン認証パターンを追加し、allow全許可の方針を明記する ([#1797](https://github.com/bamiyanapp/dev-standards/issues/1797)) ([48a1a81](https://github.com/bamiyanapp/dev-standards/commit/48a1a81f5c29aab2023465f3917e23fd58abfc25)), closes [#1696](https://github.com/bamiyanapp/dev-standards/issues/1696) [#1765](https://github.com/bamiyanapp/dev-standards/issues/1765)

# [2.205.0](https://github.com/bamiyanapp/dev-standards/compare/v2.204.7...v2.205.0) (2026-12-16)


### Bug Fixes

* **pwa:** APIキャッシュ除外と、sw.jsが変わらない更新の検知を追加する ([#1795](https://github.com/bamiyanapp/dev-standards/issues/1795)) ([cdbf55f](https://github.com/bamiyanapp/dev-standards/commit/cdbf55fc2c56e3f6573602ecdea7999f313bd4a7)), closes [#1710](https://github.com/bamiyanapp/dev-standards/issues/1710) [#1709](https://github.com/bamiyanapp/dev-standards/issues/1709)


### Features

* **ci:** Renovate猶予・SHA固定とCI限定テストリトライを標準化する ([#1794](https://github.com/bamiyanapp/dev-standards/issues/1794)) ([2bcc350](https://github.com/bamiyanapp/dev-standards/commit/2bcc3506a4697acacbe6e1385c0a7f17bb8c7fe5)), closes [#1755](https://github.com/bamiyanapp/dev-standards/issues/1755) [#1639](https://github.com/bamiyanapp/dev-standards/issues/1639) [#1743](https://github.com/bamiyanapp/dev-standards/issues/1743)

## [2.204.7](https://github.com/bamiyanapp/dev-standards/compare/v2.204.6...v2.204.7) (2026-12-16)


### Bug Fixes

* **docs:** CSP標準にinline-speculation-rulesの記載を追加する ([#1788](https://github.com/bamiyanapp/dev-standards/issues/1788)) ([475c238](https://github.com/bamiyanapp/dev-standards/commit/475c2382d8f7ec9ce384004578a522ae39202364)), closes [#1742](https://github.com/bamiyanapp/dev-standards/issues/1742)

## [2.204.6](https://github.com/bamiyanapp/dev-standards/compare/v2.204.5...v2.204.6) (2026-12-16)


### Bug Fixes

* **ci:** 壊れたsymlinkでCDN検査が止まらないようにする ([#1786](https://github.com/bamiyanapp/dev-standards/issues/1786)) ([c8fd9da](https://github.com/bamiyanapp/dev-standards/commit/c8fd9da89432c64fb68e79af8a2609707ac7e8ca)), closes [#1717](https://github.com/bamiyanapp/dev-standards/issues/1717)

## [2.204.5](https://github.com/bamiyanapp/dev-standards/compare/v2.204.4...v2.204.5) (2026-12-16)


### Bug Fixes

* **ci:** managerFilePatternsの書式誤りを警告し、設定の読み取りを直す ([#1784](https://github.com/bamiyanapp/dev-standards/issues/1784)) ([c8119d3](https://github.com/bamiyanapp/dev-standards/commit/c8119d37e6c872e7187ea2a0c46763ca9af1ef52)), closes [#1675](https://github.com/bamiyanapp/dev-standards/issues/1675)

## [2.204.4](https://github.com/bamiyanapp/dev-standards/compare/v2.204.3...v2.204.4) (2026-12-16)


### Bug Fixes

* **ci:** サブディレクトリのロックファイルをメール直書き検知から除外する ([#1781](https://github.com/bamiyanapp/dev-standards/issues/1781)) ([9eefe94](https://github.com/bamiyanapp/dev-standards/commit/9eefe949d3eec52a45089c6ee6b2db1c9c7efcec)), closes [#1731](https://github.com/bamiyanapp/dev-standards/issues/1731)

## [2.204.3](https://github.com/bamiyanapp/dev-standards/compare/v2.204.2...v2.204.3) (2026-12-16)


### Bug Fixes

* **ci:** github-scriptの式を、env経由へ直し、zizmorの失敗の対象を広げる ([#1779](https://github.com/bamiyanapp/dev-standards/issues/1779)) ([b3bfe53](https://github.com/bamiyanapp/dev-standards/commit/b3bfe53ec996ff5e31ae97990be2e93bf28f2027)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753) [#1760](https://github.com/bamiyanapp/dev-standards/issues/1760) [#1763](https://github.com/bamiyanapp/dev-standards/issues/1763) [#1754](https://github.com/bamiyanapp/dev-standards/issues/1754) [#1756](https://github.com/bamiyanapp/dev-standards/issues/1756) [#1757](https://github.com/bamiyanapp/dev-standards/issues/1757) [#1772](https://github.com/bamiyanapp/dev-standards/issues/1772) [#1637](https://github.com/bamiyanapp/dev-standards/issues/1637) [#1775](https://github.com/bamiyanapp/dev-standards/issues/1775)

## [2.204.2](https://github.com/bamiyanapp/dev-standards/compare/v2.204.1...v2.204.2) (2026-12-15)


### Bug Fixes

* **ci:** runステップの式展開を、env経由へ直す（zizmor template-injection） ([#1776](https://github.com/bamiyanapp/dev-standards/issues/1776)) ([f89c366](https://github.com/bamiyanapp/dev-standards/commit/f89c366cda953ffce25e2e274a19f649a0a1ad6f)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753) [#1760](https://github.com/bamiyanapp/dev-standards/issues/1760) [#1763](https://github.com/bamiyanapp/dev-standards/issues/1763) [#1754](https://github.com/bamiyanapp/dev-standards/issues/1754) [#1756](https://github.com/bamiyanapp/dev-standards/issues/1756) [#1757](https://github.com/bamiyanapp/dev-standards/issues/1757) [#1772](https://github.com/bamiyanapp/dev-standards/issues/1772) [#1637](https://github.com/bamiyanapp/dev-standards/issues/1637) [#1775](https://github.com/bamiyanapp/dev-standards/issues/1775)

## [2.204.1](https://github.com/bamiyanapp/dev-standards/compare/v2.204.0...v2.204.1) (2026-12-15)


### Bug Fixes

* **actions:** npm_ignore_scripts有効時も、mermaid図のactionの依存は、スクリプトを実行する ([#1773](https://github.com/bamiyanapp/dev-standards/issues/1773)) ([cae6d7a](https://github.com/bamiyanapp/dev-standards/commit/cae6d7aab3fcb9b4f64602cd458d9d55d767a366)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753) [#1760](https://github.com/bamiyanapp/dev-standards/issues/1760) [#1763](https://github.com/bamiyanapp/dev-standards/issues/1763) [#1754](https://github.com/bamiyanapp/dev-standards/issues/1754) [#1756](https://github.com/bamiyanapp/dev-standards/issues/1756) [#1757](https://github.com/bamiyanapp/dev-standards/issues/1757) [#1772](https://github.com/bamiyanapp/dev-standards/issues/1772)

# [2.204.0](https://github.com/bamiyanapp/dev-standards/compare/v2.203.0...v2.204.0) (2026-12-15)


### Features

* **ci:** npmのインストールスクリプトを実行しない入力を追加する ([#1770](https://github.com/bamiyanapp/dev-standards/issues/1770)) ([bf5c36b](https://github.com/bamiyanapp/dev-standards/commit/bf5c36b00d3a3d2838a56c7ae12ce37d1a5e7f75)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753) [#1760](https://github.com/bamiyanapp/dev-standards/issues/1760) [#1763](https://github.com/bamiyanapp/dev-standards/issues/1763) [#1754](https://github.com/bamiyanapp/dev-standards/issues/1754) [#1756](https://github.com/bamiyanapp/dev-standards/issues/1756) [#1757](https://github.com/bamiyanapp/dev-standards/issues/1757)

# [2.203.0](https://github.com/bamiyanapp/dev-standards/compare/v2.202.0...v2.203.0) (2026-12-15)


### Features

* **ci:** dev-standards取得用のcheckoutで認証情報を残さず、zizmorに失敗モードを追加する ([#1768](https://github.com/bamiyanapp/dev-standards/issues/1768)) ([bef6c90](https://github.com/bamiyanapp/dev-standards/commit/bef6c90ffa40eb06cd5dbb9b7126aace943a5cb3)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753) [#1760](https://github.com/bamiyanapp/dev-standards/issues/1760) [#1763](https://github.com/bamiyanapp/dev-standards/issues/1763) [#1754](https://github.com/bamiyanapp/dev-standards/issues/1754) [#1756](https://github.com/bamiyanapp/dev-standards/issues/1756)

# [2.202.0](https://github.com/bamiyanapp/dev-standards/compare/v2.201.0...v2.202.0) (2026-12-15)


### Features

* **settings:** .claude/settings.jsonのdenyへ認証情報と実行形の禁止を追加する ([#1766](https://github.com/bamiyanapp/dev-standards/issues/1766)) ([13a3257](https://github.com/bamiyanapp/dev-standards/commit/13a325795918dd38751b6b3c130597b47b087b9c)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753) [#1760](https://github.com/bamiyanapp/dev-standards/issues/1760) [#1763](https://github.com/bamiyanapp/dev-standards/issues/1763) [#1754](https://github.com/bamiyanapp/dev-standards/issues/1754)

# [2.201.0](https://github.com/bamiyanapp/dev-standards/compare/v2.200.0...v2.201.0) (2026-12-15)


### Features

* **ci:** AI設定ファイルの変更を検知するjobをreusable-ciへ追加する ([#1759](https://github.com/bamiyanapp/dev-standards/issues/1759)) ([336e0d5](https://github.com/bamiyanapp/dev-standards/commit/336e0d5a396af09a940030644e6a725cdf274983)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752) [#1753](https://github.com/bamiyanapp/dev-standards/issues/1753)

# [2.200.0](https://github.com/bamiyanapp/dev-standards/compare/v2.199.2...v2.200.0) (2026-12-15)


### Features

* **docs:** AI設定ファイルを保護するCODEOWNERS雛形と基準を追加する ([#1758](https://github.com/bamiyanapp/dev-standards/issues/1758)) ([5392f65](https://github.com/bamiyanapp/dev-standards/commit/5392f6558fad754146e27b4e46552a8ddf802c2c)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682) [#1752](https://github.com/bamiyanapp/dev-standards/issues/1752)

## [2.199.2](https://github.com/bamiyanapp/dev-standards/compare/v2.199.1...v2.199.2) (2026-12-12)


### Bug Fixes

* reusable-ciのPRタイトル検証を現在のタイトルで行う ([#1740](https://github.com/bamiyanapp/dev-standards/issues/1740)) ([729a065](https://github.com/bamiyanapp/dev-standards/commit/729a065bfb4c83da95f771f842c22c03629bb648)), closes [#1733](https://github.com/bamiyanapp/dev-standards/issues/1733) [#1737](https://github.com/bamiyanapp/dev-standards/issues/1737) [#1739](https://github.com/bamiyanapp/dev-standards/issues/1739)

## [2.199.1](https://github.com/bamiyanapp/dev-standards/compare/v2.199.0...v2.199.1) (2026-12-12)


### Bug Fixes

* 共有Renovateプリセットにsemanticcommitsを追加する ([#1738](https://github.com/bamiyanapp/dev-standards/issues/1738)) ([66facad](https://github.com/bamiyanapp/dev-standards/commit/66facad869bf5f8e4e155896d305303c602b85c0)), closes [#1733](https://github.com/bamiyanapp/dev-standards/issues/1733) [#1737](https://github.com/bamiyanapp/dev-standards/issues/1737)

# [2.199.0](https://github.com/bamiyanapp/dev-standards/compare/v2.198.0...v2.199.0) (2026-12-10)


### Features

* **shared:** 運用アラームを、原因・影響・対応つきの日本語で通知する部品を足す ([#1727](https://github.com/bamiyanapp/dev-standards/issues/1727)) ([9585641](https://github.com/bamiyanapp/dev-standards/commit/9585641ccb6f11ad246234b5b701359bfb58af7b)), closes [#1724](https://github.com/bamiyanapp/dev-standards/issues/1724)

# [2.198.0](https://github.com/bamiyanapp/dev-standards/compare/v2.197.0...v2.198.0) (2026-12-10)


### Features

* **shared:** serverError の message を、呼び出し側で差し替えられるようにする ([#1726](https://github.com/bamiyanapp/dev-standards/issues/1726)) ([523b182](https://github.com/bamiyanapp/dev-standards/commit/523b182c5315645dddba0920ac89607e1cefa3e6)), closes [#1723](https://github.com/bamiyanapp/dev-standards/issues/1723) [#1724](https://github.com/bamiyanapp/dev-standards/issues/1724)

# [2.197.0](https://github.com/bamiyanapp/dev-standards/compare/v2.196.0...v2.197.0) (2026-12-10)


### Features

* **ci:** reusable-ciのE2E matrixに、並列数の上限（e2e_max_parallel）を足す ([#1722](https://github.com/bamiyanapp/dev-standards/issues/1722)) ([f864280](https://github.com/bamiyanapp/dev-standards/commit/f86428056de0fa39a6aff9d69f7f6a46e54ee5a7)), closes [#1721](https://github.com/bamiyanapp/dev-standards/issues/1721)

# [2.196.0](https://github.com/bamiyanapp/dev-standards/compare/v2.195.0...v2.196.0) (2026-12-10)


### Features

* **skills:** superpowersの5スキルを共通スキルとして取り込む ([#1719](https://github.com/bamiyanapp/dev-standards/issues/1719)) ([0b33172](https://github.com/bamiyanapp/dev-standards/commit/0b33172424d36e18d2419fc43cfda3722ffa637c)), closes [#1718](https://github.com/bamiyanapp/dev-standards/issues/1718)

# [2.195.0](https://github.com/bamiyanapp/dev-standards/compare/v2.194.0...v2.195.0) (2026-12-06)


### Features

* **ci:** 変更に関係するE2Eパッケージだけを実行する選択機能を追加 ([#1706](https://github.com/bamiyanapp/dev-standards/issues/1706)) ([8fcd841](https://github.com/bamiyanapp/dev-standards/commit/8fcd841b3bf1a9f847041c8c49beed1a62e2ea19))

# [2.194.0](https://github.com/bamiyanapp/dev-standards/compare/v2.193.1...v2.194.0) (2026-12-06)


### Features

* **ci:** E2E失敗要約に、flakyのテストの題名とエラーを出す ([#1700](https://github.com/bamiyanapp/dev-standards/issues/1700)) ([e7861e7](https://github.com/bamiyanapp/dev-standards/commit/e7861e7fbe026469eb013dcb39d9d5fe77851452)), closes [#1699](https://github.com/bamiyanapp/dev-standards/issues/1699)

## [2.193.1](https://github.com/bamiyanapp/dev-standards/compare/v2.193.0...v2.193.1) (2026-11-28)


### Bug Fixes

* **ci:** keep release branches by default in reusable-cleanup-branches ([#1684](https://github.com/bamiyanapp/dev-standards/issues/1684)) ([8997dde](https://github.com/bamiyanapp/dev-standards/commit/8997ddef58e58a3d29a90bdd56323499e77d691c)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682)

# [2.193.0](https://github.com/bamiyanapp/dev-standards/compare/v2.192.0...v2.193.0) (2026-11-28)


### Features

* **ci:** 不要なブランチを一覧にして削除する再利用workflowを追加する ([#1683](https://github.com/bamiyanapp/dev-standards/issues/1683)) ([ada61d3](https://github.com/bamiyanapp/dev-standards/commit/ada61d387b64e50a60f633d7ebc4a4ed849e3542)), closes [#1682](https://github.com/bamiyanapp/dev-standards/issues/1682)

# [2.192.0](https://github.com/bamiyanapp/dev-standards/compare/v2.191.1...v2.192.0) (2026-11-28)


### Features

* **ci:** support OIDC role_to_assume in canary-status, promote-canary and rollback-to-stable ([#1681](https://github.com/bamiyanapp/dev-standards/issues/1681)) ([c7d2a0c](https://github.com/bamiyanapp/dev-standards/commit/c7d2a0c59e2208fe96ca31c05597e0174ea89029)), closes [#1582](https://github.com/bamiyanapp/dev-standards/issues/1582)

## [2.191.1](https://github.com/bamiyanapp/dev-standards/compare/v2.191.0...v2.191.1) (2026-11-27)


### Bug Fixes

* Risk SummaryのSecurityセクションでae-cvss-calculatorを解決できない問題を修正する ([#1673](https://github.com/bamiyanapp/dev-standards/issues/1673)) ([84844ce](https://github.com/bamiyanapp/dev-standards/commit/84844ce8a42592ce4e51efd25e626b5783824f3c)), closes [#1672](https://github.com/bamiyanapp/dev-standards/issues/1672)

# [2.191.0](https://github.com/bamiyanapp/dev-standards/compare/v2.190.0...v2.191.0) (2026-11-27)


### Features

* **ui:** AppShellの型定義を足し、UserMenuを汎用化しない理由を記録する ([#1671](https://github.com/bamiyanapp/dev-standards/issues/1671)) ([5f1cf5d](https://github.com/bamiyanapp/dev-standards/commit/5f1cf5d494a4fad41a0849f8c43cc863803f2afa)), closes [#1666](https://github.com/bamiyanapp/dev-standards/issues/1666)

# [2.190.0](https://github.com/bamiyanapp/dev-standards/compare/v2.189.0...v2.190.0) (2026-11-27)


### Features

* **ci:** 複数アプリのE2Eを、1回の呼び出しで実行できるようにする（e2e_packages） ([#1670](https://github.com/bamiyanapp/dev-standards/issues/1670)) ([55b7151](https://github.com/bamiyanapp/dev-standards/commit/55b715162a1262b6a47e9bfb969d3f341b54a8d6)), closes [#1665](https://github.com/bamiyanapp/dev-standards/issues/1665)

# [2.189.0](https://github.com/bamiyanapp/dev-standards/compare/v2.188.0...v2.189.0) (2026-11-27)


### Features

* **ci:** 複数回呼ぶ構成で、コミットメッセージ検証・標準化チェックの重複実行を省けるようにする ([#1669](https://github.com/bamiyanapp/dev-standards/issues/1669)) ([0fc958f](https://github.com/bamiyanapp/dev-standards/commit/0fc958fb5d134c76ac389bd119d72b15c19e9ae3)), closes [#1664](https://github.com/bamiyanapp/dev-standards/issues/1664)

# [2.188.0](https://github.com/bamiyanapp/dev-standards/compare/v2.187.1...v2.188.0) (2026-11-27)


### Features

* **ci:** 複数lockfile構成で、依存更新Risk Summaryのブラスト半径判定を動かす ([#1663](https://github.com/bamiyanapp/dev-standards/issues/1663)) ([f18fc4e](https://github.com/bamiyanapp/dev-standards/commit/f18fc4e8495767d4169e81ff5b3a1f4ee961cada)), closes [#1381](https://github.com/bamiyanapp/dev-standards/issues/1381)

## [2.187.1](https://github.com/bamiyanapp/dev-standards/compare/v2.187.0...v2.187.1) (2026-11-27)


### Bug Fixes

* **ci:** drop persisted credentials on non-pushing checkouts (zizmor artipacked) ([#1655](https://github.com/bamiyanapp/dev-standards/issues/1655)) ([c23f71f](https://github.com/bamiyanapp/dev-standards/commit/c23f71ffe742168a4a6a48b9a23c6a47bc39c5c3)), closes [#1638](https://github.com/bamiyanapp/dev-standards/issues/1638)

# [2.187.0](https://github.com/bamiyanapp/dev-standards/compare/v2.186.2...v2.187.0) (2026-11-27)


### Features

* **ci:** pin third-party GitHub Actions by digest (renovate pinning, zizmor policy) ([#1653](https://github.com/bamiyanapp/dev-standards/issues/1653)) ([94abc10](https://github.com/bamiyanapp/dev-standards/commit/94abc10b7e385d5c59c3553547591c7507925c01)), closes [#1639](https://github.com/bamiyanapp/dev-standards/issues/1639)

## [2.186.2](https://github.com/bamiyanapp/dev-standards/compare/v2.186.1...v2.186.2) (2026-11-26)


### Bug Fixes

* **deploy-github-pages:** retry deploy-pages once when artifact lookup races ([#1652](https://github.com/bamiyanapp/dev-standards/issues/1652)) ([a73ce11](https://github.com/bamiyanapp/dev-standards/commit/a73ce11c23f483f404df6e1379a6c4d85b00b08d)), closes [#1604](https://github.com/bamiyanapp/dev-standards/issues/1604)

## [2.186.1](https://github.com/bamiyanapp/dev-standards/compare/v2.186.0...v2.186.1) (2026-11-26)


### Bug Fixes

* **cd:** narrow workflow-level permissions to read, grant writes per job ([#1651](https://github.com/bamiyanapp/dev-standards/issues/1651)) ([445275e](https://github.com/bamiyanapp/dev-standards/commit/445275ec82c443f0c01a8b1361a144ec081a1d9d)), closes [#1636](https://github.com/bamiyanapp/dev-standards/issues/1636) [#1613](https://github.com/bamiyanapp/dev-standards/issues/1613)
* **ci:** 依存フル脆弱性スキャンのMTTR台帳のコミットで、BOT_TOKENを使えるようにする ([#1650](https://github.com/bamiyanapp/dev-standards/issues/1650)) ([0ed6c27](https://github.com/bamiyanapp/dev-standards/commit/0ed6c2777119429d6956b66a9f269dae1c84c407)), closes [#1647](https://github.com/bamiyanapp/dev-standards/issues/1647)

# [2.186.0](https://github.com/bamiyanapp/dev-standards/compare/v2.185.1...v2.186.0) (2026-11-26)


### Features

* **ci:** 参照側のdev-standardsの版遅れとRenovate未導入を、consumer-ci-healthで検知する ([#1649](https://github.com/bamiyanapp/dev-standards/issues/1649)) ([dd9cf15](https://github.com/bamiyanapp/dev-standards/commit/dd9cf15bc3e08bfc717d408f66a8bf0d848783c9)), closes [#1600](https://github.com/bamiyanapp/dev-standards/issues/1600)

## [2.185.1](https://github.com/bamiyanapp/dev-standards/compare/v2.185.0...v2.185.1) (2026-11-26)


### Bug Fixes

* **scan:** 検知パターンの説明ドキュメントを、シークレットスキャンの対象外にする ([#1646](https://github.com/bamiyanapp/dev-standards/issues/1646)) ([166f677](https://github.com/bamiyanapp/dev-standards/commit/166f6771ef3ef4e72ce57478161b223481facb6f)), closes [#1609](https://github.com/bamiyanapp/dev-standards/issues/1609)

# [2.185.0](https://github.com/bamiyanapp/dev-standards/compare/v2.184.3...v2.185.0) (2026-11-26)


### Features

* **cd:** semantic_release_node_versionの既定値を、22から26へ上げる ([#1644](https://github.com/bamiyanapp/dev-standards/issues/1644)) ([5205f22](https://github.com/bamiyanapp/dev-standards/commit/5205f2235a80725abe24b73704b8aea528cf8cb7)), closes [#1626](https://github.com/bamiyanapp/dev-standards/issues/1626)

## [2.184.3](https://github.com/bamiyanapp/dev-standards/compare/v2.184.2...v2.184.3) (2026-11-26)


### Bug Fixes

* **actions:** pass free-text inputs and branch names to run via env (zizmor template-injection) ([#1643](https://github.com/bamiyanapp/dev-standards/issues/1643)) ([34efb7a](https://github.com/bamiyanapp/dev-standards/commit/34efb7a7116d18a8316444e0893f9a554fae8f9f)), closes [#1635](https://github.com/bamiyanapp/dev-standards/issues/1635) [#1613](https://github.com/bamiyanapp/dev-standards/issues/1613)

## [2.184.2](https://github.com/bamiyanapp/dev-standards/compare/v2.184.1...v2.184.2) (2026-11-26)


### Bug Fixes

* **scan:** ignore known test-string findings in an abandoned branch (gitleaksignore) ([#1642](https://github.com/bamiyanapp/dev-standards/issues/1642)) ([4acc1c9](https://github.com/bamiyanapp/dev-standards/commit/4acc1c98c9145d902f78228d922c208996b3c6f2)), closes [#1609](https://github.com/bamiyanapp/dev-standards/issues/1609)

## [2.184.1](https://github.com/bamiyanapp/dev-standards/compare/v2.184.0...v2.184.1) (2026-11-26)


### Bug Fixes

* **skills:** use absolute URL for authz doc link in code-review skill ([#1640](https://github.com/bamiyanapp/dev-standards/issues/1640)) ([63c3333](https://github.com/bamiyanapp/dev-standards/commit/63c3333fc6f0784c662523921d390f7968d01bce))

# [2.184.0](https://github.com/bamiyanapp/dev-standards/compare/v2.183.0...v2.184.0) (2026-11-26)


### Features

* **ci:** デプロイ後に本番のセキュリティヘッダーを実測するactionを追加する（警告から開始） ([#1631](https://github.com/bamiyanapp/dev-standards/issues/1631)) ([daa5044](https://github.com/bamiyanapp/dev-standards/commit/daa50440af926d5130e9c9e1f415f9ca9b458165)), closes [#1615](https://github.com/bamiyanapp/dev-standards/issues/1615) [#1619](https://github.com/bamiyanapp/dev-standards/issues/1619)

# [2.183.0](https://github.com/bamiyanapp/dev-standards/compare/v2.182.0...v2.183.0) (2026-11-26)


### Features

* **ci:** serverless.ymlのIaC静的検査（checkov）を追加する（警告から開始） ([#1630](https://github.com/bamiyanapp/dev-standards/issues/1630)) ([59bb051](https://github.com/bamiyanapp/dev-standards/commit/59bb0512afaae3d87972437ec38260ec94adf4e4)), closes [#1612](https://github.com/bamiyanapp/dev-standards/issues/1612) [#1614](https://github.com/bamiyanapp/dev-standards/issues/1614) [#1619](https://github.com/bamiyanapp/dev-standards/issues/1619)

# [2.182.0](https://github.com/bamiyanapp/dev-standards/compare/v2.181.0...v2.182.0) (2026-11-26)


### Features

* **ci:** add zizmor workflow security check (warning only) ([#1628](https://github.com/bamiyanapp/dev-standards/issues/1628)) ([e0aa528](https://github.com/bamiyanapp/dev-standards/commit/e0aa5283bf5ab00a2cb0ca8ca8143ac02fe6901a)), closes [#1613](https://github.com/bamiyanapp/dev-standards/issues/1613) [#1619](https://github.com/bamiyanapp/dev-standards/issues/1619)

# [2.181.0](https://github.com/bamiyanapp/dev-standards/compare/v2.180.2...v2.181.0) (2026-11-26)


### Features

* **ci:** warn when security checks are not enabled (opt-out with reason) ([#1627](https://github.com/bamiyanapp/dev-standards/issues/1627)) ([8247703](https://github.com/bamiyanapp/dev-standards/commit/82477035c816cf05b475a92e438a388217ba251d)), closes [#1612](https://github.com/bamiyanapp/dev-standards/issues/1612) [#1619](https://github.com/bamiyanapp/dev-standards/issues/1619)

## [2.180.2](https://github.com/bamiyanapp/dev-standards/compare/v2.180.1...v2.180.2) (2026-11-25)


### Bug Fixes

* **ci:** Node.js 26対応の第一段として、既定値・期限スキャン・文書の例を更新する ([#1624](https://github.com/bamiyanapp/dev-standards/issues/1624)) ([98fb851](https://github.com/bamiyanapp/dev-standards/commit/98fb851dba35fd5a17ab367fa029cb8f544e9670))

## [2.180.1](https://github.com/bamiyanapp/dev-standards/compare/v2.180.0...v2.180.1) (2026-11-22)


### Bug Fixes

* **lambda:** sanitizeRedirectPathが、バックスラッシュと制御文字を含む戻り先を拒否する ([#1599](https://github.com/bamiyanapp/dev-standards/issues/1599)) ([de60818](https://github.com/bamiyanapp/dev-standards/commit/de60818567e3c6291abc48bd15ea7bd57707cf65))

# [2.180.0](https://github.com/bamiyanapp/dev-standards/compare/v2.179.0...v2.180.0) (2026-11-21)


### Features

* **ui:** アプリ起動時の定型の組み立て（AppShell）をshared/uiへ追加する ([#1598](https://github.com/bamiyanapp/dev-standards/issues/1598)) ([dcc6aa6](https://github.com/bamiyanapp/dev-standards/commit/dcc6aa6a93b35980a90e08f092b427f4acb75a31))

# [2.179.0](https://github.com/bamiyanapp/dev-standards/compare/v2.178.0...v2.179.0) (2026-11-21)


### Features

* **lambda:** ログインフロー（loginFlow）をshared/lambdaへ切り出す ([#1597](https://github.com/bamiyanapp/dev-standards/issues/1597)) ([1618b56](https://github.com/bamiyanapp/dev-standards/commit/1618b56adfde73d5ad8449d3838407eb79ced81e))

# [2.178.0](https://github.com/bamiyanapp/dev-standards/compare/v2.177.0...v2.178.0) (2026-11-21)


### Features

* **lambda:** Cognitoのトークン処理（cognitoTokens）をshared/lambdaへ切り出す ([#1596](https://github.com/bamiyanapp/dev-standards/issues/1596)) ([2a5b857](https://github.com/bamiyanapp/dev-standards/commit/2a5b857fad5837ef6fcd686a77831ae1f4c17b62))

# [2.177.0](https://github.com/bamiyanapp/dev-standards/compare/v2.176.0...v2.177.0) (2026-11-21)


### Features

* **lambda:** ログインCSRF対策のnonce（csrfNonce）をshared/lambdaへ切り出す ([#1595](https://github.com/bamiyanapp/dev-standards/issues/1595)) ([875e18c](https://github.com/bamiyanapp/dev-standards/commit/875e18c7641e69251570723ae6e348a69d9eb066))

# [2.176.0](https://github.com/bamiyanapp/dev-standards/compare/v2.175.0...v2.176.0) (2026-11-21)


### Features

* **lambda:** 認証の汎用部分（edgeHttp・redirectPath）をshared/lambdaへ切り出す ([#1594](https://github.com/bamiyanapp/dev-standards/issues/1594)) ([5092665](https://github.com/bamiyanapp/dev-standards/commit/5092665c73e099e83793c993bc3da0e4227954ac))

# [2.175.0](https://github.com/bamiyanapp/dev-standards/compare/v2.174.0...v2.175.0) (2026-11-21)


### Features

* **ci:** 全参照側のstartup_failureを、定期workflowで検知する ([#1591](https://github.com/bamiyanapp/dev-standards/issues/1591)) ([e6a9393](https://github.com/bamiyanapp/dev-standards/commit/e6a939376ab58e945626e6724e7377c8a1ff9f40))

# [2.174.0](https://github.com/bamiyanapp/dev-standards/compare/v2.173.1...v2.174.0) (2026-11-21)


### Features

* **ci:** 契約の要求が増えたPRに、破壊的変更の印（PRタイトルの!）を必須にする ([#1590](https://github.com/bamiyanapp/dev-standards/issues/1590)) ([ab2b138](https://github.com/bamiyanapp/dev-standards/commit/ab2b138b086af70d6611526a31036746031c5f56)), closes [#1545](https://github.com/bamiyanapp/dev-standards/issues/1545)

## [2.173.1](https://github.com/bamiyanapp/dev-standards/compare/v2.173.0...v2.173.1) (2026-11-21)


### Bug Fixes

* **ci:** actionlintの、varsコンテキストの誤検知を取り除く ([#1588](https://github.com/bamiyanapp/dev-standards/issues/1588)) ([bc8b4d9](https://github.com/bamiyanapp/dev-standards/commit/bc8b4d94a950a8e3c36fa37549d5b896de5635c1)), closes [#1581](https://github.com/bamiyanapp/dev-standards/issues/1581)

# [2.173.0](https://github.com/bamiyanapp/dev-standards/compare/v2.172.0...v2.173.0) (2026-11-21)


### Features

* **scan:** Lambdaランタイムのサポート終了の定期スキャンを追加する ([#1587](https://github.com/bamiyanapp/dev-standards/issues/1587)) ([d197d59](https://github.com/bamiyanapp/dev-standards/commit/d197d590979ee0284bf1fcc8100b5436da821061)), closes [#1371](https://github.com/bamiyanapp/dev-standards/issues/1371)

# [2.172.0](https://github.com/bamiyanapp/dev-standards/compare/v2.171.0...v2.172.0) (2026-11-21)


### Features

* **reusable-backup-dynamodb:** OIDC（role_to_assume）で認証できるようにする ([#1585](https://github.com/bamiyanapp/dev-standards/issues/1585)) ([a4b73ea](https://github.com/bamiyanapp/dev-standards/commit/a4b73ea0604abd47e20e21e9472b1297560b0137)), closes [#1363](https://github.com/bamiyanapp/dev-standards/issues/1363) [#1582](https://github.com/bamiyanapp/dev-standards/issues/1582)

# [2.171.0](https://github.com/bamiyanapp/dev-standards/compare/v2.170.1...v2.171.0) (2026-11-21)


### Features

* **deploy-serverless:** OIDC（role-to-assume）で認証できるようにする ([#1580](https://github.com/bamiyanapp/dev-standards/issues/1580)) ([0279ae8](https://github.com/bamiyanapp/dev-standards/commit/0279ae824920102d845220bb2b56867a20e932c4)), closes [#1363](https://github.com/bamiyanapp/dev-standards/issues/1363)

## [2.170.1](https://github.com/bamiyanapp/dev-standards/compare/v2.170.0...v2.170.1) (2026-11-21)


### Bug Fixes

* **ci:** BOT_TOKENでpushするとき、checkoutの認証ヘッダーを無効にする ([#1579](https://github.com/bamiyanapp/dev-standards/issues/1579)) ([26c38fa](https://github.com/bamiyanapp/dev-standards/commit/26c38fa4a2c3ac089750c1616c8d496acace1f47)), closes [#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)

# [2.170.0](https://github.com/bamiyanapp/dev-standards/compare/v2.169.0...v2.170.0) (2026-11-20)


### Features

* **standards-check:** Renovateの共有プリセットの継承を警告する ([#1569](https://github.com/bamiyanapp/dev-standards/issues/1569)) ([b842a65](https://github.com/bamiyanapp/dev-standards/commit/b842a6554676bb18576c51ade1a3204faf3318e7)), closes [#1370](https://github.com/bamiyanapp/dev-standards/issues/1370)

# [2.169.0](https://github.com/bamiyanapp/dev-standards/compare/v2.168.0...v2.169.0) (2026-11-20)


### Features

* **scan:** 新規検知のコメントで、KEV・Criticalを区別し、priority: highへ上げる ([#1568](https://github.com/bamiyanapp/dev-standards/issues/1568)) ([b971083](https://github.com/bamiyanapp/dev-standards/commit/b97108348f3bb51cc8acac0f0e2cc8ea8e6c54ec)), closes [#1373](https://github.com/bamiyanapp/dev-standards/issues/1373)

# [2.168.0](https://github.com/bamiyanapp/dev-standards/compare/v2.167.0...v2.168.0) (2026-11-20)


### Features

* **standards-check:** HTMLのCDN経由のライブラリ読み込みを警告する ([#1567](https://github.com/bamiyanapp/dev-standards/issues/1567)) ([f7cd9b2](https://github.com/bamiyanapp/dev-standards/commit/f7cd9b26d303439541a2fcef03d60f8b180278cf)), closes [#1372](https://github.com/bamiyanapp/dev-standards/issues/1372)

# [2.167.0](https://github.com/bamiyanapp/dev-standards/compare/v2.166.0...v2.167.0) (2026-11-20)


### Features

* **standards-check:** Lambdaのランタイムのサポート終了を警告する ([#1565](https://github.com/bamiyanapp/dev-standards/issues/1565)) ([05c9f23](https://github.com/bamiyanapp/dev-standards/commit/05c9f23f3d43c5fcc9b043a4331222194b3004b7)), closes [#1371](https://github.com/bamiyanapp/dev-standards/issues/1371)

# [2.166.0](https://github.com/bamiyanapp/dev-standards/compare/v2.165.0...v2.166.0) (2026-11-20)


### Features

* **standards-check:** 定期スキャンの導入漏れを警告する ([#1563](https://github.com/bamiyanapp/dev-standards/issues/1563)) ([6d89d48](https://github.com/bamiyanapp/dev-standards/commit/6d89d48d54f65035ee2a9991c8cd1e5fdbf033a6)), closes [#1369](https://github.com/bamiyanapp/dev-standards/issues/1369)

# [2.165.0](https://github.com/bamiyanapp/dev-standards/compare/v2.164.0...v2.165.0) (2026-11-20)


### Features

* **ui:** アプリの描画を包むrenderAppをshared/uiで配布する ([#1562](https://github.com/bamiyanapp/dev-standards/issues/1562)) ([6df0618](https://github.com/bamiyanapp/dev-standards/commit/6df06185f8a2c4dfc1605157b75325f9c9052371)), closes [#1380](https://github.com/bamiyanapp/dev-standards/issues/1380)

# [2.164.0](https://github.com/bamiyanapp/dev-standards/compare/v2.163.0...v2.164.0) (2026-11-20)


### Features

* **audit:** modernization-audit.jsに、CIの実行結果の取得（--run）を追加する ([#1560](https://github.com/bamiyanapp/dev-standards/issues/1560)) ([a2474df](https://github.com/bamiyanapp/dev-standards/commit/a2474df7b316c056c5072cb388b2a59ac857ddbb)), closes [#1503](https://github.com/bamiyanapp/dev-standards/issues/1503)

# [2.163.0](https://github.com/bamiyanapp/dev-standards/compare/v2.162.3...v2.163.0) (2026-11-20)


### Features

* **config:** ESLintの共有ルール（alert禁止・fetch直接呼び出し禁止・肥大化検知）を配布する ([#1557](https://github.com/bamiyanapp/dev-standards/issues/1557)) ([958fa42](https://github.com/bamiyanapp/dev-standards/commit/958fa421cae063a95e5873c9ff15bfd435c3bc50)), closes [#1537](https://github.com/bamiyanapp/dev-standards/issues/1537)

## [2.162.3](https://github.com/bamiyanapp/dev-standards/compare/v2.162.2...v2.162.3) (2026-11-20)


### Bug Fixes

* **ui:** ShareButton・NavigationOverlayのjsx-a11y警告を解消する ([#1556](https://github.com/bamiyanapp/dev-standards/issues/1556)) ([aa7865a](https://github.com/bamiyanapp/dev-standards/commit/aa7865afe909758bdc8363e81be0fbd58b5fe8b8)), closes [#1541](https://github.com/bamiyanapp/dev-standards/issues/1541)

## [2.162.2](https://github.com/bamiyanapp/dev-standards/compare/v2.162.1...v2.162.2) (2026-11-20)


### Bug Fixes

* **e2e:** cspWatcher.jsの整形を、参照側のsonarjsルールに通る形にする ([#1555](https://github.com/bamiyanapp/dev-standards/issues/1555)) ([eb8de7e](https://github.com/bamiyanapp/dev-standards/commit/eb8de7e90b21a7b7ad3d06350bda3cea2aad61d4)), closes [#1554](https://github.com/bamiyanapp/dev-standards/issues/1554)

## [2.162.1](https://github.com/bamiyanapp/dev-standards/compare/v2.162.0...v2.162.1) (2026-11-20)


### Bug Fixes

* **ci:** 下書き（draft）のPRを、自動マージしない ([#1553](https://github.com/bamiyanapp/dev-standards/issues/1553)) ([7faa7e7](https://github.com/bamiyanapp/dev-standards/commit/7faa7e7191c5424fc5e0438d2a2a0adaf9aafce2)), closes [#1532](https://github.com/bamiyanapp/dev-standards/issues/1532)

# [2.162.0](https://github.com/bamiyanapp/dev-standards/compare/v2.161.0...v2.162.0) (2026-11-20)


### Features

* **scan:** 依存フル脆弱性スキャンの新規検知を、トラッキングissueへコメントで通知する ([#1552](https://github.com/bamiyanapp/dev-standards/issues/1552)) ([77753d2](https://github.com/bamiyanapp/dev-standards/commit/77753d2484f62ec4ca1ce0bb224bcbe75f0068bb)), closes [#1373](https://github.com/bamiyanapp/dev-standards/issues/1373)

# [2.161.0](https://github.com/bamiyanapp/dev-standards/compare/v2.160.0...v2.161.0) (2026-11-20)


### Features

* **renovate:** 参照側へ共有するRenovate設定を、プリセット（default.json）にする ([#1550](https://github.com/bamiyanapp/dev-standards/issues/1550)) ([6b35b30](https://github.com/bamiyanapp/dev-standards/commit/6b35b30e3b12d06916e27a239a5b8533bf2586d5)), closes [#1370](https://github.com/bamiyanapp/dev-standards/issues/1370)

# [2.160.0](https://github.com/bamiyanapp/dev-standards/compare/v2.159.0...v2.160.0) (2026-11-20)


### Features

* **ci:** dev-standards自身にも、定期スキャンを適用する ([#1549](https://github.com/bamiyanapp/dev-standards/issues/1549)) ([f0d3e56](https://github.com/bamiyanapp/dev-standards/commit/f0d3e561491129bd79086db27226e15f293fed46)), closes [#1369](https://github.com/bamiyanapp/dev-standards/issues/1369)

# [2.159.0](https://github.com/bamiyanapp/dev-standards/compare/v2.158.0...v2.159.0) (2026-11-20)


### Features

* **scripts:** verify-packageで、ハンドラをLambdaと同じrequire(esm)の規則で読み込む ([#1548](https://github.com/bamiyanapp/dev-standards/issues/1548)) ([e399bae](https://github.com/bamiyanapp/dev-standards/commit/e399bae7393e4b4e78de78d168012b5ac8117c38)), closes [#1485](https://github.com/bamiyanapp/dev-standards/issues/1485)

# [2.158.0](https://github.com/bamiyanapp/dev-standards/compare/v2.157.0...v2.158.0) (2026-11-20)


### Features

* **ui:** symlink共有コンポーネントをカバレッジから除外するパスを返すヘルパーを追加する ([#1547](https://github.com/bamiyanapp/dev-standards/issues/1547)) ([145af6c](https://github.com/bamiyanapp/dev-standards/commit/145af6c016467579a84c01782d57d6338fcd28c9)), closes [#1375](https://github.com/bamiyanapp/dev-standards/issues/1375)

# [2.157.0](https://github.com/bamiyanapp/dev-standards/compare/v2.156.0...v2.157.0) (2026-11-20)


### Features

* **scripts:** 再利用ワークフローが呼び出し側へ要求するものを契約ファイルへ記録する ([#1544](https://github.com/bamiyanapp/dev-standards/issues/1544)) ([9cda687](https://github.com/bamiyanapp/dev-standards/commit/9cda6872f49cd308fe93cefdbe10931b3a9ae754)), closes [#1334](https://github.com/bamiyanapp/dev-standards/issues/1334)

# [2.156.0](https://github.com/bamiyanapp/dev-standards/compare/v2.155.0...v2.156.0) (2026-11-20)


### Features

* **config:** oxlintの共有プリセットを、shared/configとして配布する ([#1542](https://github.com/bamiyanapp/dev-standards/issues/1542)) ([2cd957b](https://github.com/bamiyanapp/dev-standards/commit/2cd957b60bf76fc8100362866663a39f9df7899c)), closes [#1535](https://github.com/bamiyanapp/dev-standards/issues/1535)

# [2.155.0](https://github.com/bamiyanapp/dev-standards/compare/v2.154.0...v2.155.0) (2026-11-20)


### Features

* **ui:** vite.configの共通部分を返すcreateViteConfigを追加する ([#1540](https://github.com/bamiyanapp/dev-standards/issues/1540)) ([ac9ed89](https://github.com/bamiyanapp/dev-standards/commit/ac9ed89933384458c7da89d3911a97e7599adc4a)), closes [#1534](https://github.com/bamiyanapp/dev-standards/issues/1534)

# [2.154.0](https://github.com/bamiyanapp/dev-standards/compare/v2.153.1...v2.154.0) (2026-11-20)


### Features

* **config:** tsconfigのベース（app・node）をshared/configとして配布する ([#1539](https://github.com/bamiyanapp/dev-standards/issues/1539)) ([eb66a8e](https://github.com/bamiyanapp/dev-standards/commit/eb66a8eed53de372623f30109d311f2b5b55ca4a)), closes [#1533](https://github.com/bamiyanapp/dev-standards/issues/1533)

## [2.153.1](https://github.com/bamiyanapp/dev-standards/compare/v2.153.0...v2.153.1) (2026-11-20)


### Bug Fixes

* **shared:** ConfirmDialogの背景クリックを、参照側のa11y lintに違反しない実装にする ([#1530](https://github.com/bamiyanapp/dev-standards/issues/1530)) ([717e5d7](https://github.com/bamiyanapp/dev-standards/commit/717e5d73dbe53083f8aa6d9d13e04aecabe3a327)), closes [#1490](https://github.com/bamiyanapp/dev-standards/issues/1490)

# [2.153.0](https://github.com/bamiyanapp/dev-standards/compare/v2.152.1...v2.153.0) (2026-11-20)


### Features

* **skills:** dev-standards更新の取り込み確認を行うSkillを追加する ([#1526](https://github.com/bamiyanapp/dev-standards/issues/1526)) ([e645a37](https://github.com/bamiyanapp/dev-standards/commit/e645a374a29898e69b419157e4ee587d51370e59)), closes [#1525](https://github.com/bamiyanapp/dev-standards/issues/1525)

## [2.152.1](https://github.com/bamiyanapp/dev-standards/compare/v2.152.0...v2.152.1) (2026-11-20)


### Bug Fixes

* **renovate:** managerFilePatternsの正規表現を/で囲む ([#1523](https://github.com/bamiyanapp/dev-standards/issues/1523)) ([3cebbc5](https://github.com/bamiyanapp/dev-standards/commit/3cebbc5682fd4550e364f9a5275b0572046932b0)), closes [#1522](https://github.com/bamiyanapp/dev-standards/issues/1522)

# [2.152.0](https://github.com/bamiyanapp/dev-standards/compare/v2.151.0...v2.152.0) (2026-11-20)


### Features

* **ci:** 機能を有効化したのにself_refが空のときは、該当のstep・jobを失敗にする ([#1520](https://github.com/bamiyanapp/dev-standards/issues/1520)) ([791b714](https://github.com/bamiyanapp/dev-standards/commit/791b714399a14fed035fb08aeb20875966298d5e)), closes [#1460](https://github.com/bamiyanapp/dev-standards/issues/1460)

# [2.151.0](https://github.com/bamiyanapp/dev-standards/compare/v2.150.7...v2.151.0) (2026-11-20)


### Features

* **ci:** Google FontsのCDN読み込みを検知する共通チェックを追加する ([#1518](https://github.com/bamiyanapp/dev-standards/issues/1518)) ([0cbb252](https://github.com/bamiyanapp/dev-standards/commit/0cbb252d24477979fdffe5a8026ab1c70402b6ed)), closes [#1511](https://github.com/bamiyanapp/dev-standards/issues/1511) [#1403](https://github.com/bamiyanapp/dev-standards/issues/1403)

## [2.150.7](https://github.com/bamiyanapp/dev-standards/compare/v2.150.6...v2.150.7) (2026-11-20)


### Bug Fixes

* **ci:** commit-via-prが、必須チェック待ちでマージできなくても、workflowを失敗にしない ([#1517](https://github.com/bamiyanapp/dev-standards/issues/1517)) ([d189098](https://github.com/bamiyanapp/dev-standards/commit/d189098104673a520ca8103014066b73e7e84245)), closes [#1500](https://github.com/bamiyanapp/dev-standards/issues/1500)

## [2.150.6](https://github.com/bamiyanapp/dev-standards/compare/v2.150.5...v2.150.6) (2026-11-20)


### Bug Fixes

* **ci:** mermaidの追従PRにCIスキップ指定を付けず、必須チェックを走らせてマージできるようにする ([#1513](https://github.com/bamiyanapp/dev-standards/issues/1513)) ([869880c](https://github.com/bamiyanapp/dev-standards/commit/869880c64526441633f0ceb2b098fc09d8bb6411)), closes [#1512](https://github.com/bamiyanapp/dev-standards/issues/1512) [#1395](https://github.com/bamiyanapp/dev-standards/issues/1395) [#1512](https://github.com/bamiyanapp/dev-standards/issues/1512)

## [2.150.5](https://github.com/bamiyanapp/dev-standards/compare/v2.150.4...v2.150.5) (2026-11-19)


### Bug Fixes

* **ci:** 依存フル脆弱性スキャンのMTTR台帳コミットへgithub-tokenを渡す ([#1515](https://github.com/bamiyanapp/dev-standards/issues/1515)) ([dbf50be](https://github.com/bamiyanapp/dev-standards/commit/dbf50be8d6a641195e219d62653cfe12918629d6)), closes [#1514](https://github.com/bamiyanapp/dev-standards/issues/1514)

## [2.150.4](https://github.com/bamiyanapp/dev-standards/compare/v2.150.3...v2.150.4) (2026-11-19)


### Bug Fixes

* **ci:** 自動コミットの作者をBOT_TOKENの持ち主にし、CIの承認待ちを避ける ([#1509](https://github.com/bamiyanapp/dev-standards/issues/1509)) ([f0e699e](https://github.com/bamiyanapp/dev-standards/commit/f0e699e0f421386b20c790d530da8c20b1713d63)), closes [#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)
* **e2e:** スクリーンショット撮影前にWebフォントの読み込みを待つ ([#1510](https://github.com/bamiyanapp/dev-standards/issues/1510)) ([ac223e5](https://github.com/bamiyanapp/dev-standards/commit/ac223e549b6a5e167fefa8c90736f0acd87c5f17)), closes [#1508](https://github.com/bamiyanapp/dev-standards/issues/1508)

## [2.150.3](https://github.com/bamiyanapp/dev-standards/compare/v2.150.2...v2.150.3) (2026-11-19)


### Bug Fixes

* **ci:** 定期スキャン2種の毎日の失敗（権限不足・出力の区切り）を直す ([#1496](https://github.com/bamiyanapp/dev-standards/issues/1496), [#1497](https://github.com/bamiyanapp/dev-standards/issues/1497)) ([#1498](https://github.com/bamiyanapp/dev-standards/issues/1498)) ([af7ed8c](https://github.com/bamiyanapp/dev-standards/commit/af7ed8ca4c99ee0b7f72cd6bf20c8b31d1632181))

## [2.150.2](https://github.com/bamiyanapp/dev-standards/compare/v2.150.1...v2.150.2) (2026-11-18)


### Bug Fixes

* **ci:** iam-actions-checkがsymlinkのある参照側で異常終了しないようにする ([#1493](https://github.com/bamiyanapp/dev-standards/issues/1493)) ([#1494](https://github.com/bamiyanapp/dev-standards/issues/1494)) ([6642aec](https://github.com/bamiyanapp/dev-standards/commit/6642aec0b6377ef333be876cd49cfa23bb4ebc9c))

## [2.150.1](https://github.com/bamiyanapp/dev-standards/compare/v2.150.0...v2.150.1) (2026-11-18)


### Bug Fixes

* **scripts:** メール検知がuses:のバージョン指定を誤検知しないようにする ([#1491](https://github.com/bamiyanapp/dev-standards/issues/1491)) ([#1492](https://github.com/bamiyanapp/dev-standards/issues/1492)) ([0a86d97](https://github.com/bamiyanapp/dev-standards/commit/0a86d9738985d6db7caf2339da5c53d64fa17997))

# [2.150.0](https://github.com/bamiyanapp/dev-standards/compare/v2.149.1...v2.150.0) (2026-11-18)


### Features

* **ci:** 共有物の変更をkarutaのlint・test・buildでマージ前に検証する ([#1473](https://github.com/bamiyanapp/dev-standards/issues/1473)) ([#1488](https://github.com/bamiyanapp/dev-standards/issues/1488)) ([5e4e61b](https://github.com/bamiyanapp/dev-standards/commit/5e4e61bc2b154466d95b5808e1a7a63e6639ccb7))

## [2.149.1](https://github.com/bamiyanapp/dev-standards/compare/v2.149.0...v2.149.1) (2026-11-18)


### Bug Fixes

* **shared:** apiClientのrequestを分割し参照側のlintに収める ([#1486](https://github.com/bamiyanapp/dev-standards/issues/1486)) ([#1487](https://github.com/bamiyanapp/dev-standards/issues/1487)) ([5929f1e](https://github.com/bamiyanapp/dev-standards/commit/5929f1e8d7d170bed3f480056b017d01099a543b))

# [2.149.0](https://github.com/bamiyanapp/dev-standards/compare/v2.148.2...v2.149.0) (2026-11-18)


### Features

* **scripts:** モダナイズ観点の達成状況を判定する監査スクリプトを追加する ([#1484](https://github.com/bamiyanapp/dev-standards/issues/1484)) ([cc411a3](https://github.com/bamiyanapp/dev-standards/commit/cc411a39d3c61d1fde33ace50bda20eec0307a04)), closes [#1463](https://github.com/bamiyanapp/dev-standards/issues/1463)

## [2.148.2](https://github.com/bamiyanapp/dev-standards/compare/v2.148.1...v2.148.2) (2026-11-18)


### Bug Fixes

* **deploy:** Pagesのartifact名へrun_attemptを含め、失敗ジョブの再実行で復旧できるようにする ([#1481](https://github.com/bamiyanapp/dev-standards/issues/1481)) ([22dca5f](https://github.com/bamiyanapp/dev-standards/commit/22dca5f18aee55349d752b4c63ec667912aa3954)), closes [#1458](https://github.com/bamiyanapp/dev-standards/issues/1458)

## [2.148.1](https://github.com/bamiyanapp/dev-standards/compare/v2.148.0...v2.148.1) (2026-11-18)


### Bug Fixes

* **ci:** self_ref未指定でスキップされた機能の警告を、Job Summaryにも出す ([#1480](https://github.com/bamiyanapp/dev-standards/issues/1480)) ([46aeb78](https://github.com/bamiyanapp/dev-standards/commit/46aeb787441b4974b63e355bf9112eb4d5b94b88)), closes [#1460](https://github.com/bamiyanapp/dev-standards/issues/1460)

# [2.148.0](https://github.com/bamiyanapp/dev-standards/compare/v2.147.0...v2.148.0) (2026-11-18)


### Features

* **ci:** CD失敗の通知actionとLambdaパッケージの起動可否検証を追加する ([#1479](https://github.com/bamiyanapp/dev-standards/issues/1479)) ([3fa1130](https://github.com/bamiyanapp/dev-standards/commit/3fa1130d829c3584dbd71756529836d95535a5ae)), closes [#1452](https://github.com/bamiyanapp/dev-standards/issues/1452)

# [2.147.0](https://github.com/bamiyanapp/dev-standards/compare/v2.146.0...v2.147.0) (2026-11-18)


### Features

* **ci:** uses:とself_refのバージョン不一致をstandards-checkで検知する ([#1478](https://github.com/bamiyanapp/dev-standards/issues/1478)) ([e126fe3](https://github.com/bamiyanapp/dev-standards/commit/e126fe340041ef4408c0a6c0881c49577009b3a6)), closes [#1459](https://github.com/bamiyanapp/dev-standards/issues/1459)

# [2.146.0](https://github.com/bamiyanapp/dev-standards/compare/v2.145.0...v2.146.0) (2026-11-18)


### Features

* **coverage:** カバレッジに含まれていないソースファイルを検知する ([#1477](https://github.com/bamiyanapp/dev-standards/issues/1477)) ([ab8abc5](https://github.com/bamiyanapp/dev-standards/commit/ab8abc515158fb2c91c98dadd7b262df0b492464)), closes [#1461](https://github.com/bamiyanapp/dev-standards/issues/1461)

# [2.145.0](https://github.com/bamiyanapp/dev-standards/compare/v2.144.0...v2.145.0) (2026-11-18)


### Features

* **shared:** apiClientに認証ヘッダーの都度取得・401再試行・PUT/DELETEを追加する ([#1476](https://github.com/bamiyanapp/dev-standards/issues/1476)) ([d3ddef2](https://github.com/bamiyanapp/dev-standards/commit/d3ddef2a1cd9b0940cb8ceb6211a7273e480d473)), closes [#1451](https://github.com/bamiyanapp/dev-standards/issues/1451)

# [2.144.0](https://github.com/bamiyanapp/dev-standards/compare/v2.143.0...v2.144.0) (2026-11-18)


### Features

* **e2e:** 共有Playwright設定へモバイルprojectとブラウザ実行パス指定を追加する ([#1475](https://github.com/bamiyanapp/dev-standards/issues/1475)) ([9980663](https://github.com/bamiyanapp/dev-standards/commit/9980663eb9c1135b5e995b47e15063beb1d8cd4d)), closes [#1462](https://github.com/bamiyanapp/dev-standards/issues/1462)

# [2.143.0](https://github.com/bamiyanapp/dev-standards/compare/v2.142.0...v2.143.0) (2026-11-18)


### Features

* **scan:** 定期スキャンのlockfile_pathを複数行・glob指定に対応する ([#1474](https://github.com/bamiyanapp/dev-standards/issues/1474)) ([0ad26e9](https://github.com/bamiyanapp/dev-standards/commit/0ad26e9b8b49749b9e4bfdbe3023c233319d5f0f)), closes [#1368](https://github.com/bamiyanapp/dev-standards/issues/1368)

# [2.142.0](https://github.com/bamiyanapp/dev-standards/compare/v2.141.2...v2.142.0) (2026-11-17)


### Features

* ルート以外にlockfileを持つ構成で、依存更新のRisk Summaryを動かす（段階1） ([#1471](https://github.com/bamiyanapp/dev-standards/issues/1471)) ([ff2286e](https://github.com/bamiyanapp/dev-standards/commit/ff2286eee9553c600994e3184e0a67ef52b5e7d0)), closes [#1368](https://github.com/bamiyanapp/dev-standards/issues/1368)

## [2.141.2](https://github.com/bamiyanapp/dev-standards/compare/v2.141.1...v2.141.2) (2026-11-17)


### Bug Fixes

* apiClientを参照側のsonarjsの規則に収める ([#1472](https://github.com/bamiyanapp/dev-standards/issues/1472)) ([176ed15](https://github.com/bamiyanapp/dev-standards/commit/176ed15ee198884ad085d32688c81496b3b0fa09))

## [2.141.1](https://github.com/bamiyanapp/dev-standards/compare/v2.141.0...v2.141.1) (2026-11-17)


### Bug Fixes

* js-yaml v5へ追従し、buildSchemaをv4・v5の両方で動くようにする ([#1469](https://github.com/bamiyanapp/dev-standards/issues/1469)) ([01d0189](https://github.com/bamiyanapp/dev-standards/commit/01d01890db9b9d9aa802c8152ef8a950bb98fb79))

# [2.141.0](https://github.com/bamiyanapp/dev-standards/compare/v2.140.0...v2.141.0) (2026-11-17)


### Features

* 参照側のESLint設定が規約の必須ルールを満たすかを検知する（案A）。mergeの条件式を集約jobへ切り出す ([#1449](https://github.com/bamiyanapp/dev-standards/issues/1449)) ([025c3d2](https://github.com/bamiyanapp/dev-standards/commit/025c3d24fb944082563f23939f32c3f3ae1565b3)), closes [#1421](https://github.com/bamiyanapp/dev-standards/issues/1421)

# [2.140.0](https://github.com/bamiyanapp/dev-standards/compare/v2.139.0...v2.140.0) (2026-11-17)


### Features

* CloudFrontのResponseHeadersPolicyIdの関連付け漏れを検知するenable_security_headers_checkを追加する（段階3） ([#1448](https://github.com/bamiyanapp/dev-standards/issues/1448)) ([aa79e67](https://github.com/bamiyanapp/dev-standards/commit/aa79e679bc5ea25affeb0d5b7ad910e5f7be9d25)), closes [#1407](https://github.com/bamiyanapp/dev-standards/issues/1407)

# [2.139.0](https://github.com/bamiyanapp/dev-standards/compare/v2.138.0...v2.139.0) (2026-11-17)


### Features

* E2E中のCSP違反を検知してテストを失敗させるfixtureをshared/e2eへ追加する（段階2） ([#1447](https://github.com/bamiyanapp/dev-standards/issues/1447)) ([9a79d0a](https://github.com/bamiyanapp/dev-standards/commit/9a79d0a99816e8ac16c13ffa3dd7999ffe4bb280)), closes [#1407](https://github.com/bamiyanapp/dev-standards/issues/1407)

# [2.138.0](https://github.com/bamiyanapp/dev-standards/compare/v2.137.0...v2.138.0) (2026-11-17)


### Features

* 認証なしの公開API向けに、IP単位のレート制限ヘルパーと429応答を追加する ([#1445](https://github.com/bamiyanapp/dev-standards/issues/1445)) ([1c25b8d](https://github.com/bamiyanapp/dev-standards/commit/1c25b8d6078144cf0aa4c038172cbb8452c7a5e3)), closes [#1406](https://github.com/bamiyanapp/dev-standards/issues/1406)

# [2.137.0](https://github.com/bamiyanapp/dev-standards/compare/v2.136.0...v2.137.0) (2026-11-17)


### Features

* 残っている調査用の一時workflow（tmp-*）を警告する ([#1444](https://github.com/bamiyanapp/dev-standards/issues/1444)) ([1934c54](https://github.com/bamiyanapp/dev-standards/commit/1934c54f58ac83d3b08cbdc91e8c872682291be5)), closes [#1403](https://github.com/bamiyanapp/dev-standards/issues/1403)

# [2.136.0](https://github.com/bamiyanapp/dev-standards/compare/v2.135.0...v2.136.0) (2026-11-17)


### Features

* ErrorBoundaryにフォールバック表示を差し替えるrenderFallbackを追加する ([#1443](https://github.com/bamiyanapp/dev-standards/issues/1443)) ([6fdc602](https://github.com/bamiyanapp/dev-standards/commit/6fdc602116d23fb9a2fbc80e6909c52c3976b119)), closes [#1420](https://github.com/bamiyanapp/dev-standards/issues/1420)

# [2.135.0](https://github.com/bamiyanapp/dev-standards/compare/v2.134.0...v2.135.0) (2026-11-17)


### Features

* カバレッジの計測対象の急変と、想定外のパスの混入を検知する ([#1442](https://github.com/bamiyanapp/dev-standards/issues/1442)) ([fdf9514](https://github.com/bamiyanapp/dev-standards/commit/fdf9514d0047a4c6e011c89a295039ddd1b56281)), closes [#1366](https://github.com/bamiyanapp/dev-standards/issues/1366)

# [2.134.0](https://github.com/bamiyanapp/dev-standards/compare/v2.133.0...v2.134.0) (2026-11-17)


### Features

* リンク切れsymlinkの検知・疎通確認・Errorsアラームの生成と、監視の導入時の確認事項を追加する ([#1441](https://github.com/bamiyanapp/dev-standards/issues/1441)) ([e9e9cf5](https://github.com/bamiyanapp/dev-standards/commit/e9e9cf5269f559dabac1d47a0e7fb536cc9043fc)), closes [#1386](https://github.com/bamiyanapp/dev-standards/issues/1386) [#1367](https://github.com/bamiyanapp/dev-standards/issues/1367)

# [2.133.0](https://github.com/bamiyanapp/dev-standards/compare/v2.132.0...v2.133.0) (2026-11-17)


### Features

* Playwright設定の土台とCookie認証ヘルパーをshared/e2eで配布する ([#1440](https://github.com/bamiyanapp/dev-standards/issues/1440)) ([1a926a9](https://github.com/bamiyanapp/dev-standards/commit/1a926a954974d5df165f9273ff9a5d22a8abe62b)), closes [#1377](https://github.com/bamiyanapp/dev-standards/issues/1377)

# [2.132.0](https://github.com/bamiyanapp/dev-standards/compare/v2.131.0...v2.132.0) (2026-11-17)


### Features

* E2Eテストの失敗の理由を、Job SummaryとPRコメントへ出す ([#1438](https://github.com/bamiyanapp/dev-standards/issues/1438)) ([8704e00](https://github.com/bamiyanapp/dev-standards/commit/8704e00265c7b2818121d48bf3179af060bba67f)), closes [#1365](https://github.com/bamiyanapp/dev-standards/issues/1365)

# [2.131.0](https://github.com/bamiyanapp/dev-standards/compare/v2.130.0...v2.131.0) (2026-11-17)


### Features

* DynamoDBコマンドに対応するIAM Actionの不足を検査するenable_iam_actions_checkを追加する ([#1437](https://github.com/bamiyanapp/dev-standards/issues/1437)) ([c24b443](https://github.com/bamiyanapp/dev-standards/commit/c24b443d1fad7bf5d7cb84af75072fbb5c5428c6)), closes [#1419](https://github.com/bamiyanapp/dev-standards/issues/1419)

# [2.130.0](https://github.com/bamiyanapp/dev-standards/compare/v2.129.0...v2.130.0) (2026-11-17)


### Features

* 再表示時・一定間隔の再取得を促すuseAutoRefreshをshared/hooksへ追加する ([#1435](https://github.com/bamiyanapp/dev-standards/issues/1435)) ([c20cd6d](https://github.com/bamiyanapp/dev-standards/commit/c20cd6dd5c90038d0c3697913db6f24935648b89)), closes [#1415](https://github.com/bamiyanapp/dev-standards/issues/1415)

# [2.129.0](https://github.com/bamiyanapp/dev-standards/compare/v2.128.0...v2.129.0) (2026-11-17)


### Features

* フロントエンド共通のAPIクライアントをshared/apiへ追加する ([#1434](https://github.com/bamiyanapp/dev-standards/issues/1434)) ([ff76959](https://github.com/bamiyanapp/dev-standards/commit/ff76959ac021d40bbd72f4891d440d02a50663c0)), closes [#1408](https://github.com/bamiyanapp/dev-standards/issues/1408) [#1409](https://github.com/bamiyanapp/dev-standards/issues/1409)

# [2.128.0](https://github.com/bamiyanapp/dev-standards/compare/v2.127.0...v2.128.0) (2026-11-17)


### Features

* 確認ダイアログとトースト通知のコンポーネントをshared/uiへ追加する ([#1433](https://github.com/bamiyanapp/dev-standards/issues/1433)) ([cf21af7](https://github.com/bamiyanapp/dev-standards/commit/cf21af7848cadd76453cdebafad270d1b875ef55)), closes [#1414](https://github.com/bamiyanapp/dev-standards/issues/1414) [#1409](https://github.com/bamiyanapp/dev-standards/issues/1409)

# [2.127.0](https://github.com/bamiyanapp/dev-standards/compare/v2.126.0...v2.127.0) (2026-11-17)


### Features

* DynamoDBテーブルのデータ保護設定を検査するenable_dynamodb_protection_checkを追加する ([#1430](https://github.com/bamiyanapp/dev-standards/issues/1430)) ([b536a60](https://github.com/bamiyanapp/dev-standards/commit/b536a601af430eb701eab1d546ef3ad96fa6e5de)), closes [#1402](https://github.com/bamiyanapp/dev-standards/issues/1402)

# [2.126.0](https://github.com/bamiyanapp/dev-standards/compare/v2.125.0...v2.126.0) (2026-11-17)


### Features

* PR差分に直書きされたメールアドレスを検知するenable_email_scanを追加する ([#1429](https://github.com/bamiyanapp/dev-standards/issues/1429)) ([d56ae49](https://github.com/bamiyanapp/dev-standards/commit/d56ae494337c548a1df205d4ad2008beefa608a6)), closes [#1364](https://github.com/bamiyanapp/dev-standards/issues/1364)

# [2.125.0](https://github.com/bamiyanapp/dev-standards/compare/v2.124.1...v2.125.0) (2026-11-17)


### Features

* shared/lambdaへDynamoDB・入力検証・期限付き外部API呼び出しのヘルパーを追加する ([#1425](https://github.com/bamiyanapp/dev-standards/issues/1425)) ([9dc5b66](https://github.com/bamiyanapp/dev-standards/commit/9dc5b666594efebb77dba6af209ed1882d969088)), closes [#1375](https://github.com/bamiyanapp/dev-standards/issues/1375) [#1400](https://github.com/bamiyanapp/dev-standards/issues/1400) [#1412](https://github.com/bamiyanapp/dev-standards/issues/1412) [#1413](https://github.com/bamiyanapp/dev-standards/issues/1413) [#1401](https://github.com/bamiyanapp/dev-standards/issues/1401)

## [2.124.1](https://github.com/bamiyanapp/dev-standards/compare/v2.124.0...v2.124.1) (2026-11-16)


### Bug Fixes

* mermaidキャッシュバスティングのpushをBOT_TOKENで行い、CIの承認待ちを避ける ([#1396](https://github.com/bamiyanapp/dev-standards/issues/1396)) ([b78054f](https://github.com/bamiyanapp/dev-standards/commit/b78054f9ce4711a9ee9e24a4bfe3bb701d38ebf0)), closes [#1316](https://github.com/bamiyanapp/dev-standards/issues/1316) [#1316](https://github.com/bamiyanapp/dev-standards/issues/1316) [#1316](https://github.com/bamiyanapp/dev-standards/issues/1316) [#1316](https://github.com/bamiyanapp/dev-standards/issues/1316) [#1316](https://github.com/bamiyanapp/dev-standards/issues/1316) [#1395](https://github.com/bamiyanapp/dev-standards/issues/1395) [#1395](https://github.com/bamiyanapp/dev-standards/issues/1395)

# [2.124.0](https://github.com/bamiyanapp/dev-standards/compare/v2.123.2...v2.124.0) (2026-11-15)


### Features

* shared Lambda共通ヘルパーと設定生成スクリプトを追加 ([#1379](https://github.com/bamiyanapp/dev-standards/issues/1379)) ([#1387](https://github.com/bamiyanapp/dev-standards/issues/1387)) ([93247b6](https://github.com/bamiyanapp/dev-standards/commit/93247b6c8b61e00d124f930487c78c40ebbef674))

## [2.123.2](https://github.com/bamiyanapp/dev-standards/compare/v2.123.1...v2.123.2) (2026-11-14)


### Bug Fixes

* **docs:** E2Eカバレッジパターンに複数アプリ構成向けの指針を追加する ([#1362](https://github.com/bamiyanapp/dev-standards/issues/1362)) ([31ce95e](https://github.com/bamiyanapp/dev-standards/commit/31ce95e8cbd823b829d504399c9c61829cad9d77)), closes [dev-standards#1360](https://github.com/dev-standards/issues/1360)

## [2.123.1](https://github.com/bamiyanapp/dev-standards/compare/v2.123.0...v2.123.1) (2026-11-13)


### Bug Fixes

* periodic-scans.mdのmermaid画像リンクの連番を削除する ([#1359](https://github.com/bamiyanapp/dev-standards/issues/1359)) ([1504411](https://github.com/bamiyanapp/dev-standards/commit/1504411d5257d491ef8dca7bb15703221bc1f5b3))

# [2.123.0](https://github.com/bamiyanapp/dev-standards/compare/v2.122.0...v2.123.0) (2026-11-12)


### Features

* devDependencyのみのmajor updateをHighへ昇格しないようにする ([#1352](https://github.com/bamiyanapp/dev-standards/issues/1352)) ([ab208c0](https://github.com/bamiyanapp/dev-standards/commit/ab208c0f4efe02161d6a703cf003579714ca2046)), closes [#1351](https://github.com/bamiyanapp/dev-standards/issues/1351)

# [2.122.0](https://github.com/bamiyanapp/dev-standards/compare/v2.121.2...v2.122.0) (2026-11-12)


### Features

* 依存deprecatedスキャンが間接依存も対象にできるようにする ([#1350](https://github.com/bamiyanapp/dev-standards/issues/1350)) ([bce41bf](https://github.com/bamiyanapp/dev-standards/commit/bce41bfd17eb6a1a53f6117730d872696f2b5f8c)), closes [#1349](https://github.com/bamiyanapp/dev-standards/issues/1349)

## [2.121.2](https://github.com/bamiyanapp/dev-standards/compare/v2.121.1...v2.121.2) (2026-11-12)


### Bug Fixes

* Risk Summaryが実行ごとに変動したPRの自動クローズを見送る ([#1348](https://github.com/bamiyanapp/dev-standards/issues/1348)) ([ea8ccaa](https://github.com/bamiyanapp/dev-standards/commit/ea8ccaadc52d81678343074d916145aebc7c615a)), closes [#2138](https://github.com/bamiyanapp/dev-standards/issues/2138) [#1344](https://github.com/bamiyanapp/dev-standards/issues/1344)

## [2.121.1](https://github.com/bamiyanapp/dev-standards/compare/v2.121.0...v2.121.1) (2026-11-12)


### Bug Fixes

* 依存更新Risk SummaryをCI全ジョブ完了後に投稿する ([#1346](https://github.com/bamiyanapp/dev-standards/issues/1346)) ([b9c13e7](https://github.com/bamiyanapp/dev-standards/commit/b9c13e7f28763c8f3298ef6037f8945785586829)), closes [#1345](https://github.com/bamiyanapp/dev-standards/issues/1345)

# [2.121.0](https://github.com/bamiyanapp/dev-standards/compare/v2.120.2...v2.121.0) (2026-11-08)


### Features

* **ci:** Security表のCVSSをベクタから計算した数値スコアで表示する ([#1333](https://github.com/bamiyanapp/dev-standards/issues/1333)) ([153850e](https://github.com/bamiyanapp/dev-standards/commit/153850e31ab9bb686addec7e752836705cdb550d))

## [2.120.2](https://github.com/bamiyanapp/dev-standards/compare/v2.120.1...v2.120.2) (2026-11-08)


### Bug Fixes

* **ci:** ファンアウト注記をproduction依存の変更が無い場合は表示しないようにする ([#1332](https://github.com/bamiyanapp/dev-standards/issues/1332)) ([6f6f896](https://github.com/bamiyanapp/dev-standards/commit/6f6f8962cdca09eb0e8c321e1c5191ac5402c396))

## [2.120.1](https://github.com/bamiyanapp/dev-standards/compare/v2.120.0...v2.120.1) (2026-11-08)


### Bug Fixes

* **ci:** Security表にCVSSベクタ列を追加し、EPSS表記を単純なパーセント表示にする ([#1329](https://github.com/bamiyanapp/dev-standards/issues/1329)) ([659257b](https://github.com/bamiyanapp/dev-standards/commit/659257b74481733fe66881e3e1e0afe71fcba6a8))

# [2.120.0](https://github.com/bamiyanapp/dev-standards/compare/v2.119.2...v2.120.0) (2026-11-08)


### Features

* **deps:** メンテナ変化検知にnpm Trusted Publishingへの移行を緩和条件として追加する ([#1327](https://github.com/bamiyanapp/dev-standards/issues/1327)) ([d5973d3](https://github.com/bamiyanapp/dev-standards/commit/d5973d373a134cb6ae58cacbd6e8b76bc1253083))

## [2.119.2](https://github.com/bamiyanapp/dev-standards/compare/v2.119.1...v2.119.2) (2026-11-08)


### Bug Fixes

* **ci:** Risk Summaryコメントの構成を見直し、Recommended Actionと各リスクのSecurity情報の対応を明確にする ([#1325](https://github.com/bamiyanapp/dev-standards/issues/1325)) ([3369e76](https://github.com/bamiyanapp/dev-standards/commit/3369e766faaa6d95061af0561b9380ce3634764b))

## [2.119.1](https://github.com/bamiyanapp/dev-standards/compare/v2.119.0...v2.119.1) (2026-11-08)


### Bug Fixes

* **risk:** メンテナ変化で新旧メールドメインが一致する場合はmediumへ緩和する ([#1321](https://github.com/bamiyanapp/dev-standards/issues/1321)) ([00c9f7a](https://github.com/bamiyanapp/dev-standards/commit/00c9f7a9a38d909b5d81bf9c75c3e718f3cfcc39))

# [2.119.0](https://github.com/bamiyanapp/dev-standards/compare/v2.118.0...v2.119.0) (2026-11-07)


### Features

* **dependency-scan:** 脆弱性のMTTR（対応時間）を計測する ([#1315](https://github.com/bamiyanapp/dev-standards/issues/1315)) ([a5d62a0](https://github.com/bamiyanapp/dev-standards/commit/a5d62a09d1987b01ddb6a0cfc5151af07e1d16ca))

# [2.118.0](https://github.com/bamiyanapp/dev-standards/compare/v2.117.0...v2.118.0) (2026-11-07)


### Features

* **secret-scan:** 検知範囲・可視性を強化する ([#1314](https://github.com/bamiyanapp/dev-standards/issues/1314)) ([a94d33b](https://github.com/bamiyanapp/dev-standards/commit/a94d33b815d5ea39efd2bac543651cad5403cfcd))

# [2.117.0](https://github.com/bamiyanapp/dev-standards/compare/v2.116.1...v2.117.0) (2026-11-07)


### Features

* **cd:** リリース成立時にSBOMをGitHub Releaseへ添付する ([#1313](https://github.com/bamiyanapp/dev-standards/issues/1313)) ([6704db6](https://github.com/bamiyanapp/dev-standards/commit/6704db690cfa6823776c49edc78a3b1052b71154))

## [2.116.1](https://github.com/bamiyanapp/dev-standards/compare/v2.116.0...v2.116.1) (2026-11-07)


### Bug Fixes

* **renovate:** stylelintとstylelint-config-standardをグループ化する ([#1311](https://github.com/bamiyanapp/dev-standards/issues/1311)) ([3caef81](https://github.com/bamiyanapp/dev-standards/commit/3caef811beec704e169d8a5aec8c663646fab5d6))

# [2.116.0](https://github.com/bamiyanapp/dev-standards/compare/v2.115.6...v2.116.0) (2026-11-04)


### Features

* **scripts/bootstrap:** sync-manifest.local.jsonでoverridesを指定できるようにする ([#1296](https://github.com/bamiyanapp/dev-standards/issues/1296)) ([3272dd9](https://github.com/bamiyanapp/dev-standards/commit/3272dd91cb0b7d0a322d91adfd8e89bde4b0b938))

## [2.115.6](https://github.com/bamiyanapp/dev-standards/compare/v2.115.5...v2.115.6) (2026-11-03)


### Bug Fixes

* 依存フルスキャンがdevDependencies経由のみの脆弱性を除外するようにする ([#1289](https://github.com/bamiyanapp/dev-standards/issues/1289)) ([8ea82df](https://github.com/bamiyanapp/dev-standards/commit/8ea82df1e4a63f9e59953d6cac338d4b78feffcc))

## [2.115.5](https://github.com/bamiyanapp/dev-standards/compare/v2.115.4...v2.115.5) (2026-11-03)


### Bug Fixes

* semantic-release失敗時の原因不明な422エラーと残骸ブランチを解消 ([#1287](https://github.com/bamiyanapp/dev-standards/issues/1287)) ([932e248](https://github.com/bamiyanapp/dev-standards/commit/932e248e64a4cc00da72ef260303255caa3f575d))

## [2.115.4](https://github.com/bamiyanapp/dev-standards/compare/v2.115.3...v2.115.4) (2026-11-03)


### Bug Fixes

* secret-scan jobをgitleaks-actionからgitleaks CLI直接実行へ移行 ([#1286](https://github.com/bamiyanapp/dev-standards/issues/1286)) ([9614ffd](https://github.com/bamiyanapp/dev-standards/commit/9614ffd6ef19cb254895391cdc389ea68399ab6a))

## [2.115.3](https://github.com/bamiyanapp/dev-standards/compare/v2.115.2...v2.115.3) (2026-11-03)


### Bug Fixes

* architecture-check/blast-radiusのdependency-cruiserがTypeScriptを解析しない問題を修正 ([#1285](https://github.com/bamiyanapp/dev-standards/issues/1285)) ([fbce041](https://github.com/bamiyanapp/dev-standards/commit/fbce041873319ce7556a4dffac7d25ca93c5e48e))

## [2.115.2](https://github.com/bamiyanapp/dev-standards/compare/v2.115.1...v2.115.2) (2026-10-31)


### Bug Fixes

* **shared/hooks:** useSpeechRecognitionにJSDoc型注釈を追加 ([#1274](https://github.com/bamiyanapp/dev-standards/issues/1274)) ([7e6bf19](https://github.com/bamiyanapp/dev-standards/commit/7e6bf196f9fbaa58a08447439631f0fa47a32388))

## [2.115.1](https://github.com/bamiyanapp/dev-standards/compare/v2.115.0...v2.115.1) (2026-10-31)


### Bug Fixes

* **shared/hooks:** useSpeechRecognitionのレンダー中ref読み取りを修正 ([#1273](https://github.com/bamiyanapp/dev-standards/issues/1273)) ([6aeea6a](https://github.com/bamiyanapp/dev-standards/commit/6aeea6a3d23466853a002c0e0b3dcbeb951f86e5))

# [2.115.0](https://github.com/bamiyanapp/dev-standards/compare/v2.114.6...v2.115.0) (2026-10-31)


### Features

* **shared/hooks:** ブラウザ標準SpeechRecognitionの共有フックを追加 ([#1271](https://github.com/bamiyanapp/dev-standards/issues/1271)) ([d18a38e](https://github.com/bamiyanapp/dev-standards/commit/d18a38e4c11bf8a61c61558b36770735500046e2))

## [2.114.6](https://github.com/bamiyanapp/dev-standards/compare/v2.114.5...v2.114.6) (2026-10-30)


### Bug Fixes

* self_refを必須入力から任意入力へ緩和する(reusable-ci.yml) ([#1262](https://github.com/bamiyanapp/dev-standards/issues/1262)) ([9498177](https://github.com/bamiyanapp/dev-standards/commit/94981777760e02fc1b9e86b8dc132bd644cd74ee))

## [2.114.5](https://github.com/bamiyanapp/dev-standards/compare/v2.114.4...v2.114.5) (2026-10-29)


### Bug Fixes

* pull_requestイベントでのmermaidキャッシュバスティング無限ループを修正 ([#1260](https://github.com/bamiyanapp/dev-standards/issues/1260)) ([5938ff4](https://github.com/bamiyanapp/dev-standards/commit/5938ff4087e84565530d7c8e8ed29cd316bd5ed4))

## [2.114.4](https://github.com/bamiyanapp/dev-standards/compare/v2.114.3...v2.114.4) (2026-10-29)


### Bug Fixes

* squash merge実行時にPR HEADのSHAを検証し、テストされていないコミットのマージを防ぐ ([#1257](https://github.com/bamiyanapp/dev-standards/issues/1257)) ([3148197](https://github.com/bamiyanapp/dev-standards/commit/31481971501c6c5c0785a2e21ef91c66aad503b6))

## [2.114.3](https://github.com/bamiyanapp/dev-standards/compare/v2.114.2...v2.114.3) (2026-10-29)


### Performance Improvements

* dependency-*-info系4ファイルのnpm registry fetchループを並列化 ([#1248](https://github.com/bamiyanapp/dev-standards/issues/1248)) ([c6b382c](https://github.com/bamiyanapp/dev-standards/commit/c6b382c7055581a7c284c0b0a5da8b1278370778))

## [2.114.2](https://github.com/bamiyanapp/dev-standards/compare/v2.114.1...v2.114.2) (2026-10-29)


### Bug Fixes

* resolve-serverless-backend-urlが対象stage未存在時に異常終了する不具合を修正する ([#1237](https://github.com/bamiyanapp/dev-standards/issues/1237)) ([a9ee636](https://github.com/bamiyanapp/dev-standards/commit/a9ee636dcc720c75e5a3b0fa07cc203485cce868))

## [2.114.1](https://github.com/bamiyanapp/dev-standards/compare/v2.114.0...v2.114.1) (2026-10-25)


### Bug Fixes

* reusable-canary-status.ymlのdocs_output_path書き出しが空になる不具合を修正する ([#1211](https://github.com/bamiyanapp/dev-standards/issues/1211)) ([17dddf6](https://github.com/bamiyanapp/dev-standards/commit/17dddf640182c0ae47fbf522df27f68af1eb1a32))

# [2.114.0](https://github.com/bamiyanapp/dev-standards/compare/v2.113.0...v2.114.0) (2026-10-24)


### Features

* reusable-canary-status.ymlにdocs反映・放置検知・直近実行取得を追加する ([#1208](https://github.com/bamiyanapp/dev-standards/issues/1208)) ([d54b1f3](https://github.com/bamiyanapp/dev-standards/commit/d54b1f3eb3d5e4106eeb318819b05e040f74741b)), closes [#1202](https://github.com/bamiyanapp/dev-standards/issues/1202)

# [2.113.0](https://github.com/bamiyanapp/dev-standards/compare/v2.112.0...v2.113.0) (2026-10-24)


### Features

* reusable-canary-status.ymlにキューイング中・反映済みPR一覧を追加する ([#1207](https://github.com/bamiyanapp/dev-standards/issues/1207)) ([215fad6](https://github.com/bamiyanapp/dev-standards/commit/215fad65a95ece88baee30bbdc06a757e1b0e620)), closes [#1201](https://github.com/bamiyanapp/dev-standards/issues/1201)

# [2.112.0](https://github.com/bamiyanapp/dev-standards/compare/v2.111.0...v2.112.0) (2026-10-24)


### Features

* reusable-canary-status.ymlにbackend/frontendの配信中バージョン表示を追加する ([#1206](https://github.com/bamiyanapp/dev-standards/issues/1206)) ([8b22d96](https://github.com/bamiyanapp/dev-standards/commit/8b22d96d8f7f0231a87e2cb74a7d2739d7da0d81)), closes [#1200](https://github.com/bamiyanapp/dev-standards/issues/1200)

# [2.111.0](https://github.com/bamiyanapp/dev-standards/compare/v2.110.0...v2.111.0) (2026-10-24)


### Features

* canary運用状態の最小スライスをreusable-canary-status.ymlとして実装する ([#1204](https://github.com/bamiyanapp/dev-standards/issues/1204)) ([09db77a](https://github.com/bamiyanapp/dev-standards/commit/09db77a5f30578d7f46aa4c89db9cf24b164eda4)), closes [#1199](https://github.com/bamiyanapp/dev-standards/issues/1199)

# [2.110.0](https://github.com/bamiyanapp/dev-standards/compare/v2.109.2...v2.110.0) (2026-10-24)


### Features

* 採用中のdev-standardsバージョンをREADMEへ表示する複合actionを追加する ([#1198](https://github.com/bamiyanapp/dev-standards/issues/1198)) ([e2dcd48](https://github.com/bamiyanapp/dev-standards/commit/e2dcd48df4e27eda94ce065631c5530a01b81e0b)), closes [#1197](https://github.com/bamiyanapp/dev-standards/issues/1197)

## [2.109.2](https://github.com/bamiyanapp/dev-standards/compare/v2.109.1...v2.109.2) (2026-10-24)


### Bug Fixes

* **ci:** mermaid図キャッシュバスティングをPR自身への直接pushへ変更する ([#1195](https://github.com/bamiyanapp/dev-standards/issues/1195)) ([d2af1dd](https://github.com/bamiyanapp/dev-standards/commit/d2af1ddc53cb5c40df82a9488dde77a39ec92e70)), closes [#1194](https://github.com/bamiyanapp/dev-standards/issues/1194)

## [2.109.1](https://github.com/bamiyanapp/dev-standards/compare/v2.109.0...v2.109.1) (2026-10-24)


### Bug Fixes

* **ci:** mermaid図キャッシュバスティングの判定をソーステキスト比較に変更する ([#1193](https://github.com/bamiyanapp/dev-standards/issues/1193)) ([39220fc](https://github.com/bamiyanapp/dev-standards/commit/39220fc109cf0848c0f1837eeb0b775a8bf785d9))

# [2.109.0](https://github.com/bamiyanapp/dev-standards/compare/v2.108.0...v2.109.0) (2026-10-24)


### Features

* runtime-version-scanの検知結果にNode.jsの既知脆弱性(CVE)情報を付与する ([#1189](https://github.com/bamiyanapp/dev-standards/issues/1189)) ([54d8b60](https://github.com/bamiyanapp/dev-standards/commit/54d8b6093f6f095a7d10ed665e6a9e7a8de28919)), closes [#1188](https://github.com/bamiyanapp/dev-standards/issues/1188)

# [2.108.0](https://github.com/bamiyanapp/dev-standards/compare/v2.107.0...v2.108.0) (2026-10-24)


### Features

* フルスキャンの検知結果にRenovate対応中PRの有無を注記する ([#1185](https://github.com/bamiyanapp/dev-standards/issues/1185)) ([090956b](https://github.com/bamiyanapp/dev-standards/commit/090956be20bbfb5cdbb78a2fb3d8df360e07f241)), closes [#1163](https://github.com/bamiyanapp/dev-standards/issues/1163)

# [2.107.0](https://github.com/bamiyanapp/dev-standards/compare/v2.106.1...v2.107.0) (2026-10-24)


### Features

* Serverless FrameworkのbackendURL解決ロジックを共通actionへ切り出す ([#1180](https://github.com/bamiyanapp/dev-standards/issues/1180)) ([b9521d5](https://github.com/bamiyanapp/dev-standards/commit/b9521d54a953529265fcb327d50e5e83ac05470c)), closes [#1173](https://github.com/bamiyanapp/dev-standards/issues/1173)

## [2.106.1](https://github.com/bamiyanapp/dev-standards/compare/v2.106.0...v2.106.1) (2026-10-24)


### Bug Fixes

* runtime-version-scanで1エンドポイントの到達失敗が全体を失敗させないようにする ([#1175](https://github.com/bamiyanapp/dev-standards/issues/1175)) ([994bc53](https://github.com/bamiyanapp/dev-standards/commit/994bc5398be06c4c5aa5027dad50b05e1a78d80b)), closes [#1170](https://github.com/bamiyanapp/dev-standards/issues/1170)

# [2.106.0](https://github.com/bamiyanapp/dev-standards/compare/v2.105.12...v2.106.0) (2026-10-22)


### Features

* AWS Lambda等のマネージドランタイムのNode.jsバージョン遅延を定期検知する ([#1166](https://github.com/bamiyanapp/dev-standards/issues/1166)) ([feb265a](https://github.com/bamiyanapp/dev-standards/commit/feb265a294ec64e553f15b50c17c7b751bb7fa65)), closes [#1165](https://github.com/bamiyanapp/dev-standards/issues/1165)

## [2.105.12](https://github.com/bamiyanapp/dev-standards/compare/v2.105.11...v2.105.12) (2026-10-22)


### Bug Fixes

* **scripts:** 適用リスク判定から直接依存更新件数によるMedium昇格を削除する ([#1160](https://github.com/bamiyanapp/dev-standards/issues/1160)) ([ee493bc](https://github.com/bamiyanapp/dev-standards/commit/ee493bc22c133d3287c76cb92179e07ba4bb816a)), closes [#1159](https://github.com/bamiyanapp/dev-standards/issues/1159)

## [2.105.11](https://github.com/bamiyanapp/dev-standards/compare/v2.105.10...v2.105.11) (2026-10-22)


### Bug Fixes

* **scripts:** 放置検知・Scorecard確認をdevDependency専用パッケージ対象外にする ([#1157](https://github.com/bamiyanapp/dev-standards/issues/1157)) ([eeecde8](https://github.com/bamiyanapp/dev-standards/commit/eeecde87ff872b1a6269522aea320f0d45f2009c)), closes [#1156](https://github.com/bamiyanapp/dev-standards/issues/1156)

## [2.105.10](https://github.com/bamiyanapp/dev-standards/compare/v2.105.9...v2.105.10) (2026-10-22)


### Bug Fixes

* **scripts:** メンテナンス状態セクションを問題該当行のみ・問題が大きい順に絞り込む ([#1153](https://github.com/bamiyanapp/dev-standards/issues/1153)) ([9c4b763](https://github.com/bamiyanapp/dev-standards/commit/9c4b763a479ba326a9e196157ffa8474ca03c17f)), closes [#1152](https://github.com/bamiyanapp/dev-standards/issues/1152)

## [2.105.9](https://github.com/bamiyanapp/dev-standards/compare/v2.105.8...v2.105.9) (2026-10-22)


### Bug Fixes

* **workflows:** 依存フル脆弱性スキャンの検知結果をJob Summary・標準出力にも詳細表示する ([#1150](https://github.com/bamiyanapp/dev-standards/issues/1150)) ([5a71dda](https://github.com/bamiyanapp/dev-standards/commit/5a71dda70a0c16922c924bfd794b2d673f6db670)), closes [#1149](https://github.com/bamiyanapp/dev-standards/issues/1149)

## [2.105.8](https://github.com/bamiyanapp/dev-standards/compare/v2.105.7...v2.105.8) (2026-10-22)


### Bug Fixes

* **scripts:** check-workflows.jsが参照側リポジトリ自身のワークフローを検証するよう修正する ([#1147](https://github.com/bamiyanapp/dev-standards/issues/1147)) ([715ce5d](https://github.com/bamiyanapp/dev-standards/commit/715ce5d1d53e091203b154338eebe5ab50ce5358)), closes [#1144](https://github.com/bamiyanapp/dev-standards/issues/1144)

## [2.105.7](https://github.com/bamiyanapp/dev-standards/compare/v2.105.6...v2.105.7) (2026-10-22)


### Bug Fixes

* **workflows:** dependency系reusable workflowのself-checkout refをハードコードから必須入力へ変更する ([#1145](https://github.com/bamiyanapp/dev-standards/issues/1145)) ([859b472](https://github.com/bamiyanapp/dev-standards/commit/859b4726b43b8c0dd12b2adfc14640b0de94342e)), closes [#1144](https://github.com/bamiyanapp/dev-standards/issues/1144)

## [2.105.6](https://github.com/bamiyanapp/dev-standards/compare/v2.105.5...v2.105.6) (2026-10-21)


### Bug Fixes

* **docs:** 共有設定ファイルの振る舞い変更にdocs:を使わないようgit-conventionsへ明記する ([#1134](https://github.com/bamiyanapp/dev-standards/issues/1134)) ([2879dd0](https://github.com/bamiyanapp/dev-standards/commit/2879dd0310231f63288b9f545ae1dc4d29a31e17))

## [2.105.5](https://github.com/bamiyanapp/dev-standards/compare/v2.105.4...v2.105.5) (2026-10-21)


### Reverts

* **ci:** 自己参照チェックアウトの動的解決を取り消し、hardcode refをv2.105.4へ統一する ([#1123](https://github.com/bamiyanapp/dev-standards/issues/1123)) ([6863f3f](https://github.com/bamiyanapp/dev-standards/commit/6863f3f3467a4a9cd869c26b15720172ffe64d0a)), closes [#1119](https://github.com/bamiyanapp/dev-standards/issues/1119) [#1071](https://github.com/bamiyanapp/dev-standards/issues/1071)

## [2.105.4](https://github.com/bamiyanapp/dev-standards/compare/v2.105.3...v2.105.4) (2026-10-20)


### Bug Fixes

* **ci:** duplication-checkのスキャン対象をdev-standards submoduleのshared/のみに限定する ([#1121](https://github.com/bamiyanapp/dev-standards/issues/1121)) ([5a65daf](https://github.com/bamiyanapp/dev-standards/commit/5a65dafb851a2053fc38bf4294d5d0678b7aa433)), closes [#621](https://github.com/bamiyanapp/dev-standards/issues/621) [#981](https://github.com/bamiyanapp/dev-standards/issues/981)

## [2.105.3](https://github.com/bamiyanapp/dev-standards/compare/v2.105.2...v2.105.3) (2026-10-20)


### Bug Fixes

* **ci:** reusable-ci.ymlの自己参照チェックアウトをgithub.workflow_refで動的解決する ([#1119](https://github.com/bamiyanapp/dev-standards/issues/1119)) ([496f076](https://github.com/bamiyanapp/dev-standards/commit/496f076cff274ca6a6b83af3762a9c481ec3e2f3)), closes [#1071](https://github.com/bamiyanapp/dev-standards/issues/1071)

## [2.105.2](https://github.com/bamiyanapp/dev-standards/compare/v2.105.1...v2.105.2) (2026-10-20)


### Bug Fixes

* **ci:** merge-pr composite actionにもPRのopen状態確認を反映する ([#1118](https://github.com/bamiyanapp/dev-standards/issues/1118)) ([83af3c4](https://github.com/bamiyanapp/dev-standards/commit/83af3c4f5910fb9d6dd4ecc900b17a092628a017)), closes [#1068](https://github.com/bamiyanapp/dev-standards/issues/1068)

## [2.105.1](https://github.com/bamiyanapp/dev-standards/compare/v2.105.0...v2.105.1) (2026-10-19)


### Bug Fixes

* **scripts:** dependency-full-scan.jsがOSV API 400 Bad Requestで失敗する問題を修正する ([#1112](https://github.com/bamiyanapp/dev-standards/issues/1112)) ([92cf9ac](https://github.com/bamiyanapp/dev-standards/commit/92cf9ace081e5e6d3426a6f711fe6f040baa7e3c))

# [2.105.0](https://github.com/bamiyanapp/dev-standards/compare/v2.104.1...v2.105.0) (2026-10-19)


### Features

* **ci:** mermaid画像リンクの整合性確認をrender-mermaid-diagrams jobへ組み込む ([#1105](https://github.com/bamiyanapp/dev-standards/issues/1105)) ([df50604](https://github.com/bamiyanapp/dev-standards/commit/df50604a8eb6158b8f77aed3ec0c430d91c90739))

## [2.104.1](https://github.com/bamiyanapp/dev-standards/compare/v2.104.0...v2.104.1) (2026-10-19)


### Bug Fixes

* **docs:** cicd-pipeline-specification.mdの画像埋め込みリンク不足を解消する ([#1103](https://github.com/bamiyanapp/dev-standards/issues/1103)) ([424b9f5](https://github.com/bamiyanapp/dev-standards/commit/424b9f56dc5eac6dca1c955198d1ca7f5b66d5e3))

# [2.104.0](https://github.com/bamiyanapp/dev-standards/compare/v2.103.0...v2.104.0) (2026-10-19)


### Features

* **ci:** mainブランチのpackage-lock.jsonを対象にした定期脆弱性スキャンを追加する ([#1098](https://github.com/bamiyanapp/dev-standards/issues/1098)) ([a76ebc4](https://github.com/bamiyanapp/dev-standards/commit/a76ebc48ffde6a43a3c98c64f9bce7ad93ece1ee))

# [2.103.0](https://github.com/bamiyanapp/dev-standards/compare/v2.102.1...v2.103.0) (2026-10-19)


### Features

* **renovate:** lockfile全体の定期メンテナンスを有効化する ([#1096](https://github.com/bamiyanapp/dev-standards/issues/1096)) ([9a24865](https://github.com/bamiyanapp/dev-standards/commit/9a24865cc92a8ffe9cef859af8c5514906cdbb02))

## [2.102.1](https://github.com/bamiyanapp/dev-standards/compare/v2.102.0...v2.102.1) (2026-10-19)


### Bug Fixes

* **ci:** 適用リスクHigh・維持リスクLowの自動クローズを有効化し、Low表記を実装と揃える ([#1092](https://github.com/bamiyanapp/dev-standards/issues/1092)) ([b20b0af](https://github.com/bamiyanapp/dev-standards/commit/b20b0aff81daaa0b39deee509f5bcbfc99b2fb23))

# [2.102.0](https://github.com/bamiyanapp/dev-standards/compare/v2.101.0...v2.102.0) (2026-10-18)


### Features

* **dependency-risk:** 放置検知・Scorecard確認の実行結果を常にRisk Summaryへ表示する ([#1087](https://github.com/bamiyanapp/dev-standards/issues/1087)) ([afef4f5](https://github.com/bamiyanapp/dev-standards/commit/afef4f57a4aa8d4d4e55f7228e95b374d5deed35))

# [2.101.0](https://github.com/bamiyanapp/dev-standards/compare/v2.100.0...v2.101.0) (2026-10-18)


### Features

* **dependency-risk:** OpenSSF Scorecardによる依存パッケージの質的評価を追加する ([#1080](https://github.com/bamiyanapp/dev-standards/issues/1080)) ([0c89063](https://github.com/bamiyanapp/dev-standards/commit/0c89063219389758ba722b5a5962f12b38c41744))

# [2.100.0](https://github.com/bamiyanapp/dev-standards/compare/v2.99.1...v2.100.0) (2026-10-18)


### Features

* **dependency-risk:** 最終リリース日ベースの放置パッケージ検知を追加する ([#1078](https://github.com/bamiyanapp/dev-standards/issues/1078)) ([b2b16e4](https://github.com/bamiyanapp/dev-standards/commit/b2b16e49a219a321c9aef9efcab56fbc0ce6e33b))

## [2.99.1](https://github.com/bamiyanapp/dev-standards/compare/v2.99.0...v2.99.1) (2026-10-18)


### Bug Fixes

* **ci:** mergeジョブでPRが現在もopen状態かを確認してからマージする ([#1069](https://github.com/bamiyanapp/dev-standards/issues/1069)) ([0d25fe1](https://github.com/bamiyanapp/dev-standards/commit/0d25fe184e560015e4234c7e0978415bd159e501))

# [2.99.0](https://github.com/bamiyanapp/dev-standards/compare/v2.98.3...v2.99.0) (2026-10-18)


### Features

* **ci:** Lighthouse CIのスコアでmergeをブロックできるオプションを追加する ([#1064](https://github.com/bamiyanapp/dev-standards/issues/1064)) ([e90e3b4](https://github.com/bamiyanapp/dev-standards/commit/e90e3b41b4df24bb0b4eebb30d26cda33205e3e5))

## [2.98.3](https://github.com/bamiyanapp/dev-standards/compare/v2.98.2...v2.98.3) (2026-10-18)


### Bug Fixes

* **ci:** Lighthouseスコア表からPWA列を削除する ([#1059](https://github.com/bamiyanapp/dev-standards/issues/1059)) ([7bf15f9](https://github.com/bamiyanapp/dev-standards/commit/7bf15f9b4ae7d0488917c89370b22bbb14305a1c))

## [2.98.2](https://github.com/bamiyanapp/dev-standards/compare/v2.98.1...v2.98.2) (2026-10-18)


### Bug Fixes

* **ci:** Lighthouseスコア表を縦横転換する ([#1054](https://github.com/bamiyanapp/dev-standards/issues/1054)) ([5a6a2e0](https://github.com/bamiyanapp/dev-standards/commit/5a6a2e0957a20c4799472243863663f2f20236b0))

## [2.98.1](https://github.com/bamiyanapp/dev-standards/compare/v2.98.0...v2.98.1) (2026-10-18)


### Bug Fixes

* **ci:** 他のdev-standards自己参照チェックアウトをv2.98.0へ更新する ([#1051](https://github.com/bamiyanapp/dev-standards/issues/1051)) ([dea3701](https://github.com/bamiyanapp/dev-standards/commit/dea3701ad5346075b1852af7c8153ed15e980e06))

# [2.98.0](https://github.com/bamiyanapp/dev-standards/compare/v2.97.7...v2.98.0) (2026-10-17)


### Features

* **ci:** Lighthouse CIサマリーへカテゴリ別スコアを追加する ([#1048](https://github.com/bamiyanapp/dev-standards/issues/1048)) ([70568a9](https://github.com/bamiyanapp/dev-standards/commit/70568a992124409b5015a7696607f1fea05384db))

## [2.97.7](https://github.com/bamiyanapp/dev-standards/compare/v2.97.6...v2.97.7) (2026-10-17)


### Bug Fixes

* **risk:** ブラスト半径による昇格をmediumへのキャップ方式に変更する ([#1042](https://github.com/bamiyanapp/dev-standards/issues/1042)) ([ea8f188](https://github.com/bamiyanapp/dev-standards/commit/ea8f1880cdb0a441ad792e1bd312be3b285e4837)), closes [#1040](https://github.com/bamiyanapp/dev-standards/issues/1040) [#1041](https://github.com/bamiyanapp/dev-standards/issues/1041)

## [2.97.6](https://github.com/bamiyanapp/dev-standards/compare/v2.97.5...v2.97.6) (2026-10-17)


### Bug Fixes

* **ci:** 他のdev-standards自己参照チェックアウトを最新タグへ更新する ([#1036](https://github.com/bamiyanapp/dev-standards/issues/1036)) ([545d3dc](https://github.com/bamiyanapp/dev-standards/commit/545d3dc564603ba357028a53abe3a79224d66c28)), closes [#1030](https://github.com/bamiyanapp/dev-standards/issues/1030)

## [2.97.5](https://github.com/bamiyanapp/dev-standards/compare/v2.97.4...v2.97.5) (2026-10-17)


### Bug Fixes

* **ci:** Lighthouseサマリー用dev-standards自己チェックアウトのGITHUB_WORKFLOW_REF方式を元に戻す ([#1034](https://github.com/bamiyanapp/dev-standards/issues/1034)) ([ea0997e](https://github.com/bamiyanapp/dev-standards/commit/ea0997e1a1d9290d30177b9efe9b4acc5082cc27)), closes [#1033](https://github.com/bamiyanapp/dev-standards/issues/1033)

## [2.97.4](https://github.com/bamiyanapp/dev-standards/compare/v2.97.3...v2.97.4) (2026-10-17)


### Bug Fixes

* **ci:** Lighthouseサマリー用dev-standards自己チェックアウトのref固定を解消する ([#1031](https://github.com/bamiyanapp/dev-standards/issues/1031)) ([075e2e8](https://github.com/bamiyanapp/dev-standards/commit/075e2e8824364c37cdb85dad3885761cbb0ec16b)), closes [dev-standards#1017](https://github.com/dev-standards/issues/1017) [#1029](https://github.com/bamiyanapp/dev-standards/issues/1029)

## [2.97.3](https://github.com/bamiyanapp/dev-standards/compare/v2.97.2...v2.97.3) (2026-10-17)


### Bug Fixes

* **ci:** detectServerStartedがタイムアウトせず速く起動した正常系を検知できない問題を修正する ([#1023](https://github.com/bamiyanapp/dev-standards/issues/1023)) ([a9275e5](https://github.com/bamiyanapp/dev-standards/commit/a9275e5d76e46f78853471ba563d931895f1bda3)), closes [#1022](https://github.com/bamiyanapp/dev-standards/issues/1022)

## [2.97.2](https://github.com/bamiyanapp/dev-standards/compare/v2.97.1...v2.97.2) (2026-10-17)


### Bug Fixes

* **ci:** detectServerStartedがANSIエスケープで分断されたLocal:を検知できない問題を修正する ([#1018](https://github.com/bamiyanapp/dev-standards/issues/1018)) ([8d2c5c3](https://github.com/bamiyanapp/dev-standards/commit/8d2c5c3d955d0e6742d0bbeff221fb5b8b39af13)), closes [#1017](https://github.com/bamiyanapp/dev-standards/issues/1017)

## [2.97.1](https://github.com/bamiyanapp/dev-standards/compare/v2.97.0...v2.97.1) (2026-10-17)


### Bug Fixes

* **ci:** mermaid図のキャッシュバスティングを実際に画像が変わった場合のみ行う ([#1013](https://github.com/bamiyanapp/dev-standards/issues/1013)) ([8812c97](https://github.com/bamiyanapp/dev-standards/commit/8812c978259aba19ca7b21bf14677c2eae0f2e68)), closes [#1012](https://github.com/bamiyanapp/dev-standards/issues/1012)

# [2.97.0](https://github.com/bamiyanapp/dev-standards/compare/v2.96.0...v2.97.0) (2026-10-17)


### Features

* **ci:** reusable-ci.ymlのステップ名を日本語化する（5/5: dependency-risk-summary） ([#1008](https://github.com/bamiyanapp/dev-standards/issues/1008)) ([6b97dfc](https://github.com/bamiyanapp/dev-standards/commit/6b97dfc5fb965d3ce8beea6dedd797b372f1debb))

# [2.96.0](https://github.com/bamiyanapp/dev-standards/compare/v2.95.0...v2.96.0) (2026-10-17)


### Features

* **ci:** reusable-ci.ymlのステップ名を日本語化する（4/5: standards-check等） ([#1007](https://github.com/bamiyanapp/dev-standards/issues/1007)) ([12b71fe](https://github.com/bamiyanapp/dev-standards/commit/12b71fede55d504b2ac00a82bc74365d96353a8b))

# [2.95.0](https://github.com/bamiyanapp/dev-standards/compare/v2.94.0...v2.95.0) (2026-10-17)


### Features

* **ci:** reusable-ci.ymlのステップ名を日本語化する（3/5: frontend-e2e-test等） ([#1004](https://github.com/bamiyanapp/dev-standards/issues/1004)) ([6ab1343](https://github.com/bamiyanapp/dev-standards/commit/6ab134325fbe9a3f93c2e0587f5081b7dfcec1cd))

# [2.94.0](https://github.com/bamiyanapp/dev-standards/compare/v2.93.0...v2.94.0) (2026-10-17)


### Features

* **ci:** reusable-ci.ymlのステップ名を日本語化する（2/5: frontend-test等） ([#1002](https://github.com/bamiyanapp/dev-standards/issues/1002)) ([81b1807](https://github.com/bamiyanapp/dev-standards/commit/81b1807ba074db01b5452188941352a3f2db6d7f))

# [2.93.0](https://github.com/bamiyanapp/dev-standards/compare/v2.92.0...v2.93.0) (2026-10-17)


### Features

* **ci:** reusable-ci.ymlのステップ名を日本語化する（1/5: commitlint等） ([#1001](https://github.com/bamiyanapp/dev-standards/issues/1001)) ([c6abc1d](https://github.com/bamiyanapp/dev-standards/commit/c6abc1d34d8a70434c2d0c077bd6a4a6a383cd29))

# [2.92.0](https://github.com/bamiyanapp/dev-standards/compare/v2.91.0...v2.92.0) (2026-10-17)


### Features

* **ci:** reusable-promote-canary.ymlの残りステップ名を日本語化する ([#999](https://github.com/bamiyanapp/dev-standards/issues/999)) ([5041060](https://github.com/bamiyanapp/dev-standards/commit/50410600a1185cab4a177a12a1f89b3695a521b5))

# [2.91.0](https://github.com/bamiyanapp/dev-standards/compare/v2.90.0...v2.91.0) (2026-10-17)


### Features

* **ci:** reusable-cd.ymlのステップ名を日本語化する ([#997](https://github.com/bamiyanapp/dev-standards/issues/997)) ([22b9461](https://github.com/bamiyanapp/dev-standards/commit/22b94619f35849d095075b53d42da32d5849d7a0))
* **ci:** reusable-dependency-deprecation-scan.ymlのステップ名を日本語化する ([#996](https://github.com/bamiyanapp/dev-standards/issues/996)) ([d33b6b7](https://github.com/bamiyanapp/dev-standards/commit/d33b6b769e8ce9ab76a4fb0d72687377c7d4223d))

# [2.90.0](https://github.com/bamiyanapp/dev-standards/compare/v2.89.0...v2.90.0) (2026-10-17)


### Features

* **ci:** 小規模ワークフローのステップ名を日本語化する ([#995](https://github.com/bamiyanapp/dev-standards/issues/995)) ([a4b9f15](https://github.com/bamiyanapp/dev-standards/commit/a4b9f150ed9ec8194a94659b7ff62fac1c3c00bb))

# [2.89.0](https://github.com/bamiyanapp/dev-standards/compare/v2.88.0...v2.89.0) (2026-10-17)


### Features

* **ci:** dev-standards自身のci.yml・cd.ymlの残りジョブへ日本語表示名を追加する ([#992](https://github.com/bamiyanapp/dev-standards/issues/992)) ([e28963d](https://github.com/bamiyanapp/dev-standards/commit/e28963dab89c41d8edb43db472918bb61b8133e8))

# [2.88.0](https://github.com/bamiyanapp/dev-standards/compare/v2.87.0...v2.88.0) (2026-10-17)


### Features

* **ci:** lighthouse-ci jobへ日本語要約を組み込む ([#989](https://github.com/bamiyanapp/dev-standards/issues/989)) ([04ea5d4](https://github.com/bamiyanapp/dev-standards/commit/04ea5d4f6bc80e4a4af5757475243e8a173041a1))

# [2.87.0](https://github.com/bamiyanapp/dev-standards/compare/v2.86.0...v2.87.0) (2026-10-17)


### Features

* **ci:** reusable workflow群のジョブ表示名を日本語化する ([#985](https://github.com/bamiyanapp/dev-standards/issues/985)) ([03255f5](https://github.com/bamiyanapp/dev-standards/commit/03255f59c523067cdd903c419f28f3ca0d195f58))

# [2.86.0](https://github.com/bamiyanapp/dev-standards/compare/v2.85.1...v2.86.0) (2026-10-17)


### Features

* **ci:** Lighthouse CI結果を日本語で要約するパーサーを追加する ([#983](https://github.com/bamiyanapp/dev-standards/issues/983)) ([6face46](https://github.com/bamiyanapp/dev-standards/commit/6face46b7d58958bdf177df177e4469b9d59fed5))

## [2.85.1](https://github.com/bamiyanapp/dev-standards/compare/v2.85.0...v2.85.1) (2026-10-17)


### Bug Fixes

* **ci:** reusable-dependency-deprecation-scan.ymlの自己参照refを修正する ([#978](https://github.com/bamiyanapp/dev-standards/issues/978)) ([0d0160b](https://github.com/bamiyanapp/dev-standards/commit/0d0160b9c08a54cd4e2a3df4e70ed9f3b07f821a))

# [2.85.0](https://github.com/bamiyanapp/dev-standards/compare/v2.84.0...v2.85.0) (2026-10-17)


### Features

* **risk:** dependency-risk-summary jobへdeprecated検知を組み込む ([#975](https://github.com/bamiyanapp/dev-standards/issues/975)) ([d7824ac](https://github.com/bamiyanapp/dev-standards/commit/d7824ac5bcf4edd3db484fece6ed30fdeee8bef6))

# [2.84.0](https://github.com/bamiyanapp/dev-standards/compare/v2.83.0...v2.84.0) (2026-10-17)


### Features

* **risk:** 更新PRの有無に関わらず依存のdeprecated状態を定期スキャンする ([#972](https://github.com/bamiyanapp/dev-standards/issues/972)) ([61e3a53](https://github.com/bamiyanapp/dev-standards/commit/61e3a53a081c2410afd707229a9b893a04ef1e17))

# [2.83.0](https://github.com/bamiyanapp/dev-standards/compare/v2.82.4...v2.83.0) (2026-10-17)


### Features

* **risk:** Risk Summaryにnpm registryのdeprecatedフラグ検知を追加する ([#967](https://github.com/bamiyanapp/dev-standards/issues/967)) ([33bef67](https://github.com/bamiyanapp/dev-standards/commit/33bef6728401a82aa378b3caa3a9baf9aa5933f1))

## [2.82.4](https://github.com/bamiyanapp/dev-standards/compare/v2.82.3...v2.82.4) (2026-10-16)


### Bug Fixes

* **ci:** canaryスタック自動削除の対象にUPDATE_ROLLBACK_COMPLETEを追加する ([#964](https://github.com/bamiyanapp/dev-standards/issues/964)) ([bb52968](https://github.com/bamiyanapp/dev-standards/commit/bb52968a747df3fe400b117131ca2bcc7210f064)), closes [karuta#1676](https://github.com/karuta/issues/1676)

## [2.82.3](https://github.com/bamiyanapp/dev-standards/compare/v2.82.2...v2.82.3) (2026-10-16)


### Bug Fixes

* **ci:** 失敗状態で残ったcanaryスタックを自動削除しFREEとみなす ([#960](https://github.com/bamiyanapp/dev-standards/issues/960)) ([940393f](https://github.com/bamiyanapp/dev-standards/commit/940393f8960b12b668095211c3427b67c140fb8a)), closes [karuta#1676](https://github.com/karuta/issues/1676)

## [2.82.2](https://github.com/bamiyanapp/dev-standards/compare/v2.82.1...v2.82.2) (2026-10-16)


### Bug Fixes

* **ci:** canaryデプロイのIAMロール伝播待ちエラーをリトライで吸収する ([#956](https://github.com/bamiyanapp/dev-standards/issues/956)) ([5bc82e2](https://github.com/bamiyanapp/dev-standards/commit/5bc82e2f58f01235d6a7734f3887a46f0e362ec8)), closes [karuta#1676](https://github.com/karuta/issues/1676)

## [2.82.1](https://github.com/bamiyanapp/dev-standards/compare/v2.82.0...v2.82.1) (2026-10-16)


### Bug Fixes

* **ci:** check-rollback-stalenessをジョブ単位の成否で判定する ([#954](https://github.com/bamiyanapp/dev-standards/issues/954)) ([29e9b4c](https://github.com/bamiyanapp/dev-standards/commit/29e9b4ca786a7c10d84cdd7bd1ac70dc10ae54a8)), closes [#953](https://github.com/bamiyanapp/dev-standards/issues/953)

# [2.82.0](https://github.com/bamiyanapp/dev-standards/compare/v2.81.0...v2.82.0) (2026-10-15)


### Features

* **ci:** kill switchの戻し忘れを検知する複合actionを追加する ([#951](https://github.com/bamiyanapp/dev-standards/issues/951)) ([5990e7e](https://github.com/bamiyanapp/dev-standards/commit/5990e7e4470ae90f423b5a1f07220950569a580a)), closes [#950](https://github.com/bamiyanapp/dev-standards/issues/950)

# [2.81.0](https://github.com/bamiyanapp/dev-standards/compare/v2.80.0...v2.81.0) (2026-10-15)


### Features

* **ci:** reusable-rollback-to-stable.ymlへvalue inputを追加し復帰にも使えるようにする ([#948](https://github.com/bamiyanapp/dev-standards/issues/948)) ([4ea4fd0](https://github.com/bamiyanapp/dev-standards/commit/4ea4fd06f79015fc43dae1189b1201827265e6af)), closes [karuta#1662](https://github.com/karuta/issues/1662)

# [2.80.0](https://github.com/bamiyanapp/dev-standards/compare/v2.79.0...v2.80.0) (2026-10-15)


### Features

* **ci:** Lighthouse CIによるパフォーマンス・PWAスコア計測jobを追加する ([#943](https://github.com/bamiyanapp/dev-standards/issues/943)) ([652aa2b](https://github.com/bamiyanapp/dev-standards/commit/652aa2b44d0b11cb95426374eadfdb270cba8df7))

# [2.79.0](https://github.com/bamiyanapp/dev-standards/compare/v2.78.2...v2.79.0) (2026-10-15)


### Features

* **ci:** バンドルサイズ予算チェックを追加し、2件のドキュメント不備を解消する ([#940](https://github.com/bamiyanapp/dev-standards/issues/940)) ([1e67c88](https://github.com/bamiyanapp/dev-standards/commit/1e67c8818aaadd5d34af76496c945852aaaa2e01)), closes [#893](https://github.com/bamiyanapp/dev-standards/issues/893) [#887](https://github.com/bamiyanapp/dev-standards/issues/887) [#904](https://github.com/bamiyanapp/dev-standards/issues/904)

## [2.78.2](https://github.com/bamiyanapp/dev-standards/compare/v2.78.1...v2.78.2) (2026-10-15)


### Bug Fixes

* **ci:** canary-validated worktreeのサブモジュール未初期化・デプロイハングを修正する ([#928](https://github.com/bamiyanapp/dev-standards/issues/928)) ([2f42e1f](https://github.com/bamiyanapp/dev-standards/commit/2f42e1f98be9f878fc8ada226ff8968112289173)), closes [#927](https://github.com/bamiyanapp/dev-standards/issues/927)

## [2.78.1](https://github.com/bamiyanapp/dev-standards/compare/v2.78.0...v2.78.1) (2026-10-13)


### Bug Fixes

* **ci:** canaryが実際に検証したコミットのみをstableへ昇格する ([#920](https://github.com/bamiyanapp/dev-standards/issues/920)) ([895718e](https://github.com/bamiyanapp/dev-standards/commit/895718e55c42fbd573602b15a537bb44a2e22d15)), closes [#919](https://github.com/bamiyanapp/dev-standards/issues/919)

# [2.78.0](https://github.com/bamiyanapp/dev-standards/compare/v2.77.2...v2.78.0) (2026-10-13)


### Features

* **ci:** reusable-promote-canary.ymlの猶予期間を時間単位でも指定可能にする ([#917](https://github.com/bamiyanapp/dev-standards/issues/917)) ([bd6878a](https://github.com/bamiyanapp/dev-standards/commit/bd6878a93572449baaebb6902c64c79949a75100)), closes [#916](https://github.com/bamiyanapp/dev-standards/issues/916)

## [2.77.2](https://github.com/bamiyanapp/dev-standards/compare/v2.77.1...v2.77.2) (2026-10-12)


### Bug Fixes

* **ci:** commit-via-pr自己参照タグをv2.77.1へ更新する ([#906](https://github.com/bamiyanapp/dev-standards/issues/906)) ([7d75f18](https://github.com/bamiyanapp/dev-standards/commit/7d75f18730a6a05f21358ddbf397178b50e2eb31)), closes [#905](https://github.com/bamiyanapp/dev-standards/issues/905) [#903](https://github.com/bamiyanapp/dev-standards/issues/903)

## [2.77.1](https://github.com/bamiyanapp/dev-standards/compare/v2.77.0...v2.77.1) (2026-10-11)


### Bug Fixes

* **ci:** commit-via-pr/action.ymlのdescription内のgithubコンテキスト参照を除去する ([#903](https://github.com/bamiyanapp/dev-standards/issues/903)) ([ff99310](https://github.com/bamiyanapp/dev-standards/commit/ff99310d75496b1c64ff53d344480c5b1307138a))

# [2.77.0](https://github.com/bamiyanapp/dev-standards/compare/v2.76.0...v2.77.0) (2026-10-11)


### Features

* **ui:** フロントエンドのビルド時バージョンをversion.jsonとして公開する共通ヘルパーを追加する ([#897](https://github.com/bamiyanapp/dev-standards/issues/897)) ([8b8d45c](https://github.com/bamiyanapp/dev-standards/commit/8b8d45cc4584c16b6f8e6ec8cfd3d0b3448179da)), closes [#896](https://github.com/bamiyanapp/dev-standards/issues/896)

# [2.76.0](https://github.com/bamiyanapp/dev-standards/compare/v2.75.5...v2.76.0) (2026-10-11)


### Features

* **ci:** PR差分の秘密情報検知（secret-scan）を追加する ([#894](https://github.com/bamiyanapp/dev-standards/issues/894)) ([8452a4b](https://github.com/bamiyanapp/dev-standards/commit/8452a4b7463fd12a57b88a24853b73326d0f98dd))

## [2.75.5](https://github.com/bamiyanapp/dev-standards/compare/v2.75.4...v2.75.5) (2026-10-11)


### Bug Fixes

* **ci:** commit-via-pr自己参照をv2.75.4へ固定する ([#889](https://github.com/bamiyanapp/dev-standards/issues/889)) ([4581ac2](https://github.com/bamiyanapp/dev-standards/commit/4581ac2386afb49bc425669d118cc84b8c84e376))

## [2.75.4](https://github.com/bamiyanapp/dev-standards/compare/v2.75.3...v2.75.4) (2026-10-11)


### Bug Fixes

* **ci:** dead-link-checkのsubmodules未指定・doc-duplication-checkのglob未展開を修正する ([#886](https://github.com/bamiyanapp/dev-standards/issues/886)) ([1c14bfd](https://github.com/bamiyanapp/dev-standards/commit/1c14bfdc9790c0c76b80d4f71a78ca78e7c708ee))

## [2.75.3](https://github.com/bamiyanapp/dev-standards/compare/v2.75.2...v2.75.3) (2026-10-11)


### Bug Fixes

* **docs:** symlinkされたSKILL.mdのdocs/への相対リンクを絶対URLへ修正する ([#883](https://github.com/bamiyanapp/dev-standards/issues/883)) ([074b4e9](https://github.com/bamiyanapp/dev-standards/commit/074b4e98cfb875e4130fa7a965acebffd0f44c42))

## [2.75.2](https://github.com/bamiyanapp/dev-standards/compare/v2.75.1...v2.75.2) (2026-10-11)


### Bug Fixes

* **ci:** doc-reachability-checkのglob展開がsymlinkされたディレクトリを辿れない不具合を修正する ([#882](https://github.com/bamiyanapp/dev-standards/issues/882)) ([fca09f7](https://github.com/bamiyanapp/dev-standards/commit/fca09f77e4652b08d770481617bcdfc1def2ef4c))

## [2.75.1](https://github.com/bamiyanapp/dev-standards/compare/v2.75.0...v2.75.1) (2026-10-11)


### Bug Fixes

* **ci:** reusable-promote-canary.ymlでstableがcanaryを追い越した場合、キュー待ちの有無に関わらずcanaryを強制リフレッシュする ([#879](https://github.com/bamiyanapp/dev-standards/issues/879)) ([cfad6c2](https://github.com/bamiyanapp/dev-standards/commit/cfad6c24897e5bbe82f8abcfbda9fc2b10cb211c))

# [2.75.0](https://github.com/bamiyanapp/dev-standards/compare/v2.74.0...v2.75.0) (2026-10-11)


### Features

* **ci:** reusable-promote-canary.ymlへcanary_exists KVSキー管理を追加する ([#877](https://github.com/bamiyanapp/dev-standards/issues/877)) ([3e8e6b7](https://github.com/bamiyanapp/dev-standards/commit/3e8e6b7f6958b9eaf3d2aa40d35426af7a918946))

# [2.74.0](https://github.com/bamiyanapp/dev-standards/compare/v2.73.0...v2.74.0) (2026-10-10)


### Features

* **ci:** 参照側workflowとdev-standards reusable workflow/actionの重複を検知するCIチェックを追加する ([#875](https://github.com/bamiyanapp/dev-standards/issues/875)) ([f7adb10](https://github.com/bamiyanapp/dev-standards/commit/f7adb10bedf818872a5d2ee928070faee9e76bf0))

# [2.73.0](https://github.com/bamiyanapp/dev-standards/compare/v2.72.0...v2.73.0) (2026-10-10)


### Features

* **ci:** 「新ブランチ→PR→API squash merge」パターンを共通composite actionへ切り出す ([#868](https://github.com/bamiyanapp/dev-standards/issues/868)) ([72ef315](https://github.com/bamiyanapp/dev-standards/commit/72ef3158b49ea3009dca0f5c3746d093937205a8))

# [2.72.0](https://github.com/bamiyanapp/dev-standards/compare/v2.71.2...v2.72.0) (2026-10-10)


### Features

* **ci:** README等から到達できない孤立ドキュメントを検知するCIチェックを追加する ([#849](https://github.com/bamiyanapp/dev-standards/issues/849)) ([e5cd615](https://github.com/bamiyanapp/dev-standards/commit/e5cd615e5592a582295d4945a5f1fe4c75e1ce3d))

## [2.71.2](https://github.com/bamiyanapp/dev-standards/compare/v2.71.1...v2.71.2) (2026-10-10)


### Bug Fixes

* **ci:** mermaidキャッシュバスティング用コミットをブランチ作成前にrebaseする ([#828](https://github.com/bamiyanapp/dev-standards/issues/828)) ([95e7eac](https://github.com/bamiyanapp/dev-standards/commit/95e7eac0b407e84b1081839eab9ad508dbc12c1e))

## [2.71.1](https://github.com/bamiyanapp/dev-standards/compare/v2.71.0...v2.71.1) (2026-10-10)


### Bug Fixes

* **skills:** PR作成後に手動マージを毎回依頼しないようgit-workflowを修正する ([#826](https://github.com/bamiyanapp/dev-standards/issues/826)) ([6f556d6](https://github.com/bamiyanapp/dev-standards/commit/6f556d65eb58d99e303eb0a4e2d7a9c83220f50b))

# [2.71.0](https://github.com/bamiyanapp/dev-standards/compare/v2.70.0...v2.71.0) (2026-10-10)


### Features

* **skills:** サンドボックス到達不能時の調査手順をSkillとして新設する ([#823](https://github.com/bamiyanapp/dev-standards/issues/823)) ([0645ab3](https://github.com/bamiyanapp/dev-standards/commit/0645ab3333fadbce9791fff4be5bed232452db87))

# [2.70.0](https://github.com/bamiyanapp/dev-standards/compare/v2.69.1...v2.70.0) (2026-10-10)


### Features

* **skills:** open PRを横断的に巡回しコンフリクトを解消・放置PRを報告するpr-sweep Skillを新設する ([#819](https://github.com/bamiyanapp/dev-standards/issues/819)) ([fdb7c1d](https://github.com/bamiyanapp/dev-standards/commit/fdb7c1de3ba0cd78681e487d46f5449692361b9f)), closes [#816](https://github.com/bamiyanapp/dev-standards/issues/816)

## [2.69.1](https://github.com/bamiyanapp/dev-standards/compare/v2.69.0...v2.69.1) (2026-10-10)


### Bug Fixes

* **ci:** ブラスト半径判定の前にnpm installを実行し重要パス検知の空振りを修正する ([#814](https://github.com/bamiyanapp/dev-standards/issues/814)) ([f9ecd2f](https://github.com/bamiyanapp/dev-standards/commit/f9ecd2f9015716df1f672b3d5cc8104de7eca413)), closes [#813](https://github.com/bamiyanapp/dev-standards/issues/813)

# [2.69.0](https://github.com/bamiyanapp/dev-standards/compare/v2.68.1...v2.69.0) (2026-10-09)


### Features

* **textlint:** 他ドキュメントへの未リンク参照を検知するルールを追加する ([#787](https://github.com/bamiyanapp/dev-standards/issues/787)) ([2e7655c](https://github.com/bamiyanapp/dev-standards/commit/2e7655ce764c2dfa67eb23e5a71259e24d219155))

## [2.68.1](https://github.com/bamiyanapp/dev-standards/compare/v2.68.0...v2.68.1) (2026-10-09)


### Bug Fixes

* **deps:** update dependency pixelmatch to v8 ([#775](https://github.com/bamiyanapp/dev-standards/issues/775)) ([66c0950](https://github.com/bamiyanapp/dev-standards/commit/66c095030cf85bd689fefb3e04e656bfbc8724b1))

# [2.68.0](https://github.com/bamiyanapp/dev-standards/compare/v2.67.0...v2.68.0) (2026-10-08)


### Features

* **cd:** 旧URL移行ページ（kill switch）を複合action化する ([#769](https://github.com/bamiyanapp/dev-standards/issues/769)) ([a43b7b1](https://github.com/bamiyanapp/dev-standards/commit/a43b7b1b63084b07f45db21eef003b58b80dddbd))

# [2.67.0](https://github.com/bamiyanapp/dev-standards/compare/v2.66.0...v2.67.0) (2026-10-08)


### Features

* **cd:** 自動昇格workflowをreusable workflow化する ([#767](https://github.com/bamiyanapp/dev-standards/issues/767)) ([763b15a](https://github.com/bamiyanapp/dev-standards/commit/763b15ab6fed334e3177d8d07a4f7f3908112575))

# [2.66.0](https://github.com/bamiyanapp/dev-standards/compare/v2.65.0...v2.66.0) (2026-10-08)


### Features

* **cd:** 管理者ロールバックworkflowをreusable workflow化する ([#765](https://github.com/bamiyanapp/dev-standards/issues/765)) ([d7192dd](https://github.com/bamiyanapp/dev-standards/commit/d7192dd6ecf0d3b66a142c3c1a36b3cc800fbc96))

# [2.65.0](https://github.com/bamiyanapp/dev-standards/compare/v2.64.0...v2.65.0) (2026-10-08)


### Features

* **cd:** DynamoDBオンデマンドバックアップworkflowを汎用化する ([#764](https://github.com/bamiyanapp/dev-standards/issues/764)) ([1ef04a4](https://github.com/bamiyanapp/dev-standards/commit/1ef04a4d39a1bdf29df741b214ecbd96b7a0f85a))

# [2.64.0](https://github.com/bamiyanapp/dev-standards/compare/v2.63.0...v2.64.0) (2026-10-08)


### Features

* **risk:** dev-standards自身のRisk履歴をプロダクト側PRへ注記する ([#761](https://github.com/bamiyanapp/dev-standards/issues/761)) ([2d71828](https://github.com/bamiyanapp/dev-standards/commit/2d7182835d97c29c8b65ab42409373a0742d97ff)), closes [#746](https://github.com/bamiyanapp/dev-standards/issues/746)

# [2.63.0](https://github.com/bamiyanapp/dev-standards/compare/v2.62.0...v2.63.0) (2026-10-08)


### Features

* **cd:** dev-standards自身のRisk判定結果を履歴ファイルへ記録する ([#749](https://github.com/bamiyanapp/dev-standards/issues/749)) ([c755a08](https://github.com/bamiyanapp/dev-standards/commit/c755a086dd2194fa608ede9c5e8eade8b4665ca8))

# [2.62.0](https://github.com/bamiyanapp/dev-standards/compare/v2.61.2...v2.62.0) (2026-10-08)


### Features

* **ci:** 適用リスク高・維持リスク低のbot作成PRを自動コメント・クローズする ([#747](https://github.com/bamiyanapp/dev-standards/issues/747)) ([eadb207](https://github.com/bamiyanapp/dev-standards/commit/eadb207ba6b830833f221c11a56818456321e96b))

## [2.61.2](https://github.com/bamiyanapp/dev-standards/compare/v2.61.1...v2.61.2) (2026-10-05)


### Bug Fixes

* **ci:** render-mermaid-diagramsのキャッシュバスティングをPR経由フォールバックへ切り替える ([#735](https://github.com/bamiyanapp/dev-standards/issues/735)) ([c27cbe5](https://github.com/bamiyanapp/dev-standards/commit/c27cbe5ce0bdd903e8b0c210fab4e041d864c82a))

## [2.61.1](https://github.com/bamiyanapp/dev-standards/compare/v2.61.0...v2.61.1) (2026-10-04)


### Bug Fixes

* **ci:** 新規パッケージ追加のみの場合もRisk Summaryを投稿する ([#732](https://github.com/bamiyanapp/dev-standards/issues/732)) ([b834c84](https://github.com/bamiyanapp/dev-standards/commit/b834c8448b3ec3dfcfb0452a0ef75e70167c7a0e))

# [2.61.0](https://github.com/bamiyanapp/dev-standards/compare/v2.60.0...v2.61.0) (2026-10-04)


### Features

* **shared/ui:** ErrorBoundaryへfallbackUrl propを追加する ([#730](https://github.com/bamiyanapp/dev-standards/issues/730)) ([9fcbefa](https://github.com/bamiyanapp/dev-standards/commit/9fcbefa951b9747ac3a9dc55a72198d760aa9bfb))

# [2.60.0](https://github.com/bamiyanapp/dev-standards/compare/v2.59.3...v2.60.0) (2026-10-03)


### Bug Fixes

* **ci:** package-lock.json未変更時にRisk Summaryが誤って失敗表示するのを修正 ([#728](https://github.com/bamiyanapp/dev-standards/issues/728)) ([eee006e](https://github.com/bamiyanapp/dev-standards/commit/eee006eeb0eaf114c9376ea5a0bb544ef6f4c008)), closes [#727](https://github.com/bamiyanapp/dev-standards/issues/727)


### Features

* **ci:** mermaid latest画像のcamoキャッシュ古さ対策を追加する ([#724](https://github.com/bamiyanapp/dev-standards/issues/724)) ([c33062a](https://github.com/bamiyanapp/dev-standards/commit/c33062a21e13f996090c6cfcf5f91062b3f4875d)), closes [#723](https://github.com/bamiyanapp/dev-standards/issues/723)

## [2.59.3](https://github.com/bamiyanapp/dev-standards/compare/v2.59.2...v2.59.3) (2026-10-03)


### Bug Fixes

* **ci:** dependency-risk-summaryの自己参照タグをv2.59.2へ更新する ([#722](https://github.com/bamiyanapp/dev-standards/issues/722)) ([bd471cf](https://github.com/bamiyanapp/dev-standards/commit/bd471cf32a6b43fb87da576e026e106badfd2453))

## [2.59.2](https://github.com/bamiyanapp/dev-standards/compare/v2.59.1...v2.59.2) (2026-10-03)


### Bug Fixes

* npm workspaces構成で直接依存が常に間接と誤分類される問題を修正する ([#721](https://github.com/bamiyanapp/dev-standards/issues/721)) ([496639d](https://github.com/bamiyanapp/dev-standards/commit/496639d84e88f9970b821fcf56cf5e8b5af67c38)), closes [#720](https://github.com/bamiyanapp/dev-standards/issues/720)

## [2.59.1](https://github.com/bamiyanapp/dev-standards/compare/v2.59.0...v2.59.1) (2026-10-03)


### Bug Fixes

* **ci:** dependency-risk-summaryの自己参照タグをv2.59.0へ更新する ([#718](https://github.com/bamiyanapp/dev-standards/issues/718)) ([2072697](https://github.com/bamiyanapp/dev-standards/commit/207269790ed67c3689741a06ec4e69a569e6df7f))

# [2.59.0](https://github.com/bamiyanapp/dev-standards/compare/v2.58.1...v2.59.0) (2026-10-03)


### Features

* **ci:** SBOM要約にライセンス不明コンポーネントの一覧をPRコメント内へ直接列挙する ([#716](https://github.com/bamiyanapp/dev-standards/issues/716)) ([#717](https://github.com/bamiyanapp/dev-standards/issues/717)) ([93d25e7](https://github.com/bamiyanapp/dev-standards/commit/93d25e730ee57ca098579b477637769f45f34a20))

## [2.58.1](https://github.com/bamiyanapp/dev-standards/compare/v2.58.0...v2.58.1) (2026-10-03)


### Bug Fixes

* **ci:** dependency-risk-summaryの自己参照タグをv2.58.0へ更新する ([#703](https://github.com/bamiyanapp/dev-standards/issues/703)) ([e4a6c25](https://github.com/bamiyanapp/dev-standards/commit/e4a6c25d13d9fd68347e4e86a0dfbb1c20bb2e67))

# [2.58.0](https://github.com/bamiyanapp/dev-standards/compare/v2.57.1...v2.58.0) (2026-10-03)


### Features

* **ci:** 維持リスクによる自動マージ上書きをCVE/KEV限定にし、維持リスクにブラスト半径を反映する ([#702](https://github.com/bamiyanapp/dev-standards/issues/702)) ([fc0e30a](https://github.com/bamiyanapp/dev-standards/commit/fc0e30a799a28cb6afc7bf7df178adb050f25571))

## [2.57.1](https://github.com/bamiyanapp/dev-standards/compare/v2.57.0...v2.57.1) (2026-10-03)


### Bug Fixes

* **ci:** dependency-risk-summaryの自己参照タグをv2.57.0へ更新する ([#694](https://github.com/bamiyanapp/dev-standards/issues/694)) ([63fe53d](https://github.com/bamiyanapp/dev-standards/commit/63fe53da20e724f52c7238785731fec3b89e592b)), closes [#689](https://github.com/bamiyanapp/dev-standards/issues/689)

# [2.57.0](https://github.com/bamiyanapp/dev-standards/compare/v2.56.1...v2.57.0) (2026-10-03)


### Features

* **ci:** 依存更新のRisk判定に業務影響度（ブラスト半径）を反映する ([#693](https://github.com/bamiyanapp/dev-standards/issues/693)) ([162376b](https://github.com/bamiyanapp/dev-standards/commit/162376b0673092182d1aeccdd30ffa86ca7126ba)), closes [#689](https://github.com/bamiyanapp/dev-standards/issues/689)

## [2.56.1](https://github.com/bamiyanapp/dev-standards/compare/v2.56.0...v2.56.1) (2026-10-02)


### Bug Fixes

* **ci:** dependency-risk-summaryの自己参照タグをv2.56.0へ更新する ([#692](https://github.com/bamiyanapp/dev-standards/issues/692)) ([d57b235](https://github.com/bamiyanapp/dev-standards/commit/d57b235fb183479c1f1c9d3fd1e788c78c3805e7)), closes [#690](https://github.com/bamiyanapp/dev-standards/issues/690)

# [2.56.0](https://github.com/bamiyanapp/dev-standards/compare/v2.55.0...v2.56.0) (2026-10-02)


### Features

* **ci:** Risk判定を適用リスク・維持リスクの2軸に分離する ([#691](https://github.com/bamiyanapp/dev-standards/issues/691)) ([2205c70](https://github.com/bamiyanapp/dev-standards/commit/2205c708840145974f20578707bd89e690c0eefd)), closes [#690](https://github.com/bamiyanapp/dev-standards/issues/690)

# [2.55.0](https://github.com/bamiyanapp/dev-standards/compare/v2.54.0...v2.55.0) (2026-10-02)


### Features

* **ci:** duplication-checkでshared/と参照側リポジトリのproduct codeとの重複を検知する ([#684](https://github.com/bamiyanapp/dev-standards/issues/684)) ([6b70bf7](https://github.com/bamiyanapp/dev-standards/commit/6b70bf7144a6b2d54b7afa46c5bcb393144a3149)), closes [#626](https://github.com/bamiyanapp/dev-standards/issues/626) [#621](https://github.com/bamiyanapp/dev-standards/issues/621)

# [2.54.0](https://github.com/bamiyanapp/dev-standards/compare/v2.53.0...v2.54.0) (2026-10-02)


### Features

* **ci:** dependency-risk-gatingの自動マージ対象外をHigh Riskのみへ縮小する ([#686](https://github.com/bamiyanapp/dev-standards/issues/686)) ([9c953ca](https://github.com/bamiyanapp/dev-standards/commit/9c953cae3d68b282044b37b74ddc5dfe61015b86)), closes [#649](https://github.com/bamiyanapp/dev-standards/issues/649) [#685](https://github.com/bamiyanapp/dev-standards/issues/685)

# [2.53.0](https://github.com/bamiyanapp/dev-standards/compare/v2.52.0...v2.53.0) (2026-10-02)


### Features

* **scripts:** Risk判定ルールの閾値をpolicy-as-code化する ([#679](https://github.com/bamiyanapp/dev-standards/issues/679)) ([8733ffc](https://github.com/bamiyanapp/dev-standards/commit/8733ffc2fe8d27e2cd14c3c8d40c2f61d3c0df0c))

# [2.52.0](https://github.com/bamiyanapp/dev-standards/compare/v2.51.0...v2.52.0) (2026-10-02)


### Features

* **ci:** Phase 3のSupply Chainチェックをdependency-risk-summaryへ組み込む ([#678](https://github.com/bamiyanapp/dev-standards/issues/678)) ([d26ffd1](https://github.com/bamiyanapp/dev-standards/commit/d26ffd118c79b83ac8cb0fcd67d12cce3d4883ec))

# [2.51.0](https://github.com/bamiyanapp/dev-standards/compare/v2.50.0...v2.51.0) (2026-10-02)


### Features

* **scripts:** Risk分類エンジンへSupply Chain異常検知を接続 ([#677](https://github.com/bamiyanapp/dev-standards/issues/677)) ([5beb4aa](https://github.com/bamiyanapp/dev-standards/commit/5beb4aa5db4537e1388529c99c634cbfe075d5f7))

# [2.50.0](https://github.com/bamiyanapp/dev-standards/compare/v2.49.0...v2.50.0) (2026-10-02)


### Features

* **scripts:** SBOM要約（dependency-sbom-summary.js）を実装 ([#676](https://github.com/bamiyanapp/dev-standards/issues/676)) ([24029e5](https://github.com/bamiyanapp/dev-standards/commit/24029e53c36690986c394dedfc9722582a3bcaf7))

# [2.49.0](https://github.com/bamiyanapp/dev-standards/compare/v2.48.0...v2.49.0) (2026-10-02)


### Features

* **scripts:** メンテナ/所有権異常の検知を実装 ([#675](https://github.com/bamiyanapp/dev-standards/issues/675)) ([5b63ccc](https://github.com/bamiyanapp/dev-standards/commit/5b63ccc056302dd86778d72089f6892eea93c543))

# [2.48.0](https://github.com/bamiyanapp/dev-standards/compare/v2.47.0...v2.48.0) (2026-10-02)


### Features

* **scripts:** install script新規出現の検知（package script/diff検査）を実装 ([#674](https://github.com/bamiyanapp/dev-standards/issues/674)) ([53d0508](https://github.com/bamiyanapp/dev-standards/commit/53d05082e9ea62c313d2f4fa270f73b5d4dd2be8))

# [2.47.0](https://github.com/bamiyanapp/dev-standards/compare/v2.46.0...v2.47.0) (2026-10-02)


### Features

* **ci:** GitHub Actionsバージョン更新もdependency-risk-summaryで検知する ([#673](https://github.com/bamiyanapp/dev-standards/issues/673)) ([fdd47f2](https://github.com/bamiyanapp/dev-standards/commit/fdd47f2557cd456199986e8626045e744b685b7f))

# [2.46.0](https://github.com/bamiyanapp/dev-standards/compare/v2.45.0...v2.46.0) (2026-10-02)


### Features

* **scripts:** github-actions-update-info.jsへCI組み込み用CLIを追加 ([#672](https://github.com/bamiyanapp/dev-standards/issues/672)) ([f77a462](https://github.com/bamiyanapp/dev-standards/commit/f77a46276c94d2ae3236729688dc96c2047ed2f8)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.45.0](https://github.com/bamiyanapp/dev-standards/compare/v2.44.0...v2.45.0) (2026-10-02)


### Features

* **ci:** Medium/High Risk判定時はmerge jobの自動マージを止める ([#671](https://github.com/bamiyanapp/dev-standards/issues/671)) ([dbb79c4](https://github.com/bamiyanapp/dev-standards/commit/dbb79c4e0b7bff32402bdbad6dd1010c48b28057))

# [2.44.0](https://github.com/bamiyanapp/dev-standards/compare/v2.43.0...v2.44.0) (2026-10-02)


### Features

* **ci:** dependency-risk-summaryへRisk分類・ラベル付与を組み込む ([#670](https://github.com/bamiyanapp/dev-standards/issues/670)) ([4049673](https://github.com/bamiyanapp/dev-standards/commit/4049673990df5973623f85612ba7fd8a6bb4127f))

# [2.43.0](https://github.com/bamiyanapp/dev-standards/compare/v2.42.0...v2.43.0) (2026-10-02)


### Features

* **renovate:** minimumReleaseAgeで依存更新PRの猶予期間を設ける ([#668](https://github.com/bamiyanapp/dev-standards/issues/668)) ([23785c3](https://github.com/bamiyanapp/dev-standards/commit/23785c37cb8aa9f698044c7e3a915e7e04807d3a)), closes [#645](https://github.com/bamiyanapp/dev-standards/issues/645)

# [2.42.0](https://github.com/bamiyanapp/dev-standards/compare/v2.41.0...v2.42.0) (2026-10-02)


### Features

* **scripts:** Risk分類エンジン（Low/Medium/High判定）を実装 ([#667](https://github.com/bamiyanapp/dev-standards/issues/667)) ([95c7f8d](https://github.com/bamiyanapp/dev-standards/commit/95c7f8d5fb1a94976b677600b0038693867bf3b2)), closes [#647](https://github.com/bamiyanapp/dev-standards/issues/647)

# [2.41.0](https://github.com/bamiyanapp/dev-standards/compare/v2.40.0...v2.41.0) (2026-10-01)


### Features

* **ci:** Risk SummaryへCVE/CVSS/EPSS/KEV情報を統合する ([#662](https://github.com/bamiyanapp/dev-standards/issues/662)) ([192a03e](https://github.com/bamiyanapp/dev-standards/commit/192a03e1b9f3cf029c2110515fae3a4a15de7f15)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646) [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.40.0](https://github.com/bamiyanapp/dev-standards/compare/v2.39.0...v2.40.0) (2026-10-01)


### Features

* **scripts:** CVE/CVSS/EPSS/KEV情報を結合しRisk Summary用に整形する ([#661](https://github.com/bamiyanapp/dev-standards/issues/661)) ([5f34a09](https://github.com/bamiyanapp/dev-standards/commit/5f34a092fcaa18cd59d690019f10443910826b5c)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.39.0](https://github.com/bamiyanapp/dev-standards/compare/v2.38.0...v2.39.0) (2026-10-01)


### Features

* **ci:** Risk Summaryコメントへファンアウト注記を追加する ([#660](https://github.com/bamiyanapp/dev-standards/issues/660)) ([c8efac4](https://github.com/bamiyanapp/dev-standards/commit/c8efac4c6369222aeb50e14bda9c9351d7db7922)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646) [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.38.0](https://github.com/bamiyanapp/dev-standards/compare/v2.37.0...v2.38.0) (2026-10-01)


### Features

* **scripts:** GitHub Actions/reusable workflowのバージョン更新をリスク分類する ([#659](https://github.com/bamiyanapp/dev-standards/issues/659)) ([510e22c](https://github.com/bamiyanapp/dev-standards/commit/510e22c79817dee26687529ad3eca3c469fa8ed7)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.37.0](https://github.com/bamiyanapp/dev-standards/compare/v2.36.0...v2.37.0) (2026-10-01)


### Features

* **scripts:** dev-standards自体の更新のファンアウト（参照側リポジトリ数）を取得する ([#658](https://github.com/bamiyanapp/dev-standards/issues/658)) ([09a17c7](https://github.com/bamiyanapp/dev-standards/commit/09a17c70b37eda0ebf22f7f845ace049e320a1da)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.36.0](https://github.com/bamiyanapp/dev-standards/compare/v2.35.0...v2.36.0) (2026-10-01)


### Features

* **scripts:** 失敗したjobが既知flakyパターンに該当する場合Risk Summaryへ注記する ([#656](https://github.com/bamiyanapp/dev-standards/issues/656)) ([d0fd59c](https://github.com/bamiyanapp/dev-standards/commit/d0fd59c9d0bf7c02f96291f6413788ec905640f3)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.35.0](https://github.com/bamiyanapp/dev-standards/compare/v2.34.0...v2.35.0) (2026-10-01)


### Features

* **ci:** Risk SummaryコメントへTests / Static Analysisの結果を追記する ([#655](https://github.com/bamiyanapp/dev-standards/issues/655)) ([57522a9](https://github.com/bamiyanapp/dev-standards/commit/57522a9996903cd71cb2f8a277483dc07b07fcb9)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.34.0](https://github.com/bamiyanapp/dev-standards/compare/v2.33.0...v2.34.0) (2026-10-01)


### Features

* **scripts:** test系・static analysis系jobの結果をRisk Summary用に整形する ([#654](https://github.com/bamiyanapp/dev-standards/issues/654)) ([28eba41](https://github.com/bamiyanapp/dev-standards/commit/28eba41f2bcb01f49ff48641246ddb3a87b18516)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.33.0](https://github.com/bamiyanapp/dev-standards/compare/v2.32.0...v2.33.0) (2026-10-01)


### Features

* **scripts:** CISA KEV該当有無・EPSSスコアをCVE idごとに取得する ([#653](https://github.com/bamiyanapp/dev-standards/issues/653)) ([1488c1e](https://github.com/bamiyanapp/dev-standards/commit/1488c1ef10100d3c91502e12110c8c3a759d3815)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.32.0](https://github.com/bamiyanapp/dev-standards/compare/v2.31.0...v2.32.0) (2026-10-01)


### Features

* **scripts:** OSV.dev APIから更新後パッケージのCVE id・severityを取得する ([#652](https://github.com/bamiyanapp/dev-standards/issues/652)) ([dac71f2](https://github.com/bamiyanapp/dev-standards/commit/dac71f282aa9d804cb2aeae8678fdcfcd6528e82)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.31.0](https://github.com/bamiyanapp/dev-standards/compare/v2.30.0...v2.31.0) (2026-10-01)


### Features

* **ci:** 依存更新PRへupdate type等をまとめたRisk Summaryコメントを投稿する ([#651](https://github.com/bamiyanapp/dev-standards/issues/651)) ([e1aa7bf](https://github.com/bamiyanapp/dev-standards/commit/e1aa7bf25e6361070500b61bd8c91a29bdb71f02)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.30.0](https://github.com/bamiyanapp/dev-standards/compare/v2.29.0...v2.30.0) (2026-10-01)


### Features

* **scripts:** Renovate PRのpackage-lock.json差分からupdate type・依存変更数を判定する ([#650](https://github.com/bamiyanapp/dev-standards/issues/650)) ([51ed38c](https://github.com/bamiyanapp/dev-standards/commit/51ed38ca07cd8b8c9ba81b963481354fad3f8e1a)), closes [#646](https://github.com/bamiyanapp/dev-standards/issues/646)

# [2.29.0](https://github.com/bamiyanapp/dev-standards/compare/v2.28.3...v2.29.0) (2026-09-27)


### Features

* **site:** 参照側アプリ一覧のハブページをGitHub Pagesで公開する ([#637](https://github.com/bamiyanapp/dev-standards/issues/637)) ([8c03535](https://github.com/bamiyanapp/dev-standards/commit/8c03535b6bb979d8ea988503c8115d9725517132)), closes [#636](https://github.com/bamiyanapp/dev-standards/issues/636)

## [2.28.3](https://github.com/bamiyanapp/dev-standards/compare/v2.28.2...v2.28.3) (2026-09-26)


### Bug Fixes

* **cd:** release jobがbase_branch上の実際のリリースコミットSHAを出力する ([#628](https://github.com/bamiyanapp/dev-standards/issues/628)) ([815b549](https://github.com/bamiyanapp/dev-standards/commit/815b54976008fb3668a9285434d0558ba22cc78f)), closes [bamiyanapp/karuta#1274](https://github.com/bamiyanapp/karuta/issues/1274)

## [2.28.2](https://github.com/bamiyanapp/dev-standards/compare/v2.28.1...v2.28.2) (2026-09-25)


### Bug Fixes

* **ci:** standards-checkのcheckoutをBOT_TOKENの有効性に依存させない ([#617](https://github.com/bamiyanapp/dev-standards/issues/617)) ([25d7adf](https://github.com/bamiyanapp/dev-standards/commit/25d7adfbd6c2a6d863cf11d6c4c53f5eb663df78)), closes [#610](https://github.com/bamiyanapp/dev-standards/issues/610)

## [2.28.1](https://github.com/bamiyanapp/dev-standards/compare/v2.28.0...v2.28.1) (2026-09-25)


### Bug Fixes

* **ci:** standards-checkがPRの合成マージrefではなくHEADブランチをcheckoutするよう修正 ([#614](https://github.com/bamiyanapp/dev-standards/issues/614)) ([c47497f](https://github.com/bamiyanapp/dev-standards/commit/c47497ffd8bf4ada388bd5cbef1d4c9eed19ec7a))

# [2.28.0](https://github.com/bamiyanapp/dev-standards/compare/v2.27.0...v2.28.0) (2026-09-24)


### Features

* **ci:** standards-checkがdev-standardsのsymlink/copyドリフトを自動修復する ([#607](https://github.com/bamiyanapp/dev-standards/issues/607)) ([c95db83](https://github.com/bamiyanapp/dev-standards/commit/c95db8351264120ce229d8cd98a3e40e60957019)), closes [#606](https://github.com/bamiyanapp/dev-standards/issues/606)

# [2.27.0](https://github.com/bamiyanapp/dev-standards/compare/v2.26.2...v2.27.0) (2026-09-24)


### Features

* **ci:** Markdownドキュメント間のリンク切れ検出jobを追加 ([#604](https://github.com/bamiyanapp/dev-standards/issues/604)) ([0169cbf](https://github.com/bamiyanapp/dev-standards/commit/0169cbf3c300e2f28f5f1d141198b3463703081d))

## [2.26.2](https://github.com/bamiyanapp/dev-standards/compare/v2.26.1...v2.26.2) (2026-09-21)


### Bug Fixes

* **textlint:** max-linesとpreset-ja-technical-writingの設定併記による機能不全を修正する ([#596](https://github.com/bamiyanapp/dev-standards/issues/596)) ([52b4e8e](https://github.com/bamiyanapp/dev-standards/commit/52b4e8e1f62c891a511d11239b79b01d3874a5a6))

## [2.26.1](https://github.com/bamiyanapp/dev-standards/compare/v2.26.0...v2.26.1) (2026-09-21)


### Bug Fixes

* **bootstrap:** symlinkAllInDirでファイル単位のエントリもsymlink対象にする ([#592](https://github.com/bamiyanapp/dev-standards/issues/592)) ([e911ea6](https://github.com/bamiyanapp/dev-standards/commit/e911ea6c825b435013b43658abb4ff3a1548f92b))

# [2.26.0](https://github.com/bamiyanapp/dev-standards/compare/v2.25.1...v2.26.0) (2026-09-20)


### Features

* **ci:** Markdownドキュメントの重複検知（doc-duplication-check）を追加する ([#587](https://github.com/bamiyanapp/dev-standards/issues/587)) ([c8cc8a7](https://github.com/bamiyanapp/dev-standards/commit/c8cc8a7f796733ff9b7f6aa44865ada1767768bf))

## [2.25.1](https://github.com/bamiyanapp/dev-standards/compare/v2.25.0...v2.25.1) (2026-09-20)


### Bug Fixes

* **ci:** mermaid_doc_paths登録漏れを解消し、再発防止のチェック項目を明記する ([#581](https://github.com/bamiyanapp/dev-standards/issues/581)) ([bc988fa](https://github.com/bamiyanapp/dev-standards/commit/bc988fa2d637b65fba77c8bb614e343fd491a3a7)), closes [#580](https://github.com/bamiyanapp/dev-standards/issues/580) [#582](https://github.com/bamiyanapp/dev-standards/issues/582)

# [2.25.0](https://github.com/bamiyanapp/dev-standards/compare/v2.24.0...v2.25.0) (2026-09-19)


### Features

* **lambda:** API Gateway RESTの共通CORSレスポンスヘルパーを共通化する ([#572](https://github.com/bamiyanapp/dev-standards/issues/572)) ([002479a](https://github.com/bamiyanapp/dev-standards/commit/002479a8536b9f1a5e55d71a2ef90c0a2ac34d72)), closes [#564](https://github.com/bamiyanapp/dev-standards/issues/564)

# [2.24.0](https://github.com/bamiyanapp/dev-standards/compare/v2.23.0...v2.24.0) (2026-09-19)


### Features

* karutaのWakeLockフック・WebSocket知見をdev-standardsへ共通化する ([#570](https://github.com/bamiyanapp/dev-standards/issues/570)) ([eaee589](https://github.com/bamiyanapp/dev-standards/commit/eaee589ab37474e7595c762d280a98f5cd268357)), closes [#561](https://github.com/bamiyanapp/dev-standards/issues/561) [#562](https://github.com/bamiyanapp/dev-standards/issues/562) [#563](https://github.com/bamiyanapp/dev-standards/issues/563)

# [2.23.0](https://github.com/bamiyanapp/dev-standards/compare/v2.22.0...v2.23.0) (2026-09-19)


### Features

* **hooks:** karutaの汎用Reactフックをshared/hooks/へ共通化する ([#569](https://github.com/bamiyanapp/dev-standards/issues/569)) ([73a44b9](https://github.com/bamiyanapp/dev-standards/commit/73a44b977ec4a327fa5464bde5e40df09621fbcf)), closes [#559](https://github.com/bamiyanapp/dev-standards/issues/559) [#560](https://github.com/bamiyanapp/dev-standards/issues/560)

# [2.22.0](https://github.com/bamiyanapp/dev-standards/compare/v2.21.1...v2.22.0) (2026-09-19)


### Features

* **docs:** ドキュメントの表現形式の選び方ガイドラインを追加する ([#558](https://github.com/bamiyanapp/dev-standards/issues/558)) ([c0d5f3d](https://github.com/bamiyanapp/dev-standards/commit/c0d5f3def9198310dfd081de6157c7dff2673409)), closes [#477](https://github.com/bamiyanapp/dev-standards/issues/477)

## [2.21.1](https://github.com/bamiyanapp/dev-standards/compare/v2.21.0...v2.21.1) (2026-09-19)


### Bug Fixes

* **commitlint:** footer-max-line-lengthを無効化する ([#555](https://github.com/bamiyanapp/dev-standards/issues/555)) ([32a65c9](https://github.com/bamiyanapp/dev-standards/commit/32a65c928eb8cfd27ccb7a630822b6073c5e0436)), closes [#418](https://github.com/bamiyanapp/dev-standards/issues/418)

# [2.21.0](https://github.com/bamiyanapp/dev-standards/compare/v2.20.0...v2.21.0) (2026-09-19)


### Features

* **docs:** 4ファイルへmermaid図を追加しlint:textの--rulesdir漏れを修正する ([#551](https://github.com/bamiyanapp/dev-standards/issues/551)) ([0af466c](https://github.com/bamiyanapp/dev-standards/commit/0af466cd71cf24b8858df9bba5d3afffc35d7c1f)), closes [#545](https://github.com/bamiyanapp/dev-standards/issues/545) [#546](https://github.com/bamiyanapp/dev-standards/issues/546) [#547](https://github.com/bamiyanapp/dev-standards/issues/547) [#548](https://github.com/bamiyanapp/dev-standards/issues/548) [#550](https://github.com/bamiyanapp/dev-standards/issues/550) [#549](https://github.com/bamiyanapp/dev-standards/issues/549)

# [2.20.0](https://github.com/bamiyanapp/dev-standards/compare/v2.19.1...v2.20.0) (2026-09-19)


### Features

* **textlint:** ドキュメントの行数超過を検知する独自ルールmax-linesを追加する ([#538](https://github.com/bamiyanapp/dev-standards/issues/538)) ([aa694f4](https://github.com/bamiyanapp/dev-standards/commit/aa694f47f3bfc57566d2aa192615f7e4993da5f8)), closes [#537](https://github.com/bamiyanapp/dev-standards/issues/537)

## [2.19.1](https://github.com/bamiyanapp/dev-standards/compare/v2.19.0...v2.19.1) (2026-09-17)


### Bug Fixes

* **textlint:** README.mdのBold閉じ記号をピリオド前へ移動する ([#525](https://github.com/bamiyanapp/dev-standards/issues/525)) ([f3dff19](https://github.com/bamiyanapp/dev-standards/commit/f3dff19d9e9e6528d7cf3556c9d85d5b03ce356d)), closes [#478](https://github.com/bamiyanapp/dev-standards/issues/478)

# [2.19.0](https://github.com/bamiyanapp/dev-standards/compare/v2.18.1...v2.19.0) (2026-09-17)


### Features

* **ci:** アーキテクチャ違反検知（dependency-cruiser）を共通導入する ([#524](https://github.com/bamiyanapp/dev-standards/issues/524)) ([5551912](https://github.com/bamiyanapp/dev-standards/commit/55519120956f945ac21ac6f28ed2ab808ad81fe6)), closes [#523](https://github.com/bamiyanapp/dev-standards/issues/523)

## [2.18.1](https://github.com/bamiyanapp/dev-standards/compare/v2.18.0...v2.18.1) (2026-09-17)


### Bug Fixes

* **textlint:** Bold・括弧が文をまたぐことで生じる文分割の誤動作を修正する ([#497](https://github.com/bamiyanapp/dev-standards/issues/497)) ([e54cc99](https://github.com/bamiyanapp/dev-standards/commit/e54cc996fae2a1c8d5d74450bcdfe0265cf9bb74))

# [2.18.0](https://github.com/bamiyanapp/dev-standards/compare/v2.17.4...v2.18.0) (2026-09-17)


### Features

* **ci:** 複数reusable-ci.yml呼び出し向けにmerge-pr複合actionを新設する ([#495](https://github.com/bamiyanapp/dev-standards/issues/495)) ([5f0f35d](https://github.com/bamiyanapp/dev-standards/commit/5f0f35d06e738bea2e4b4c87361738ed1198a2ef)), closes [#421](https://github.com/bamiyanapp/dev-standards/issues/421)

## [2.17.4](https://github.com/bamiyanapp/dev-standards/compare/v2.17.3...v2.17.4) (2026-09-16)


### Bug Fixes

* **cd:** releaseジョブのフォールバックが残骸ブランチ・PRで恒久的に失敗する問題を解消する ([#490](https://github.com/bamiyanapp/dev-standards/issues/490)) ([09c591a](https://github.com/bamiyanapp/dev-standards/commit/09c591ae846dea533b555ce8e3650631effd4c9a)), closes [#481](https://github.com/bamiyanapp/dev-standards/issues/481)

## [2.17.3](https://github.com/bamiyanapp/dev-standards/compare/v2.17.2...v2.17.3) (2026-09-13)


### Bug Fixes

* **textlint:** .textlintignoreをsync-manifest.jsonのsymlink対象に追加する ([#451](https://github.com/bamiyanapp/dev-standards/issues/451)) ([c2f03a4](https://github.com/bamiyanapp/dev-standards/commit/c2f03a4bd73949a79c2d1a08bd9421454162a89e)), closes [#450](https://github.com/bamiyanapp/dev-standards/issues/450)

## [2.17.2](https://github.com/bamiyanapp/dev-standards/compare/v2.17.1...v2.17.2) (2026-09-13)


### Bug Fixes

* **ci:** textlintの実行経路をtext-lint jobへ一本化する ([#448](https://github.com/bamiyanapp/dev-standards/issues/448)) ([7310414](https://github.com/bamiyanapp/dev-standards/commit/73104145488dce0abec3415fc13539ce7c30b329)), closes [#447](https://github.com/bamiyanapp/dev-standards/issues/447)

## [2.17.1](https://github.com/bamiyanapp/dev-standards/compare/v2.17.0...v2.17.1) (2026-09-13)


### Bug Fixes

* **docs:** 行折り返し規約を撤回し、ソフト改行によるレンダリング不具合を修正する ([#445](https://github.com/bamiyanapp/dev-standards/issues/445)) ([7f9807c](https://github.com/bamiyanapp/dev-standards/commit/7f9807c47c43e90e10665e5fd0753f567846aabe)), closes [#444](https://github.com/bamiyanapp/dev-standards/issues/444)

# [2.17.0](https://github.com/bamiyanapp/dev-standards/compare/v2.16.0...v2.17.0) (2026-09-13)


### Features

* **ci:** reusable-ci.ymlへtextlintを組み込むtext-lint jobを追加する ([#437](https://github.com/bamiyanapp/dev-standards/issues/437)) ([83ac308](https://github.com/bamiyanapp/dev-standards/commit/83ac308c15bc5a1156fa7d35913d7310afd9cd40))

# [2.16.0](https://github.com/bamiyanapp/dev-standards/compare/v2.15.0...v2.16.0) (2026-09-13)


### Features

* **docs:** 開発共通へtextlintを導入し文書規約に反映する ([#434](https://github.com/bamiyanapp/dev-standards/issues/434)) ([86042ea](https://github.com/bamiyanapp/dev-standards/commit/86042ea839f16ae4e4849eb1f90ae56b4a94efb1))

# [2.15.0](https://github.com/bamiyanapp/dev-standards/compare/v2.14.1...v2.15.0) (2026-09-13)


### Features

* **stylelint:** 共有stylelint設定を新設し、shared/ui/*.cssを検証する ([#430](https://github.com/bamiyanapp/dev-standards/issues/430)) ([21c6106](https://github.com/bamiyanapp/dev-standards/commit/21c610632deb007bee27ac46a255f95ee793f389)), closes [#429](https://github.com/bamiyanapp/dev-standards/issues/429)

## [2.14.1](https://github.com/bamiyanapp/dev-standards/compare/v2.14.0...v2.14.1) (2026-09-13)


### Bug Fixes

* **ci:** concurrency.groupにinputs.frontend_dirを含め複数job呼び出しの衝突を防ぐ ([#420](https://github.com/bamiyanapp/dev-standards/issues/420)) ([9021528](https://github.com/bamiyanapp/dev-standards/commit/90215284cb489c5b5d30c4496402d2381963f912)), closes [#419](https://github.com/bamiyanapp/dev-standards/issues/419)

# [2.14.0](https://github.com/bamiyanapp/dev-standards/compare/v2.13.0...v2.14.0) (2026-09-12)


### Features

* **e2e:** 自社発行セッショントークン方式のE2E認証バイパスを共有コード化 ([#405](https://github.com/bamiyanapp/dev-standards/issues/405)) ([13753a0](https://github.com/bamiyanapp/dev-standards/commit/13753a0489ed4167d875e76a6e48c963c5cdcf8d))

# [2.13.0](https://github.com/bamiyanapp/dev-standards/compare/v2.12.1...v2.13.0) (2026-09-12)


### Features

* **e2e:** E2Eカバレッジ収集の共有パターンを追加 ([#401](https://github.com/bamiyanapp/dev-standards/issues/401)) ([c662b92](https://github.com/bamiyanapp/dev-standards/commit/c662b92ca84b067c7db5e59d5f4a473aa67cf930)), closes [#400](https://github.com/bamiyanapp/dev-standards/issues/400)

## [2.12.1](https://github.com/bamiyanapp/dev-standards/compare/v2.12.0...v2.12.1) (2026-09-10)


### Bug Fixes

* **ci:** 自己参照タグ更新フォローアップはfix型で行うことをSkillへ明記する ([#396](https://github.com/bamiyanapp/dev-standards/issues/396)) ([b7ba6ce](https://github.com/bamiyanapp/dev-standards/commit/b7ba6ce635aff797c5b2b12712fd4bbfc4eee2ed)), closes [#395](https://github.com/bamiyanapp/dev-standards/issues/395)

# [2.12.0](https://github.com/bamiyanapp/dev-standards/compare/v2.11.2...v2.12.0) (2026-09-10)


### Features

* **client-error-reporting:** フロントエンドエラーを運用監視LINE Botへも通知できるようにする ([#390](https://github.com/bamiyanapp/dev-standards/issues/390)) ([d187ca3](https://github.com/bamiyanapp/dev-standards/commit/d187ca3aa83c5a32870d55f0810035912501c8c1)), closes [#387](https://github.com/bamiyanapp/dev-standards/issues/387)

## [2.11.2](https://github.com/bamiyanapp/dev-standards/compare/v2.11.1...v2.11.2) (2026-09-10)


### Bug Fixes

* **render-mermaid-diagrams:** マーメイド図の画像が荒く見切れる問題を修正する ([#389](https://github.com/bamiyanapp/dev-standards/issues/389)) ([e2a9e10](https://github.com/bamiyanapp/dev-standards/commit/e2a9e101e7ab13cb59cd49fb66537168b32a363b)), closes [#388](https://github.com/bamiyanapp/dev-standards/issues/388)

## [2.11.1](https://github.com/bamiyanapp/dev-standards/compare/v2.11.0...v2.11.1) (2026-09-09)


### Bug Fixes

* **shared-ui:** BackToTop.jsxをdaisyUIからBootstrap 5.3クラスへ統一する ([#384](https://github.com/bamiyanapp/dev-standards/issues/384)) ([c23595c](https://github.com/bamiyanapp/dev-standards/commit/c23595c000a0929300b8e38557d7691bd1bd105f)), closes [#351](https://github.com/bamiyanapp/dev-standards/issues/351)

# [2.11.0](https://github.com/bamiyanapp/dev-standards/compare/v2.10.1...v2.11.0) (2026-09-09)


### Features

* **pwa:** ServiceWorkerRegistration.jsxをbasePath配下配信に対応させる ([#382](https://github.com/bamiyanapp/dev-standards/issues/382)) ([64b4f45](https://github.com/bamiyanapp/dev-standards/commit/64b4f45d49eff8c34890aadb93bbab29829e77bf))

## [2.10.1](https://github.com/bamiyanapp/dev-standards/compare/v2.10.0...v2.10.1) (2026-09-08)


### Bug Fixes

* **ui:** bootstrap-theme.cssの共通フォントがbody要素に反映されない不具合を修正 ([#380](https://github.com/bamiyanapp/dev-standards/issues/380)) ([c213d51](https://github.com/bamiyanapp/dev-standards/commit/c213d51566dbfecd99c211829f6caf19dd226cbc)), closes [#root](https://github.com/bamiyanapp/dev-standards/issues/root)

# [2.10.0](https://github.com/bamiyanapp/dev-standards/compare/v2.9.0...v2.10.0) (2026-09-07)


### Features

* **shared:** 運用監視（サイレント障害検知）のLINE通知共有コードを追加する ([#376](https://github.com/bamiyanapp/dev-standards/issues/376)) ([7ef7c09](https://github.com/bamiyanapp/dev-standards/commit/7ef7c09bcf1fd3c5730313fa9dcf6dfbcebc4022))

# [2.9.0](https://github.com/bamiyanapp/dev-standards/compare/v2.8.0...v2.9.0) (2026-09-06)


### Features

* **ci:** frontend-e2e-testジョブへ参照側リポジトリ固有のsecretsを渡せるようにする ([#372](https://github.com/bamiyanapp/dev-standards/issues/372)) ([6301883](https://github.com/bamiyanapp/dev-standards/commit/6301883764fb7291db898cf7f5a8e4f1ed9ae2cd))

# [2.8.0](https://github.com/bamiyanapp/dev-standards/compare/v2.7.5...v2.8.0) (2026-09-06)


### Features

* **shared:** フロントエンドError Boundary＋サーバーサイドロギングを共有化する ([#370](https://github.com/bamiyanapp/dev-standards/issues/370)) ([fadf6d8](https://github.com/bamiyanapp/dev-standards/commit/fadf6d87997b23ae613a110dd4bc1c73ec7ec2d4))

## [2.7.5](https://github.com/bamiyanapp/dev-standards/compare/v2.7.4...v2.7.5) (2026-09-04)


### Bug Fixes

* **cd:** 直接push成功時の不要なタグ再作成ステップを削除 ([#365](https://github.com/bamiyanapp/dev-standards/issues/365)) ([b74eed0](https://github.com/bamiyanapp/dev-standards/commit/b74eed07fa8cffd77d120f2bc3822d153f962536)), closes [#362](https://github.com/bamiyanapp/dev-standards/issues/362)

## [2.7.4](https://github.com/bamiyanapp/dev-standards/compare/v2.7.3...v2.7.4) (2026-09-03)


### Bug Fixes

* **cd:** releaseジョブがmainへの直接push成功を正しく検知するよう修正 ([#363](https://github.com/bamiyanapp/dev-standards/issues/363)) ([a1b2cf9](https://github.com/bamiyanapp/dev-standards/commit/a1b2cf9731c1eb8be15aa2f220257377bc77be0b)), closes [#362](https://github.com/bamiyanapp/dev-standards/issues/362)

## [2.7.3](https://github.com/bamiyanapp/dev-standards/compare/v2.7.2...v2.7.3) (2026-08-30)


### Bug Fixes

* **ci:** backend-testのNODE_OPTIONS=--no-flush-bytecodeが即座に失敗する不具合を修正し、カバレッジ判定にリトライを追加する ([#354](https://github.com/bamiyanapp/dev-standards/issues/354)) ([e2fd488](https://github.com/bamiyanapp/dev-standards/commit/e2fd4888aa94ea6fc498778c2ca45c6da7f20ff1)), closes [#307](https://github.com/bamiyanapp/dev-standards/issues/307)

## [2.7.2](https://github.com/bamiyanapp/dev-standards/compare/v2.7.1...v2.7.2) (2026-08-30)


### Bug Fixes

* **shared/ui:** ShareButton.jsx・NavigationOverlay.jsxをBootstrap 5.3クラスへ統一 ([#349](https://github.com/bamiyanapp/dev-standards/issues/349)) ([f20a067](https://github.com/bamiyanapp/dev-standards/commit/f20a0672af6afeeaadc7d31db2e751161ea13a1a))

## [2.7.1](https://github.com/bamiyanapp/dev-standards/compare/v2.7.0...v2.7.1) (2026-08-30)


### Bug Fixes

* **ci:** backend-testのカバレッジ計測にNODE_OPTIONS=--no-flush-bytecodeを追加する ([#347](https://github.com/bamiyanapp/dev-standards/issues/347)) ([68b8bf2](https://github.com/bamiyanapp/dev-standards/commit/68b8bf21541dbc8b0602b6d0e58825b04290a708))

# [2.7.0](https://github.com/bamiyanapp/dev-standards/compare/v2.6.3...v2.7.0) (2026-08-29)


### Features

* **shared/ui:** トップページのバージョン・更新日時表示を共有ヘルパー化する ([#340](https://github.com/bamiyanapp/dev-standards/issues/340)) ([6d92190](https://github.com/bamiyanapp/dev-standards/commit/6d921903e4d0695be0e5d8917935d30093bc27ab)), closes [#338](https://github.com/bamiyanapp/dev-standards/issues/338)

## [2.6.3](https://github.com/bamiyanapp/dev-standards/compare/v2.6.2...v2.6.3) (2026-08-29)


### Bug Fixes

* **shared:** pwa配下のReactコンポーネントに"use client"を追加 ([#335](https://github.com/bamiyanapp/dev-standards/issues/335)) ([419344e](https://github.com/bamiyanapp/dev-standards/commit/419344eb2fedd7b873f610d8ba9d7d13ada07b1b)), closes [#334](https://github.com/bamiyanapp/dev-standards/issues/334)

## [2.6.2](https://github.com/bamiyanapp/dev-standards/compare/v2.6.1...v2.6.2) (2026-08-29)


### Bug Fixes

* **ci:** check-coverage-threshold自己参照のpinned tagをv2.6.1へ更新 ([#332](https://github.com/bamiyanapp/dev-standards/issues/332)) ([64fa089](https://github.com/bamiyanapp/dev-standards/commit/64fa0892b7230746550f41af1d357faea4e3ea24))

## [2.6.1](https://github.com/bamiyanapp/dev-standards/compare/v2.6.0...v2.6.1) (2026-08-29)


### Bug Fixes

* **cd:** パブリックリポジトリ化に伴いCDのscheduleバッチをやめ即時deployへ戻す ([#331](https://github.com/bamiyanapp/dev-standards/issues/331)) ([0216853](https://github.com/bamiyanapp/dev-standards/commit/021685365a0de977914524448c20f932562ac177))
* **ci:** per-fileカバレッジ判定の指標をtotal判定と独立して指定できるようにする ([#329](https://github.com/bamiyanapp/dev-standards/issues/329)) ([4cd4e57](https://github.com/bamiyanapp/dev-standards/commit/4cd4e579d18e46b02c8925943e21056ef0ca281a)), closes [#307](https://github.com/bamiyanapp/dev-standards/issues/307)

# [2.6.0](https://github.com/bamiyanapp/dev-standards/compare/v2.5.1...v2.6.0) (2026-08-28)


### Features

* **shared/sfx:** Electric-Chair-Arenaの成功音をsuccess.mp3のバリエーションとして追加する ([#317](https://github.com/bamiyanapp/dev-standards/issues/317)) ([4c2c86c](https://github.com/bamiyanapp/dev-standards/commit/4c2c86cb183932f3aba267b580dbcff29b6c9bee)), closes [#316](https://github.com/bamiyanapp/dev-standards/issues/316)
* **shared/sfx:** 成功・失敗の効果音を共通化する ([#313](https://github.com/bamiyanapp/dev-standards/issues/313)) ([457e19c](https://github.com/bamiyanapp/dev-standards/commit/457e19ca5abe541a32df745f96a30600bf3a2811)), closes [#311](https://github.com/bamiyanapp/dev-standards/issues/311)
* **shared/sfx:** 決定音とショック音をshared/sfx/として共通化する ([#315](https://github.com/bamiyanapp/dev-standards/issues/315)) ([956bfd7](https://github.com/bamiyanapp/dev-standards/commit/956bfd700dac3c3fb83154603baf5cf79111dcce)), closes [#314](https://github.com/bamiyanapp/dev-standards/issues/314)
* **shared:** 太鼓の効果音をshared/sfx/として共有アセット化する ([#312](https://github.com/bamiyanapp/dev-standards/issues/312)) ([5c6e073](https://github.com/bamiyanapp/dev-standards/commit/5c6e073d5a026c9bcab13c197e0e269d5a124b33))

## [2.5.1](https://github.com/bamiyanapp/dev-standards/compare/v2.5.0...v2.5.1) (2026-08-28)


### Bug Fixes

* **ci:** backend-testの関数カバレッジがワーカープロセス間で非決定的になる問題を修正する ([#308](https://github.com/bamiyanapp/dev-standards/issues/308)) ([8fd34be](https://github.com/bamiyanapp/dev-standards/commit/8fd34be27ccb57b76d2af7cbe298b0b956ae3100)), closes [bamiyanapp/Electric-Chair-Arena#253](https://github.com/bamiyanapp/Electric-Chair-Arena/issues/253)

# [2.5.0](https://github.com/bamiyanapp/dev-standards/compare/v2.4.1...v2.5.0) (2026-08-28)


### Features

* **shared/pwa:** UpdateNotifier.jsxのクラス名を標準構成のBootstrapへ書き換える ([#306](https://github.com/bamiyanapp/dev-standards/issues/306)) ([a1150da](https://github.com/bamiyanapp/dev-standards/commit/a1150da4c21c07c7e3596c8445dfefa3121b5dc9)), closes [#289](https://github.com/bamiyanapp/dev-standards/issues/289)

## [2.4.1](https://github.com/bamiyanapp/dev-standards/compare/v2.4.0...v2.4.1) (2026-08-23)


### Bug Fixes

* **shared/pwa:** 認証セッション依存の同一オリジンAPIをキャッシュ対象から除外する ([#285](https://github.com/bamiyanapp/dev-standards/issues/285)) ([fc451f6](https://github.com/bamiyanapp/dev-standards/commit/fc451f6f7f8c56730f1092bf6d4922410c1ac61a)), closes [#284](https://github.com/bamiyanapp/dev-standards/issues/284)

# [2.4.0](https://github.com/bamiyanapp/dev-standards/compare/v2.3.0...v2.4.0) (2026-08-21)


### Features

* **templates:** 独立ビルドReactアプリの雛形をTailwind+daisyUIからBootstrapへ変更 ([#273](https://github.com/bamiyanapp/dev-standards/issues/273)) ([d719672](https://github.com/bamiyanapp/dev-standards/commit/d7196724d8db8315ad51aaf08d04507b2484ee79))

# [2.3.0](https://github.com/bamiyanapp/dev-standards/compare/v2.2.0...v2.3.0) (2026-08-16)


### Features

* **ci:** frontend/backend変更検出によるpaths制御を追加する ([#219](https://github.com/bamiyanapp/dev-standards/issues/219)) ([6f7cc30](https://github.com/bamiyanapp/dev-standards/commit/6f7cc3018f59144659032dc292600f4973956402)), closes [#218](https://github.com/bamiyanapp/dev-standards/issues/218)

# [2.2.0](https://github.com/bamiyanapp/dev-standards/compare/v2.1.0...v2.2.0) (2026-08-16)


### Bug Fixes

* **ci:** mmdcのハングでrender-mermaid-diagramsが無期限停止する事故を防ぐ ([#224](https://github.com/bamiyanapp/dev-standards/issues/224)) ([b359b9b](https://github.com/bamiyanapp/dev-standards/commit/b359b9b7ec78fd1bf76b663416ed46b43b8a3ab4)), closes [#223](https://github.com/bamiyanapp/dev-standards/issues/223)


### Features

* **shared/ui:** common-theme.cssをbootstrap-theme.cssから切り出す ([#237](https://github.com/bamiyanapp/dev-standards/issues/237)) ([0b6d67f](https://github.com/bamiyanapp/dev-standards/commit/0b6d67fda059fb8cd24d702bd3a06fe068e0daa7)), closes [#236](https://github.com/bamiyanapp/dev-standards/issues/236)
* **shared/ui:** karutaのBootstrapテーマを共有CSSとして切り出す ([#233](https://github.com/bamiyanapp/dev-standards/issues/233)) ([529c76e](https://github.com/bamiyanapp/dev-standards/commit/529c76ed234031e5f318260d89b8f1caf42ec576))

# [2.1.0](https://github.com/bamiyanapp/dev-standards/compare/v2.0.0...v2.1.0) (2026-08-16)


### Features

* **cd:** CDのデプロイ頻度をpushごとから1日4回のscheduleへ変更する ([#221](https://github.com/bamiyanapp/dev-standards/issues/221)) ([eb93d81](https://github.com/bamiyanapp/dev-standards/commit/eb93d81a6af5e9d38c3cf1b9a7a1ac952cb0b0f6)), closes [#220](https://github.com/bamiyanapp/dev-standards/issues/220)

# [2.0.0](https://github.com/bamiyanapp/dev-standards/compare/v1.24.0...v2.0.0) (2026-08-15)


* chore(ci)!: reusable-ci.ymlの非推奨inputを削除する ([#214](https://github.com/bamiyanapp/dev-standards/issues/214)) ([0fa0ba3](https://github.com/bamiyanapp/dev-standards/commit/0fa0ba3650c25e305162e06ee20455809eb9a1be)), closes [#76](https://github.com/bamiyanapp/dev-standards/issues/76) [#76](https://github.com/bamiyanapp/dev-standards/issues/76)


### BREAKING CHANGES

* reusable-ci.ymlからenable_release /
semantic_release_node_version / base_branch / enable_changelog_json /
changelog_source_path / changelog_json_output_path /
enable_shared_release_configの7入力を削除した。これらを渡している
参照側ci.ymlは、reusable-cd.yml側の同名inputへ移行すること。

# [1.24.0](https://github.com/bamiyanapp/dev-standards/compare/v1.23.0...v1.24.0) (2026-08-15)


### Features

* **e2e:** E2EスクリーンショットのcaptureScreenshot()ヘルパーをshared/e2e/へ共通化 ([#210](https://github.com/bamiyanapp/dev-standards/issues/210)) ([3b60fa1](https://github.com/bamiyanapp/dev-standards/commit/3b60fa19cc16a512762a958a2d67c9ef26a45995)), closes [#209](https://github.com/bamiyanapp/dev-standards/issues/209)

# [1.23.0](https://github.com/bamiyanapp/dev-standards/compare/v1.22.1...v1.23.0) (2026-08-15)


### Features

* **skills:** planning-and-task-breakdown Skillを導入する ([#208](https://github.com/bamiyanapp/dev-standards/issues/208)) ([ebb71a0](https://github.com/bamiyanapp/dev-standards/commit/ebb71a04a51da42a49bed4881f0a82523e3d5f10)), closes [#206](https://github.com/bamiyanapp/dev-standards/issues/206)

## [1.22.1](https://github.com/bamiyanapp/dev-standards/compare/v1.22.0...v1.22.1) (2026-08-15)


### Bug Fixes

* **ci:** frontend-test/backend-test/frontend-e2e-testジョブでもsubmoduleを取得する ([#205](https://github.com/bamiyanapp/dev-standards/issues/205)) ([2175a9a](https://github.com/bamiyanapp/dev-standards/commit/2175a9a2de45b5a55986edb482f46bf90c283171)), closes [#204](https://github.com/bamiyanapp/dev-standards/issues/204)

# [1.22.0](https://github.com/bamiyanapp/dev-standards/compare/v1.21.0...v1.22.0) (2026-08-10)


### Features

* **ci:** push時に冗長な検証jobをスキップするskip_verification_on_push入力を追加 ([#194](https://github.com/bamiyanapp/dev-standards/issues/194)) ([15b4e37](https://github.com/bamiyanapp/dev-standards/commit/15b4e37ec44e465dab4fe109e4ec207d2ce5acf6))

# [1.21.0](https://github.com/bamiyanapp/dev-standards/compare/v1.20.0...v1.21.0) (2026-08-09)


### Features

* **ci:** 同一refでの連続push時に古いCI実行をキャンセルする ([#188](https://github.com/bamiyanapp/dev-standards/issues/188)) ([a3057a7](https://github.com/bamiyanapp/dev-standards/commit/a3057a7e44cfefe400e57cee840ea60a16896f44))

# [1.20.0](https://github.com/bamiyanapp/dev-standards/compare/v1.19.0...v1.20.0) (2026-08-08)


### Features

* **templates:** 独立ビルドReactアプリのスキャフォールドをテンプレート化する ([#184](https://github.com/bamiyanapp/dev-standards/issues/184)) ([b458419](https://github.com/bamiyanapp/dev-standards/commit/b458419229bdb2e7b04b05bfc4fa1d736616319b)), closes [#169](https://github.com/bamiyanapp/dev-standards/issues/169)

# [1.19.0](https://github.com/bamiyanapp/dev-standards/compare/v1.18.2...v1.19.0) (2026-08-08)


### Features

* **shared:** textarea自動リサイズ用ユーティリティを共有化する ([#181](https://github.com/bamiyanapp/dev-standards/issues/181)) ([d61a678](https://github.com/bamiyanapp/dev-standards/commit/d61a678a84f3d0af93598a64c8c71de1db21dc63)), closes [#164](https://github.com/bamiyanapp/dev-standards/issues/164)

## [1.18.2](https://github.com/bamiyanapp/dev-standards/compare/v1.18.1...v1.18.2) (2026-08-08)


### Bug Fixes

* **ci:** package-testジョブでenable_standards_check有効時にsubmoduleをcheckoutする ([#176](https://github.com/bamiyanapp/dev-standards/issues/176)) ([87566d3](https://github.com/bamiyanapp/dev-standards/commit/87566d33237c52c153aa81e1f68f8dbb5481b68f)), closes [dev-standards#175](https://github.com/dev-standards/issues/175)

## [1.18.1](https://github.com/bamiyanapp/dev-standards/compare/v1.18.0...v1.18.1) (2026-08-08)


### Bug Fixes

* **shared:** dailyRateLimit.jsから@aws-sdk/client-dynamodbへの直接依存を無くす ([#173](https://github.com/bamiyanapp/dev-standards/issues/173)) ([770f095](https://github.com/bamiyanapp/dev-standards/commit/770f095e95ad1de2109cb5d05023d67e6d8c9544))

# [1.18.0](https://github.com/bamiyanapp/dev-standards/compare/v1.17.0...v1.18.0) (2026-08-08)


### Features

* **shared:** 日次利用回数の上限カウンタを共有Lambdaユーティリティ化する ([#172](https://github.com/bamiyanapp/dev-standards/issues/172)) ([f769df9](https://github.com/bamiyanapp/dev-standards/commit/f769df9328706145cec6e616bc6ac0a45b71e2b3)), closes [identifier#YYYY-MM-DD](https://github.com/identifier/issues/YYYY-MM-DD)

# [1.17.0](https://github.com/bamiyanapp/dev-standards/compare/v1.16.0...v1.17.0) (2026-08-08)


### Features

* **shared:** 横断的UIコンポーネント5点を共有化する ([#170](https://github.com/bamiyanapp/dev-standards/issues/170)) ([5fcc0d7](https://github.com/bamiyanapp/dev-standards/commit/5fcc0d78118375a7eb1b3c24e9476e2f0e584a46))

# [1.16.0](https://github.com/bamiyanapp/dev-standards/compare/v1.15.1...v1.16.0) (2026-08-08)


### Features

* **shared:** PWAキャッシュ更新パターンをshared/pwa/として共有化する ([#158](https://github.com/bamiyanapp/dev-standards/issues/158)) ([d9e1393](https://github.com/bamiyanapp/dev-standards/commit/d9e13931f39595609d506c1394da0d31feeeb581)), closes [examination#118](https://github.com/examination/issues/118) [#122](https://github.com/bamiyanapp/dev-standards/issues/122) [#133](https://github.com/bamiyanapp/dev-standards/issues/133)

## [1.15.1](https://github.com/bamiyanapp/dev-standards/compare/v1.15.0...v1.15.1) (2026-08-02)


### Bug Fixes

* **ci:** packages: "[]"構成でCI全体のconclusionがfailureになる不具合を修正 ([#152](https://github.com/bamiyanapp/dev-standards/issues/152)) ([827efe3](https://github.com/bamiyanapp/dev-standards/commit/827efe35722fac97a2cfea939dafe0d0eca66961))

# [1.15.0](https://github.com/bamiyanapp/dev-standards/compare/v1.14.2...v1.15.0) (2026-08-01)


### Features

* **cd:** Serverless Frameworkデプロイの複合actionを共通化する ([#148](https://github.com/bamiyanapp/dev-standards/issues/148)) ([41fe9c2](https://github.com/bamiyanapp/dev-standards/commit/41fe9c268edd258f97b957cce87952c9475c83f2)), closes [bamiyanapp/karuta#608](https://github.com/bamiyanapp/karuta/issues/608)

## [1.14.2](https://github.com/bamiyanapp/dev-standards/compare/v1.14.1...v1.14.2) (2026-08-01)


### Bug Fixes

* **ci:** matrix要素0件のpackage-testを正しくブロック対象外にする ([#145](https://github.com/bamiyanapp/dev-standards/issues/145)) ([1a99236](https://github.com/bamiyanapp/dev-standards/commit/1a99236eb0989c89edfcf870895b7e437d2d8f53))

## [1.14.1](https://github.com/bamiyanapp/dev-standards/compare/v1.14.0...v1.14.1) (2026-08-01)


### Bug Fixes

* **ci:** packages: "[]"構成でmergeジョブが常にスキップされる不具合を修正 ([#144](https://github.com/bamiyanapp/dev-standards/issues/144)) ([afe8bef](https://github.com/bamiyanapp/dev-standards/commit/afe8befa79c0bad491b5f02964b9498d6daca868))

# [1.14.0](https://github.com/bamiyanapp/dev-standards/compare/v1.13.0...v1.14.0) (2026-07-29)


### Features

* **bootstrap:** copiesの完全一致チェックにマーカー区間方式を導入 ([#141](https://github.com/bamiyanapp/dev-standards/issues/141)) ([9602dc1](https://github.com/bamiyanapp/dev-standards/commit/9602dc1a72f9d1f58c4167ff440d8a541e5d1483))

# [1.13.0](https://github.com/bamiyanapp/dev-standards/compare/v1.12.5...v1.13.0) (2026-07-28)


### Features

* **ci:** E2Eテストのカバレッジ閾値をゲート可能にする ([#134](https://github.com/bamiyanapp/dev-standards/issues/134)) ([66b6c69](https://github.com/bamiyanapp/dev-standards/commit/66b6c69a74a2843d645d2ef350c203ab8da785a0))

## [1.12.5](https://github.com/bamiyanapp/dev-standards/compare/v1.12.4...v1.12.5) (2026-07-26)


### Bug Fixes

* **ci:** jscpdの重複検知対象からテストファイルを除外する ([#132](https://github.com/bamiyanapp/dev-standards/issues/132)) ([cd15a58](https://github.com/bamiyanapp/dev-standards/commit/cd15a5807f90b7c411cbfb5472e921330c7feeca))

## [1.12.4](https://github.com/bamiyanapp/dev-standards/compare/v1.12.3...v1.12.4) (2026-07-26)


### Bug Fixes

* **ci:** render-mermaid-diagramsの自己参照タグをv1.12.3へ更新する（issue bamiyanapp/karuta[#849](https://github.com/bamiyanapp/dev-standards/issues/849)） ([#128](https://github.com/bamiyanapp/dev-standards/issues/128)) ([132400f](https://github.com/bamiyanapp/dev-standards/commit/132400fd6acd03cea1e2eceacf7de0f9b52e26c1))

## [1.12.3](https://github.com/bamiyanapp/dev-standards/compare/v1.12.2...v1.12.3) (2026-07-26)


### Bug Fixes

* **mermaid:** render-mermaid-diagramsで日本語フォントをインストールする（issue bamiyanapp/karuta[#849](https://github.com/bamiyanapp/dev-standards/issues/849)） ([#126](https://github.com/bamiyanapp/dev-standards/issues/126)) ([1ddc87d](https://github.com/bamiyanapp/dev-standards/commit/1ddc87da270cb3504f325034cf23a6e3365ceeb1))

## [1.12.2](https://github.com/bamiyanapp/dev-standards/compare/v1.12.1...v1.12.2) (2026-07-26)


### Bug Fixes

* **ci:** render-mermaid-diagramsの自己参照タグをv1.12.1へ更新する（issue bamiyanapp/karuta[#837](https://github.com/bamiyanapp/dev-standards/issues/837)） ([#123](https://github.com/bamiyanapp/dev-standards/issues/123)) ([0113ff6](https://github.com/bamiyanapp/dev-standards/commit/0113ff6a76b79a421cc4c2a1ec81e3ecef9afae8)), closes [bamiyanapp/karuta#583](https://github.com/bamiyanapp/karuta/issues/583)

## [1.12.1](https://github.com/bamiyanapp/dev-standards/compare/v1.12.0...v1.12.1) (2026-07-26)


### Bug Fixes

* **mermaid:** render-mermaid-diagramsの出力をSVGからPNGへ切り替える（issue bamiyanapp/karuta[#837](https://github.com/bamiyanapp/dev-standards/issues/837)） ([#122](https://github.com/bamiyanapp/dev-standards/issues/122)) ([91b2037](https://github.com/bamiyanapp/dev-standards/commit/91b2037657c2a8a28e819e5c681db81ec014097c))

# [1.12.0](https://github.com/bamiyanapp/dev-standards/compare/v1.11.0...v1.12.0) (2026-07-25)


### Features

* **ci:** mermaid図の最新レンダリング結果をドキュメント本体から常時確認できるようにする（issue bamiyanapp/karuta[#824](https://github.com/bamiyanapp/dev-standards/issues/824)） ([#119](https://github.com/bamiyanapp/dev-standards/issues/119)) ([1e2576f](https://github.com/bamiyanapp/dev-standards/commit/1e2576f62042a59d78077d651a9b3aef139554d8))

# [1.11.0](https://github.com/bamiyanapp/dev-standards/compare/v1.10.0...v1.11.0) (2026-07-25)


### Features

* **ci:** mermaid図の事前レンダリングをdev-standards自身で有効化する ([#117](https://github.com/bamiyanapp/dev-standards/issues/117)) ([989833c](https://github.com/bamiyanapp/dev-standards/commit/989833c66afee1b6618f1e4dc62d59aa1f76e71a)), closes [bamiyanapp/karuta#824](https://github.com/bamiyanapp/karuta/issues/824)

# [1.10.0](https://github.com/bamiyanapp/dev-standards/compare/v1.9.0...v1.10.0) (2026-07-25)


### Features

* **ci:** Markdown中のmermaid図をSVG事前レンダリングするjobを追加する（issue bamiyanapp/karuta[#824](https://github.com/bamiyanapp/dev-standards/issues/824)） ([#116](https://github.com/bamiyanapp/dev-standards/issues/116)) ([e716767](https://github.com/bamiyanapp/dev-standards/commit/e7167676cbbd0548fc84d3bf3ba3f25d5ae51496))

# [1.9.0](https://github.com/bamiyanapp/dev-standards/compare/v1.8.0...v1.9.0) (2026-07-25)


### Features

* **ci:** jscpdによるコード重複検知jobを追加する（issue bamiyanapp/karuta[#806](https://github.com/bamiyanapp/dev-standards/issues/806)） ([#113](https://github.com/bamiyanapp/dev-standards/issues/113)) ([446a646](https://github.com/bamiyanapp/dev-standards/commit/446a646ccb3a8e93bf4f26b66bbe2c4c227fa548))

# [1.8.0](https://github.com/bamiyanapp/dev-standards/compare/v1.7.1...v1.8.0) (2026-07-25)


### Features

* **ci:** CodeQLによる静的解析を提供するreusable workflowを追加する（issue bamiyanapp/karuta[#808](https://github.com/bamiyanapp/dev-standards/issues/808)） ([#112](https://github.com/bamiyanapp/dev-standards/issues/112)) ([c696ec9](https://github.com/bamiyanapp/dev-standards/commit/c696ec91fe5d251fd8ad4a447bb9237ed2fc6c7c))

## [1.7.1](https://github.com/bamiyanapp/dev-standards/compare/v1.7.0...v1.7.1) (2026-07-24)


### Bug Fixes

* **ci:** E2Eスクリーンショットのベースラインsparse-checkoutパターンをリポジトリルート基準に固定する ([#109](https://github.com/bamiyanapp/dev-standards/issues/109)) ([2854908](https://github.com/bamiyanapp/dev-standards/commit/28549086ee38c86574a3e9c5f0bcd5f4850d82b1))

# [1.7.0](https://github.com/bamiyanapp/dev-standards/compare/v1.6.3...v1.7.0) (2026-07-24)


### Features

* **e2e:** 前回バージョンとの画像diffで差分の無いスクリーンショットの添付を省略する ([#107](https://github.com/bamiyanapp/dev-standards/issues/107)) ([a52d0ed](https://github.com/bamiyanapp/dev-standards/commit/a52d0edf832efa98bac927cbd453206d9216c5d5))

## [1.6.3](https://github.com/bamiyanapp/dev-standards/compare/v1.6.2...v1.6.3) (2026-07-23)


### Bug Fixes

* **ci:** 並列実行ではなくisolateがカバレッジ集計不整合の真因だったため--no-isolateへ差し替える ([#105](https://github.com/bamiyanapp/dev-standards/issues/105)) ([a1e0105](https://github.com/bamiyanapp/dev-standards/commit/a1e010558b1c7073b268b482996bad91b4edeaa8))

## [1.6.2](https://github.com/bamiyanapp/dev-standards/compare/v1.6.1...v1.6.2) (2026-07-23)


### Bug Fixes

* **ci:** check-coverage-thresholdの参照タグ更新漏れと並列実行時のカバレッジ集計不整合を修正する ([#104](https://github.com/bamiyanapp/dev-standards/issues/104)) ([7bf1334](https://github.com/bamiyanapp/dev-standards/commit/7bf133487268a87e1ea604a13fcf03cd95c58ea5))

## [1.6.1](https://github.com/bamiyanapp/dev-standards/compare/v1.6.0...v1.6.1) (2026-07-23)


### Bug Fixes

* **ci:** squash mergeで反映されるPRタイトル自体もcommitlintで検証する（issue [#722](https://github.com/bamiyanapp/dev-standards/issues/722)） ([#102](https://github.com/bamiyanapp/dev-standards/issues/102)) ([650e856](https://github.com/bamiyanapp/dev-standards/commit/650e856a548c659716f5fde38724201f6c057ad1))

# [1.6.0](https://github.com/bamiyanapp/dev-standards/compare/v1.5.0...v1.6.0) (2026-07-23)


### Features

* **check-coverage-threshold:** 指標絞り込み・ファイル単位の閾値判定に対応する ([#100](https://github.com/bamiyanapp/dev-standards/issues/100)) ([081266f](https://github.com/bamiyanapp/dev-standards/commit/081266f7b8e30b6ae6da34203a610a5f0853c962))

# [1.5.0](https://github.com/bamiyanapp/dev-standards/compare/v1.4.0...v1.5.0) (2026-07-18)


### Features

* **ci:** deploy-github-pages複合actionをnpm workspaces構成に対応させる ([#89](https://github.com/bamiyanapp/dev-standards/issues/89)) ([157db5d](https://github.com/bamiyanapp/dev-standards/commit/157db5d7272067447f44a2a8d66b0427e875d1d7))

# [1.4.0](https://github.com/bamiyanapp/dev-standards/compare/v1.3.1...v1.4.0) (2026-07-18)


### Features

* **ci:** E2Eスクリーンショットの折りたたみ判定をテストケース単位に細かくする ([#88](https://github.com/bamiyanapp/dev-standards/issues/88)) ([cc93acb](https://github.com/bamiyanapp/dev-standards/commit/cc93acbe7e88be388c018fb8588cca1d833b350c))

## [1.3.1](https://github.com/bamiyanapp/dev-standards/compare/v1.3.0...v1.3.1) (2026-07-18)


### Bug Fixes

* **ci:** npm ci自体の失敗をNode.jsセットアップ失敗と区別する ([#86](https://github.com/bamiyanapp/dev-standards/issues/86)) ([73dcc96](https://github.com/bamiyanapp/dev-standards/commit/73dcc9671dda73ba02ed3a1a6f19fd70c8b2aa8c))

# [1.3.0](https://github.com/bamiyanapp/dev-standards/compare/v1.2.4...v1.3.0) (2026-07-17)


### Features

* **ci:** PRの変更と無関係なE2Eスクリーンショットを折りたたむ ([#81](https://github.com/bamiyanapp/dev-standards/issues/81)) ([0e23db8](https://github.com/bamiyanapp/dev-standards/commit/0e23db868d3aa18ed70ea5f173cc4405b4e914f5)), closes [bamiyanapp/karuta#628](https://github.com/bamiyanapp/karuta/issues/628)

## [1.2.4](https://github.com/bamiyanapp/dev-standards/compare/v1.2.3...v1.2.4) (2026-07-17)


### Bug Fixes

* **ci:** E2Eスクリーンショットの見出しに日本語キャプションを使えるようにする ([#73](https://github.com/bamiyanapp/dev-standards/issues/73)) ([cda83ae](https://github.com/bamiyanapp/dev-standards/commit/cda83aee05f411cd1860b85706d6932e55b6b52e)), closes [bamiyanapp/karuta#601](https://github.com/bamiyanapp/karuta/issues/601)

## [1.2.3](https://github.com/bamiyanapp/dev-standards/compare/v1.2.2...v1.2.3) (2026-07-17)


### Bug Fixes

* **ci:** check-coverage-thresholdの参照先を固定タグ指定に変更する（2回目の障害是正） ([#71](https://github.com/bamiyanapp/dev-standards/issues/71)) ([475da03](https://github.com/bamiyanapp/dev-standards/commit/475da03d0b25ed72e203f5b4e92128bafd1fc1da)), closes [bamiyanapp/karuta#583](https://github.com/bamiyanapp/karuta/issues/583)

## [1.2.2](https://github.com/bamiyanapp/dev-standards/compare/v1.2.1...v1.2.2) (2026-07-17)


### Bug Fixes

* **ci:** check-coverage-thresholdの参照方式を修正する（前回のCI完全停止の是正） ([#70](https://github.com/bamiyanapp/dev-standards/issues/70)) ([11aee0b](https://github.com/bamiyanapp/dev-standards/commit/11aee0b298f9369eea840067221f47584afcd287)), closes [bamiyanapp/karuta#583](https://github.com/bamiyanapp/karuta/issues/583)

## [1.2.1](https://github.com/bamiyanapp/dev-standards/compare/v1.2.0...v1.2.1) (2026-07-17)


### Bug Fixes

* **ci:** check-coverage-thresholdの相対パス参照を完全修飾参照に修正する ([6f803c1](https://github.com/bamiyanapp/dev-standards/commit/6f803c15c1cc4be3db596b96493f2391497843ce)), closes [bamiyanapp/karuta#573](https://github.com/bamiyanapp/karuta/issues/573)
* **ci:** CI実行一覧でPR時点とpush-to-main時点の実行を判別できるようにする ([24910ee](https://github.com/bamiyanapp/dev-standards/commit/24910eeda03604cd24d7bc50f95a540e543606c5)), closes [#558](https://github.com/bamiyanapp/dev-standards/issues/558)

# [1.2.0](https://github.com/bamiyanapp/dev-standards/compare/v1.1.0...v1.2.0) (2026-07-17)


### Features

* **ci:** E2Eスクリーンショットを専用ブランチへ公開しJob Summary/PRコメントへ埋め込む ([#64](https://github.com/bamiyanapp/dev-standards/issues/64)) ([521a3db](https://github.com/bamiyanapp/dev-standards/commit/521a3db361e93533398544e8986fea065aa83459))

# [1.1.0](https://github.com/bamiyanapp/dev-standards/compare/v1.0.2...v1.1.0) (2026-07-17)


### Features

* **ci:** E2EテストのJSカバレッジ算出結果をログ・Job Summaryへ出力する ([#63](https://github.com/bamiyanapp/dev-standards/issues/63)) ([9aa8f59](https://github.com/bamiyanapp/dev-standards/commit/9aa8f591ba19e40d71f9d0e53e21ce692c62f5d3))

## [1.0.2](https://github.com/bamiyanapp/dev-standards/compare/v1.0.1...v1.0.2) (2026-07-17)


### Bug Fixes

* **ci:** setup-nodeの一時的な失敗を自動リトライし、インフラ起因ならテストを継続する ([#60](https://github.com/bamiyanapp/dev-standards/issues/60)) ([f51ea19](https://github.com/bamiyanapp/dev-standards/commit/f51ea19c6f2c9ea0cfaddbfb67311cc1fac04283))

## [1.0.1](https://github.com/bamiyanapp/dev-standards/compare/v1.0.0...v1.0.1) (2026-07-13)


### Bug Fixes

* **cd:** reusable-cd.ymlが自身の複合actionを[@main](https://github.com/main)参照している不整合を解消する ([#53](https://github.com/bamiyanapp/dev-standards/issues/53)) ([5de0cb4](https://github.com/bamiyanapp/dev-standards/commit/5de0cb49751ddf73850a0428508b5f10bbe55b04))

# 1.0.0 (2026-07-12)


### Bug Fixes

* **cd:** changelog変換のsubmodule依存解消 ([#13](https://github.com/bamiyanapp/dev-standards/issues/13)) ([abac603](https://github.com/bamiyanapp/dev-standards/commit/abac6038aad26dba8de780a27685936b91ff4427))
* **ci:** commitlintジョブのcheckoutからBOT_TOKEN依存を除去 ([#9](https://github.com/bamiyanapp/dev-standards/issues/9)) ([89b3b2e](https://github.com/bamiyanapp/dev-standards/commit/89b3b2e67a711c37b5294a8285bf2283e5ef2512))
* **ci:** mainへのpush後にCDが起動しない不具合を修正 ([#49](https://github.com/bamiyanapp/dev-standards/issues/49)) ([186f28e](https://github.com/bamiyanapp/dev-standards/commit/186f28e6abbcde68dc9132e5b0e1efc2edd17c6f))
* **ci:** merge jobにworkflows権限を付与しPR16のマージ失敗を解消 ([dd350cc](https://github.com/bamiyanapp/dev-standards/commit/dd350cc698cbd7d4cfd80abb78c0a6a529bdc7ed))
* **ci:** mergeジョブがcommitlint失敗時も自動マージされる不具合を修正 ([#42](https://github.com/bamiyanapp/dev-standards/issues/42)) ([e8d0163](https://github.com/bamiyanapp/dev-standards/commit/e8d0163097e54906def5c794404d519a92781b9b))
* **ci:** npm workspaces構成向けにreusable-ci.ymlのキャッシュ/インストールを修正 ([#6](https://github.com/bamiyanapp/dev-standards/issues/6)) ([7751d32](https://github.com/bamiyanapp/dev-standards/commit/7751d32141636fa229812e40eeab9853e96fd795))
* **ci:** PRのcommitlint検証がマージコミットを見てしまう問題を修正 ([#12](https://github.com/bamiyanapp/dev-standards/issues/12)) ([1cf03e9](https://github.com/bamiyanapp/dev-standards/commit/1cf03e9aa191bb0d3f65a0155535e2fd24b746ee))
* **ci:** pull_requestイベントでのGITHUB_REF起因のリリース未発行を修正 ([8a5ac2e](https://github.com/bamiyanapp/dev-standards/commit/8a5ac2e340bdfec3de250a5a23a99c52e46d2e06))
* **ci:** semantic-release実行のNode.jsバージョンをnode_versionから分離 ([2ad6957](https://github.com/bamiyanapp/dev-standards/commit/2ad6957783c7ed9518777414706ea0242fd12881))
* **ci:** workflows権限をmergeジョブのみに限定 ([3fb250b](https://github.com/bamiyanapp/dev-standards/commit/3fb250bbee105f918d9b6146e887347b12d522fc))
* CLAUDE.md整合性修正 + actionlint導入 + changelog変換の実体化 ([#37](https://github.com/bamiyanapp/dev-standards/issues/37)) ([761a25f](https://github.com/bamiyanapp/dev-standards/commit/761a25fbdc5e74f0594b6ef244b621cb4847cbd3))
* commit_msg2.txt の削除 ([d12ef9f](https://github.com/bamiyanapp/dev-standards/commit/d12ef9f42748a5f7c49a305d2b085d49bdfa03d6))
* **release:** GitHub Release作成を同名タグ存在時に更新へフォールバックする ([#46](https://github.com/bamiyanapp/dev-standards/issues/46)) ([a045360](https://github.com/bamiyanapp/dev-standards/commit/a045360b394cb6b001c7a226c62826bb55c13f92))
* **release:** semantic-releaseをmainへのpush時に実行する ([#43](https://github.com/bamiyanapp/dev-standards/issues/43)) ([1c19b2c](https://github.com/bamiyanapp/dev-standards/commit/1c19b2cc1dae50e0b12d089a99922d6c147c4ff6))
* **release:** リリースタグ名をpackage.jsonのversionから導出する ([#45](https://github.com/bamiyanapp/dev-standards/issues/45)) ([68b9a3d](https://github.com/bamiyanapp/dev-standards/commit/68b9a3d3fcd77e4038c09688167243b6522ab9d9))
* **release:** 保護されたbase_branchでもreleaseジョブが動くようにする ([#44](https://github.com/bamiyanapp/dev-standards/issues/44)) ([a18acb6](https://github.com/bamiyanapp/dev-standards/commit/a18acb66c3163410408a26ceeb6f1ef9a1de15fc))
* **validate:** CLAUDE.mdのSkills節と.claude/skills/の乖離を検知する ([c02129d](https://github.com/bamiyanapp/dev-standards/commit/c02129d05def7337ecd66bf7a20a0d7aa3eb0982))


### Features

* bootstrapスクリプトとsemantic-release共通設定を追加 ([#40](https://github.com/bamiyanapp/dev-standards/issues/40)) ([5d8109d](https://github.com/bamiyanapp/dev-standards/commit/5d8109dc7f80c22691af22a7fb648289b5684d7f))
* **cd:** CDのrelease同期処理をreusable workflow化 ([#5](https://github.com/bamiyanapp/dev-standards/issues/5)) ([cb493fd](https://github.com/bamiyanapp/dev-standards/commit/cb493fd9e8dd41fd7a10a1e31b9392fa491def5a))
* **cd:** GitHub Pagesデプロイの複合actionを追加する ([#48](https://github.com/bamiyanapp/dev-standards/issues/48)) ([433e1bd](https://github.com/bamiyanapp/dev-standards/commit/433e1bd2ff3fb5ebadaf8eb770e155270daa99aa)), closes [#33](https://github.com/bamiyanapp/dev-standards/issues/33)
* **cd:** マージ前の作業ブランチでバージョン更新する方式に変更 ([7c40c3b](https://github.com/bamiyanapp/dev-standards/commit/7c40c3b53a582f9677a055c85c566f694decfd29))
* ci.ymlのジョブをreusable workflowとして切り出す ([#3](https://github.com/bamiyanapp/dev-standards/issues/3)) ([554e38c](https://github.com/bamiyanapp/dev-standards/commit/554e38ce1bf92f5c40f45d5a57d280d335cea85f))
* **ci:** reusable-ci.ymlにE2Eテスト対応を追加 ([#8](https://github.com/bamiyanapp/dev-standards/issues/8)) ([3969ca2](https://github.com/bamiyanapp/dev-standards/commit/3969ca2ccda20392d56f623137cf74b660f76e12))
* **ci:** reusable-ci.ymlのmerge jobにenable_auto_mergeトグルを追加 ([8cc618e](https://github.com/bamiyanapp/dev-standards/commit/8cc618ea7849ffc4b7630d0ba71b8f39ea7bb7c5))
* **ci:** reusable-ci.ymlをElectric-Chair-Arena向けに拡張 ([#4](https://github.com/bamiyanapp/dev-standards/issues/4)) ([5f614dd](https://github.com/bamiyanapp/dev-standards/commit/5f614ddbc961cb0f8df1534b390cf533da760597))
* **git-workflow:** 作業終了フローにPR作成の自動実行を追加 ([e656142](https://github.com/bamiyanapp/dev-standards/commit/e656142749585974d4e39ab7984ce20681ee1d3c))
* **release:** dev-standards自身のリリース運用を導入 ([#47](https://github.com/bamiyanapp/dev-standards/issues/47)) ([d51607b](https://github.com/bamiyanapp/dev-standards/commit/d51607ba2b837aa2677ae646cdc18462f44855d3)), closes [#32](https://github.com/bamiyanapp/dev-standards/issues/32)
* reusable-ci.ymlのパッケージ構成を柔軟化し自身でdogfooding ([#41](https://github.com/bamiyanapp/dev-standards/issues/41)) ([a04f333](https://github.com/bamiyanapp/dev-standards/commit/a04f333cc02688c71df162452275a5c3af0a2df7))
* SKILL.md/CLAUDE.md検証とCI・自動マージを追加 ([#2](https://github.com/bamiyanapp/dev-standards/issues/2)) ([3e86dc3](https://github.com/bamiyanapp/dev-standards/commit/3e86dc36903c6e7a1120ec94283445e89fd6df66))
* **skills:** プロダクト固有ルールを共通Skillへマージ ([#39](https://github.com/bamiyanapp/dev-standards/issues/39)) ([d986759](https://github.com/bamiyanapp/dev-standards/commit/d98675997b80af64a7907766027cf4a5f37023ec))
* 共通ignore/settings/CI仕様書を追加 ([#11](https://github.com/bamiyanapp/dev-standards/issues/11)) ([17d7d38](https://github.com/bamiyanapp/dev-standards/commit/17d7d38566bfb9c21a05a8bdba20dbbf45fe62a9))
* 開発ルール共通化の基盤ファイルを追加 ([dddf0a2](https://github.com/bamiyanapp/dev-standards/commit/dddf0a201fba0ec7d5b4cc6df33c45572afd3934))
