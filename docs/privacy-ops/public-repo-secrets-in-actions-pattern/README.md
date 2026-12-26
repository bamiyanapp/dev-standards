# 公開リポジトリのGitHub Actionsで秘密情報を露出させないパターン

**前提**: [`public-repo-no-pii-pattern.md`](../public-repo-no-pii-pattern.md)と同じく、bamiyanapp配下のリポジトリは基本的に公開（Public）である。GitHub Actionsの実行履歴（ログ・Job Summary含む）は、公開リポジトリでは**未ログインの第三者でも閲覧できる**。同文書が「個人情報」を対象にしているのに対し、本書は「秘密情報・認証情報（トークン・パスワード・APIキー等）」を対象にする。

本文は長さのため、見出し単位で3件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 3：原則: Job Summary・ログは公開リポジトリでは公開ページである](public-repo-secrets-in-actions-pattern-01.md)
- [2 / 3：外部 API を呼ぶスクリプトのログの書き方](public-repo-secrets-in-actions-pattern-02.md)
- [3 / 3：チェックリスト](public-repo-secrets-in-actions-pattern-03.md)
