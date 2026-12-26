# E2Eテストのカバレッジ収集パターン（monocart-reporter）

この仕組みは「Playwright側でその形式のファイルを実際に出力する」構成が各プロダクトで組まれていることが前提である。単に`enable_e2e_test: true`にしただけでは何も出力されない。「coverage/coverage-summary.json が見つからないため、カバレッジ表示をスキップします」というメッセージだけがJob Summaryに残る。この状態ではE2Eカバレッジが恒常的に算出できない（複数プロダクトで同じ症状が確認されている）。本ドキュメントは、この出力を実際に行うための具体的な設定手順を示す。

本文は長さのため、見出し単位で5件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 5：全体像](e2e-coverage-pattern-01.md)
- [2 / 5：失敗の概要（Job Summary・PRコメント）](e2e-coverage-pattern-02.md)
- [3 / 5：4. E2Eスペックファイルでカバレッジ収集fixtureを使う](e2e-coverage-pattern-03.md)
- [4 / 5：モバイルviewportでの実行](e2e-coverage-pattern-04.md)
- [5 / 5：モックE2Eの本番への誤接続遮断（blockHosts）](e2e-coverage-pattern-05.md)
