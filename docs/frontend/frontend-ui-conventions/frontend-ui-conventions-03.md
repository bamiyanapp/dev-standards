# フロントエンド共通UI規約（3 / 3）

## 各プロダクトへの適用

このドキュメントはdev-standards側での規約を明文化するものである。共通フォント（`shared/ui/common-theme.css`等）は共有コードとして提供している。トップページのバージョン/更新日時表示ヘルパー（`shared/ui/getAppVersionDefine.js`・`formatBuildTime.js`）も共有コードとして提供している。提供元は[`shared-ui-components.md`](../shared-ui-components/README.md)側である。各プロダクトへの実際の適用（symlinkの追加、マークアップへの組み込み）はプロダクト側で個別に対応する。

### 適用状況

[`consumer-repositories.md`](../../ci-cd/test-quality/consumer-repositories/README.md)に列挙された全リポジトリを記載する。特定セッションが確認できたリポジトリのみを書かない。未確認のリポジトリも「未確認」として残し、一覧から漏れないようにする。

| リポジトリ | 共通フォント | トップページ必須構成 | 備考 |
|---|---|---|---|
| bamiyanapp/dev-standards | 対象外 | 対象外 | dev-standards自身はフロントエンドを持たない |
| bamiyanapp/karuta | 適用済み（[PR #1006](https://github.com/bamiyanapp/karuta/pull/1006)） | 適用済み（issue #1186、[PR #1212](https://github.com/bamiyanapp/karuta/pull/1212)） | 共通フォントはkaruta由来のBootstrapテーマ（`shared/ui/bootstrap-theme.css`、issue #232）にfont-family指定が含まれており、PR #1006でkaruta自身もこの共有CSSへ切り替える形で適用済み。トップページ必須構成は`shared/ui/getAppVersionDefine.js`・`formatBuildTime.js`への切り替えも完了し、division選択画面のfooterに表示している。「バージョン情報の外部公開」で追加した`shared/ui/createVersionJsonPlugin.js`（issue #896）も、karuta#1565で導入したkaruta固有実装から本ヘルパーへ移行済み（karuta#1567） |
| bamiyanapp/Camp-Stock | 適用済み（[PR #130](https://github.com/bamiyanapp/Camp-Stock/pull/130)） | 適用済み（`frontend/src/App.jsx`の`AppHeader`） | トップページ必須構成は`shared/ui/getAppVersionDefine.js`・`shared/ui/formatBuildTime.js`（issue #338）への切り替えも完了済み（[Camp-Stock PR #218](https://github.com/bamiyanapp/Camp-Stock/pull/218)） |
| bamiyanapp/examination | 適用済み（[PR #202](https://github.com/bamiyanapp/examination/pull/202)、マージ済み） | 適用済み（`app/top/src/pages/TopPage.jsx`、examination#131・#137で規約新設前から実装済みだったことを確認） | 共通フォントは`shared/ui/common-theme.css`をsymlink経由で`app/`配下の全8app（top/mock-interviews/education-overview/interview-questions/profile-edit/voice-practice/line-link/allowed-emails）へ導入する形で適用する（examination#201） |
| bamiyanapp/uchi-stock | 未確認 | 未確認 | - |
| uchi-stock/kingyo | 未確認 | 未確認 | - |
| bamiyanapp/Electric-Chair-Arena | 未確認 | 未確認 | - |
| bamiyanapp/hanko-master-kentei | 適用済み（[PR #288](https://github.com/bamiyanapp/hanko-master-kentei/pull/288)。適用中に発見したbootstrap-theme.css側の不具合はissue #379/PR #380で別途修正済み） | 適用済み（`frontend/src/app/page.tsx`、issue #248・PR #260で本表新設前から実装済みだったことを確認） | 共通フォントは`shared/ui/bootstrap-theme.css`をsymlink経由で`frontend/src/app/`へ導入する形で適用（hanko-master-kentei#240）。トップページ必須構成は`NEXT_PUBLIC_APP_VERSION`/`NEXT_PUBLIC_APP_BUILD_SHA`/`NEXT_PUBLIC_APP_BUILD_TIME`を用いたバージョン・ビルド日時表示 |
| bamiyanapp/shock-lab | 適用済み（issue #239、[PR #253](https://github.com/bamiyanapp/shock-lab/pull/253)、マージ済み） | 適用済み（[PR #237](https://github.com/bamiyanapp/shock-lab/pull/237)、マージ済み） | 共通フォントはBootstrap 5.3導入（issue #239）にあわせて`index.css`を廃止し、`shared/ui/bootstrap-theme.css`（`:root, #root`・`--bs-body-font-family`経由でfont-family指定、issue #232・#379対応済み）をsymlink導入する形で適用した。トップページ必須構成は`vite.config.ts`の`define`でリポジトリルートの`package.json`の`version`・ビルド元コミット日時をビルド時に埋め込み、`AppVersionInfo.tsx`で表示する形で実装。CDのdeployジョブが実際に成功しGitHub Pagesへ反映されたことを確認済み |
