# CloudFront配信のセキュリティヘッダー標準

標準構成（S3 + CloudFront、[`standard-tech-stack.md`](../../../intro/standard-tech-stack/README.md)）で配信する参照側は、セキュリティヘッダーを付ける。他の文書には、`Content-Security-Policy`・`ResponseHeadersPolicy`・`Strict-Transport-Security`の記載が無かった。issue #1407で追加した。

本文は長さのため、見出し単位で3件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 3：付与するヘッダーの標準セット](security-headers-pattern-01.md)
- [2 / 3：デプロイ後に、本番のヘッダーを実測する](security-headers-pattern-02.md)
- [3 / 3：参照側の現状](security-headers-pattern-03.md)
