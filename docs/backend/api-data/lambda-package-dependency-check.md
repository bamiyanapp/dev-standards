# Lambda配布物に依存が含まれることを、CIで検証するパターン

依存が配布物（zip）から欠けても、`serverless package`もデプロイも成功する。
失敗するのは、実行時に初めてである。
そのため、zipを展開して、依存を解決できることを、デプロイ前に検査する。

## 問題: 巻き上げで、依存が配布物から漏れる

npm workspacesは、通常、依存をリポジトリ直下の`node_modules`へ巻き上げる。
Serverless Frameworkがzipに入れるのは、`serverless.yml`のあるディレクトリの中である。
直下の`node_modules`は、zipに入らない。

[Electric-Chair-Arena #546](https://github.com/bamiyanapp/Electric-Chair-Arena/issues/546)では、`@google/genai`がzipに入っていなかった。
遅延読み込みにすると、起動はするが、実況は常にモック文言になった。

ハンドラを読み込むだけの検査は、遅延読み込みの依存の欠落を見逃す。
`dependencies`の全パッケージを、別に検査する。

## 漏れの典型と対処

| 典型 | 起きること | 対処 |
|---|---|---|
| 依存が直下の`node_modules`へ巻き上がる | zipに依存が入らない | nested方式でlockfileを作り直す |
| lockfileが巻き上げのまま、nestedを指定する | 指定が効かず、巻き上げのままになる | lockfileを作り直す |
| ワークスペース内のパッケージを依存にする | nestedでも、直下のsymlinkになり、zipに入らない | 共有コードは、サービスのディレクトリ配下へ置く |
| 実行時に使う依存が`devDependencies`にある | zipから除かれる | `dependencies`へ移す |
| symlinkの実体が無い、`package.patterns`の誤り | ファイルがzipから欠ける | `submodules: true`を指定し、ハンドラの読み込みも検査する |

共有コードをsymlinkで置く場合は、[`symlink-shared-commonjs.md`](../../ci-cd/test-quality/symlink-shared-commonjs.md)を参照する。
共有コードが使う外部の依存は、サービス側の`dependencies`にも書く。

## 直し方の原則: 追加の依存を入れない

直すために、バンドラーやプラグインを足さない。
npmの標準の`install-strategy=nested`で直し、検査はNode.jsの標準機能だけで書く。

`--install-strategy=nested`や`.npmrc`を足すだけでは、直らないことがある。
巻き上げのlockfileがあると、`npm ci`も`npm install`も、その配置を保つ（npm 10・11で確認した）。
次の手順で、lockfileを作り直す。

```sh
echo 'install-strategy=nested' >> .npmrc
rm -rf node_modules */node_modules package-lock.json
npm install
```

`.npmrc`と`package-lock.json`は、両方コミットする。
作り直すと依存の版が上がることがあるため、差分をレビューする。
以降は、`npm ci`（backendだけなら`npm ci --workspace backend`）で、依存がサービスの下に入る。
Serverless CLIが`devDependencies`にある場合は、`--omit=dev`を付けない。

## 検査スクリプト

例として、リポジトリ直下の`scripts/verify-package-deps.js`に置く。
次の2つを調べる。

- `dependencies`の全パッケージ（依存の依存を含む）が、展開先の中にある
- `--load`で指定した主要な依存を、実際に`require`できる

zipは、必ずリポジトリの外へ展開する。
中へ展開すると、Node.jsが直下の`node_modules`まで探し、欠落していても成功してしまう。

```js
// 使い方: node verify-package-deps.js <zip> <package.json> [--provided 接頭辞]... [--load 名前]...
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const [zip, manifest, ...options] = process.argv.slice(2);
const values = (flag) => options.filter((_, i) => options[i - 1] === flag);
const provided = values("--provided"); // Lambdaランタイムが提供するもの
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "package-")));
execFileSync("unzip", ["-q", zip, "-d", root]);

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const names = (pkg) => Object.keys(pkg.dependencies ?? {}).filter((n) => !(n in (pkg.optionalDependencies ?? {})));

// fromから展開先の根まで、node_modules/<name>を探す。展開先の外は認めない
function find(name, from) {
  for (let dir = from; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) {
      const real = fs.realpathSync(candidate);
      if (real.startsWith(root + path.sep)) return real;
    }
    if (dir === root) return null;
  }
}

const queue = names(read(manifest)).map((name) => ({ name, from: root, by: manifest }));
const seen = new Set();
const problems = [];
while (queue.length > 0) {
  const { name, from, by } = queue.shift();
  if (provided.some((prefix) => name.startsWith(prefix))) continue;
  const dir = find(name, from);
  if (!dir) problems.push(`依存がありません: ${name}（${by}が必要とする）`);
  if (!dir || seen.has(dir)) continue;
  seen.add(dir);
  queue.push(...names(read(path.join(dir, "package.json"))).map((n) => ({ name: n, from: dir, by: name })));
}

for (const name of values("--load")) {
  const env = { ...process.env };
  delete env.NODE_PATH;
  try {
    execFileSync(process.execPath, ["-e", "require(process.argv[1])", name], { cwd: root, env, stdio: "pipe" });
  } catch (error) {
    problems.push(`読み込めません: ${name}（${String(error.stderr).match(/^.*Error.*$/m)?.[0] ?? error.message}）`);
  }
}

fs.rmSync(root, { recursive: true, force: true });
for (const problem of problems) console.error(`::error::${problem}`);
if (problems.length > 0) process.exit(1);
console.log(`依存の検査に成功しました（${seen.size}件）`);
```

実行の例である。`@aws-sdk/`はランタイムのものを使い、`@google/genai`は読み込みまで確かめる。

```sh
cd backend
npx serverless package
node ../scripts/verify-package-deps.js .serverless/<サービス名>.zip package.json \
  --provided @aws-sdk/ --load @google/genai
```

巻き上げの状態では、次のように失敗する（依存が`debug`の場合）。

```text
::error::依存がありません: debug（package.jsonが必要とする）
```

`--provided`には、意図してランタイムに任せるものだけを指定する。

### 対象外と限界

- esbuild等でバンドルする構成は、zipに`node_modules`が無い。この突き合わせは使わない。`external`に指定した依存を確かめる
- `package.individually: true`でバンドルしない構成は、zipごとに実行する
- `peerDependencies`は辿らない。必要なものは`--load`で確かめる
- ESM専用で`import()`で読む依存は、`--load`の`require`では正しく確かめられないことがある

## 検証を入れる場所

CIとCDの両方に入れる。
インストールの手順は、CIとCDで同じにする。手順が違うと、配置も変わる。

| 場所 | 役割 |
|---|---|
| CI（PRごと） | マージ前に止める。依存の追加やlockfileの更新で壊れたことを見つける |
| CD（デプロイ直前） | 実際にデプロイするzipを検査する |

CIの例である。マージを止めるには、このjobを必須チェックにする。

```yaml
lambda-package:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v7
      with: { submodules: true }
    - uses: actions/setup-node@v7
      with: { node-version: 24 }
    - run: npm ci
    - run: npx serverless package
      working-directory: backend
    - run: node ../scripts/verify-package-deps.js .serverless/<サービス名>.zip package.json
      working-directory: backend
```

`serverless.yml`が`${aws:accountId}`等を使うと、`serverless package`にAWSの認証が要る。
CIで認証できない場合は、CDの検査で止める。

CDでは、`package`、検査、`deploy --package`の順にする。
検査したzipを、そのままデプロイする。
`deploy-serverless`を使う場合は、`deploy-command`にまとめて書く。
`--stage`を使う場合は、`package`と`deploy`に同じ値を指定する。

```yaml
- uses: bamiyanapp/dev-standards/.github/actions/deploy-serverless@vX.Y.Z
  with:
    working-directory: backend
    workspaces: "true"
    verify-package: "true"
    deploy-command: >-
      npx serverless package &&
      node ../scripts/verify-package-deps.js .serverless/<サービス名>.zip package.json &&
      npx serverless deploy --package .serverless
```

`verify-package: "true"`は、全ハンドラを読み込めることを検査する。
`dependencies`の突き合わせはしないため、上のスクリプトと併用する。
詳細は[`verify-package`の説明](../../ai-ops/automerge/reusable-workflows-reference/reusable-workflows-reference-22.md)を参照する。
