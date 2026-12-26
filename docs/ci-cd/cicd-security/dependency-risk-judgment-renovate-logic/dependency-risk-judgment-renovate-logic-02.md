# 依存更新Risk判定：Renovateの判断ロジック（2 / 9）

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

定期スキャンの複数指定は、[`dependency-risk-judgment-periodic-scans.md`](../dependency-risk-judgment-periodic-scans/README.md)の「複数lockfileの指定」を参照する。
