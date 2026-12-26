# CI/CD Pipeline Specification（共通）（16 / 20）

## 5. ビルド時バージョン情報のアプリ内表示（任意）

`release` jobの`outputs.version`（算出済みのセマンティックバージョン、上記「2. CDワークフロー」参照）を使う運用パターンである（examination#131）。実際にデプロイされているビルドがどのバージョン・どの時点のものかをアプリの画面上に表示できるようにする。「デプロイは成功したはずだが、画面には反映されていないように見える」といった問い合わせを減らす狙いがある。開発者に確認を依頼しなくても、ユーザー自身が画面から確認できるようにする。

各プロダクトのフロントエンド構成（フレームワーク・ビルドツール）はプロダクトごとに異なる。そのため`reusable-cd.yml`自体の機能や共有UIコンポーネントとしては提供しない。以下の手順（コンベンション）として参照側リポジトリが個別に適用する。

1. **バージョン・SHA・ビルド日時を環境変数として用意する**: `release` jobの`outputs.version`について説明する。この値は「このCD実行でsemantic-releaseが新バージョンを発行した場合のみ」設定される。`feat`/`fix`を含まないコミット（`docs`/`chore`等）による実行では**空文字列になる**点に注意（上記「2. CDワークフロー」の`outputs`参照）。「新バージョンが出た時だけ知りたい」用途（Slack通知等）であればこの値をそのまま使える。examinationのように**常にアプリの現在バージョンを表示し続けたい**用途もある。この用途では、`outputs.version`ではなく`package.json`の`version`フィールドを直接読む。読み取りには`node -p "require('./package.json').version"`を使う。`release` jobは新バージョンを発行しない実行でも`package.json`の内容自体は変更しない。そのため、直前のリリースバージョンがそのまま読み取れる。Git SHA・ビルド日時は参照側の`cd.yml`（`deploy` job等）内で1行で算出できる。例として`git rev-parse --short HEAD`、`date -u +%Y-%m-%dT%H:%M:%SZ`が挙げられる。

   **`deploy` jobのcheckout対象コミットに注意する（重要）**: `deploy` jobをトリガーした`github.sha`には注意が必要である。これはsemantic-releaseによるバージョン更新（`package.json`・`CHANGELOG.md`等の更新）が反映される**前**のコミットを指す。バージョン更新が反映されるのは、同じCD実行内の`release` jobが生成する**別の後続コミット**でのみである。これはbase_branchが保護されていない場合は直接pushされたコミット、保護されている場合はPRのsquash mergeコミットを指す。`deploy` jobのcheckoutで`ref: github.sha`を指定すると、常に「1つ前のリリース」のバージョン・changelogをデプロイし続けてしまう。この不具合はbamiyanapp/karuta issue #1274で実際に発生したもので、発覚しにくいものだった。`release` jobの新しい出力`release_commit_sha`（バージョン更新が反映された実際のコミットSHA）をcheckoutの`ref`に指定すること。
   ```yaml
   deploy:
     needs: release
     steps:
       - uses: actions/checkout@v7
         with:
           # release jobをトリガーしたgithub.shaではなく、semantic-releaseによる
           # バージョン更新が反映された実際のコミットをcheckoutする
           ref: ${{ needs.release.outputs.release_commit_sha }}
       - run: |
           export APP_BUILD_VERSION="v$(node -p "require('./package.json').version")"
           export APP_BUILD_SHA="$(git rev-parse --short HEAD)"
           export APP_BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
           npm run build
   ```
2. **ビルドツールの規約に沿った環境変数名にする**: 多くのビルドツールが「特定のプレフィックスを持つ環境変数のみをバンドルへ含める」制約を設けている。クライアントサイドのJSバンドルへ埋め込む際はこの制約に従う（例: Viteは`VITE_`、Next.jsは`NEXT_PUBLIC_`、Create React Appは`REACT_APP_`）。プレフィックスの無い環境変数はビルド成果物に含まれず`undefined`になるため、使用するビルドツールの規約を確認すること。
3. **アプリ側で読み取り・表示する**: 各ビルドツールの環境変数アクセス方法（Viteなら`import.meta.env.VITE_APP_BUILD_VERSION`等）で読み取る。フッターや設定画面等に表示する。未設定時（ローカル開発時等）のフォールバック表示も用意しておくとよい。

具体的な実装例はexaminationの`app/top/src/pages/TopPage.jsx`の`formatBuildInfo()`（バージョン・ビルドSHA・ビルド日時をまとめて整形表示）を参照。
