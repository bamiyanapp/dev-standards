# 単一パッケージReactアプリ構成（Vite + TypeScript + Bootstrap、client-only-vite-spa-pattern）（5 / 5）

## npm workspacesでバックエンドと組み合わせる場合

独自バックエンドAPI（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)「3. バックエンドAPI」参照）が必要な場合を考える。`frontend/`を単独パッケージではなくnpm workspacesの一部として構成する。

- ルートpackage.jsonへ`workspaces: ["frontend", "backend"]`を追加する。ルート直下の`package-lock.json`1本で両ワークスペースの依存を一括管理する
- `reusable-ci.yml`・`reusable-cd.yml`は`packages`入力ではなく`workspaces: true`入力を使う。`frontend_dir`/`backend_dir`が既定の`frontend`/`backend`のままなら追加指定は不要である。詳細は[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照
- `.nvmrc`でNode.jsバージョンをバックエンドのLambdaランタイムと統一する（frontend・backend・CI・CDの4箇所すべてで同じバージョンを指定する）
- ディレクトリ構成: `views/`＝画面単位のコンポーネント、`components/`＝画面内で再利用する部品、`hooks/`＝状態・副作用ロジック、`utils/`＝純関数。テストは実装と同じディレクトリに`*.test.tsx`/`*.test.ts`を併置する
- **E2Eテスト（Playwright）はモックを作らず、実際にデプロイ済みのバックエンドAPIへ直結して実行する**。外部要因（バックエンドのコールドスタート等）に起因する既知のflakyへの対応は[`serverless-spa-pattern.md`](../../infra-auth/serverless-spa-pattern/README.md)「CI/CD連携」参照
- バックエンドAPI自体の構成（OSLS/AWS SAM・API Gateway・DynamoDB等）は対象外とする。詳細は[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)「3. バックエンドAPI」の該当パターンを参照する


## 新規プロジェクトでの始め方

1. [`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)の手順1（dev-standards取り込み）を実施する
2. Viteで`npm create vite@latest frontend -- --template react-ts`を実行する。共有プリセット（[`vite-spa-shared-presets.md`](../vite-spa-shared-presets.md)）で`tsconfig`・`vite.config.ts`・`.oxlintrc.json`を整える。ESLintを使う場合は、上記の`eslint.config.js`を整える。バックエンドと組み合わせる場合は上記「npm workspacesでバックエンドと組み合わせる場合」に沿ってworkspaces構成にする
3. `vitest`・`@testing-library/react`・`@testing-library/jest-dom`を導入する。`@testing-library/user-event`・`@vitest/coverage-v8`・`jsdom`も導入する。上記のテスト戦略に沿ってセットアップする
4. 状態管理が必要なら`zustand`を導入し、上記のstore設計パターンに沿う
5. 上記の「CI/CDの構成例」に沿って`.github/workflows/ci.yml`・`cd.yml`を用意する。ホスティングは[`static-hosting-pattern.md`](../../infra-auth/static-hosting-pattern.md)に沿ってS3 + CloudFrontを構築する
6. PWA対応・共有UIコンポーネントが必要になったら「PWA・共有UIコンポーネント導入時の注意点」を参照する
