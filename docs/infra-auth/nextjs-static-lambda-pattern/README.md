# Next.js静的サイト + GitHub Pages + Lambda（ログイン不要構成）パターン

ログインを必要としない小規模なWebプロダクト（不特定多数への公開・大規模スケールは想定しない）を対象とする。[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)（S3 + CloudFront + Cognito構成）よりも軽量に構築するための構成である。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：全体構成](nextjs-static-lambda-pattern-01.md)
- [2 / 4：なぜこの構成か](nextjs-static-lambda-pattern-02.md)
- [3 / 4：E2Eテスト・カバレッジ](nextjs-static-lambda-pattern-03.md)
- [4 / 4：必要なGitHub Secrets / Variablesの例](nextjs-static-lambda-pattern-04.md)
