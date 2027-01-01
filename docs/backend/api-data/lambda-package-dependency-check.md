# Lambda配布物に、依存が含まれることを検証するパターン

Lambdaの配布物（zip）に、依存のパッケージが入っていなくても、デプロイは成功する。
失敗するのは、実行時に、初めて`Cannot find module`になったときである。
配布物を展開して、依存が入っていることを、CIで確かめる。
Electric-Chair-Arena #546 の決定が出どころである。

## 問題: 依存が漏れても、デプロイは成功する

npmのワークスペース構成（モノレポ）では、依存が、ルートの`node_modules`へ巻き上げられる。
`backend/`の中で、普通にインストールすると、`backend/node_modules/`には、依存が入らない。
`backend/`をzipにしても、依存は、配布物に含まれない。

## 原因と直し方

`backend/`の依存`ms`を、ワークスペースの中でインストールして、配布物を作り、次の検証にかけた結果である（npm 10.9.9で確認）。
終了コードは、どれも0である。`ci`の`--workspaces=false`だけ、ルートのロックファイルしか無いと、エラーになる。

| インストールの方法 | ルートにロックファイルが無い | ルートにロックファイルがある |
|---|---|---|
| `npm install --omit=dev` | 失敗（巻き上げ） | 失敗（巻き上げ） |
| `npm install --omit=dev --install-strategy=nested` | 合格 | **失敗**（ロックの配置が優先される） |
| `npm install --omit=dev --workspaces=false` | 合格 | 合格 |
| `npm ci --omit=dev --install-strategy=nested` | - | **失敗**（終了コードは0） |
| `npm ci --omit=dev --workspaces=false` | - | エラー（`EUSAGE`）。`backend/`にもロックがあれば合格 |

デプロイの前に、`backend/`だけを、ワークスペースから切り離して、インストールする。

```sh
cd backend
npm install --omit=dev --workspaces=false
```

- ルートのロックファイルがあっても、効く。`backend/package-lock.json`が、新しくできる
- `backend/`に、専用のロックファイルを置くなら、`npm ci --omit=dev --workspaces=false`でもよい
- **`--install-strategy=nested`は、ルートにロックファイルがあると効かない。** 終了コードは0のまま、依存が巻き上げられる。だから、次の検証が要る
- 追加の依存は、入れない。今ある`dependencies`が、配布物に入るようにするだけである

## 検証: 展開した配布物で、依存を確かめる

配布物を、**リポジトリの外の、空のディレクトリ**へ展開する。
リポジトリの中へ展開すると、親の`node_modules`が見つかり、漏れを見逃す。

```sh
WORK="$(mktemp -d)"
unzip -q backend.zip -d "$WORK"
node -e '
const fs = require("fs");
const path = require("path");
const dir = process.argv[1];
const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
const missing = Object.keys(pkg.dependencies ?? {}).filter(
  (name) => !fs.existsSync(path.join(dir, "node_modules", name, "package.json")),
);
if (missing.length > 0) {
  console.error("配布物に無い依存: " + missing.join(", "));
  process.exit(1);
}
console.log("dependenciesの全パッケージが、配布物にあります");
' "$WORK"
```

- `dependencies`の全パッケージについて、`node_modules/<名前>/package.json`があるかを確かめる
- 主要な依存は、実際に読み込めるかも確かめる。展開したディレクトリで、`node -e 'require("<名前>")'`を実行する

## 検証を入れる場所

- **CI**: 配布物を作って、上の検証をかける。漏れは、マージの前に気づく
- **CD**: デプロイの直前にも、同じ検証をかける。失敗したら、デプロイしない

## テストの観点

- 巻き上げられた状態（普通の`npm install`）で作った配布物で、検証が失敗する
- `--workspaces=false`で作った配布物で、検証が成功する
- ルートにロックファイルがあるときも、同じ結果になる
- リポジトリの外へ展開している（親の`node_modules`に頼らない）

## 実例

- Electric-Chair-Arena #546: デプロイ前に、`backend/`だけを`nested`方式でインストールし、zipに依存が入るようにした。方式の名前ではなく、この検証の結果で、依存が入ったかを判断する
