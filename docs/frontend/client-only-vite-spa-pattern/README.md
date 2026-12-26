# 単一パッケージReactアプリ構成（Vite + TypeScript + Bootstrap、client-only-vite-spa-pattern）

dev-standards標準のフロントエンド構成である（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)「1. フロントエンド」参照）。単一`frontend/`パッケージ（React 19 + Vite + TypeScript + Bootstrap 5.3）で、ログイン・バックエンドAPIの要否を問わず全プロダクトに適用する。

本文は長さのため、見出し単位で5件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 5：アーキテクチャ](client-only-vite-spa-pattern-01.md)
- [2 / 5：状態管理パターン（Zustand）](client-only-vite-spa-pattern-02.md)
- [3 / 5：カバレッジ閾値運用](client-only-vite-spa-pattern-03.md)
- [4 / 5：lint](client-only-vite-spa-pattern-04.md)
- [5 / 5：npm workspacesでバックエンドと組み合わせる場合](client-only-vite-spa-pattern-05.md)
