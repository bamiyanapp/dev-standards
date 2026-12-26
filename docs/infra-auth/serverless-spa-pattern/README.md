# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン

専用のバックエンドAPI・リアルタイム双方向通信（WebSocket等）が必要な、ログイン不要の小規模〜中規模プロダクト向けの構成。karuta（[bamiyanapp/karuta](https://github.com/bamiyanapp/karuta)）から、プロダクト固有の業務ロジックを除いた、他プロダクトでも再利用できるアーキテクチャ・設定パターンを切り出したもの。

本文は長さのため、見出し単位で5件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 5：全体構成](serverless-spa-pattern-01.md)
- [2 / 5：フロントエンド（frontend/）](serverless-spa-pattern-02.md)
- [3 / 5：3件目](serverless-spa-pattern-03.md)
- [4 / 5：デプロイ](serverless-spa-pattern-04.md)
- [5 / 5：CI/CD連携（reusable-ci.yml）](serverless-spa-pattern-05.md)
