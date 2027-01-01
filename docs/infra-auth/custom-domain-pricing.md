# 独自ドメインの取得先と総額の比較

`.com`の取得先を、料金と3年・5年の総額で比べる。確認日は2027-01-01である。
全体の推奨と、判断が要る点は、[独自ドメインとDNSの方針](custom-domain-dns-design.md)にある。

## 取得先の料金（`.com`・1年分）

| 取得先 | 取得（通常） | 取得（特典） | 更新 | 移管 | 税・手数料 | 出典 | 確認日 |
|---|---|---|---|---|---|---|---|
| XServerドメイン | 1,721円 | 初回利用者は0円 | 1,750円 | 1,750円 | 税込。追加費用なし | [料金表](https://www.xdomain.ne.jp/domain/price.php)・[.com](https://www.xdomain.ne.jp/domain/detail/com.php) | 2027-01-01 |
| お名前.com | 未確認 | 1円（1人1個） | 1,408円 | 1,012円 | 税込。別に調整費27.25% | [.com](https://www.onamae.com/service/domain/com/)・[調整費](https://www.onamae.com/news/article/11750/) | 2027-01-01 |
| Cloudflare Registrar | 未確認 | なし（原価販売） | 未確認（参考 $11.17） | 未確認 | 日本の消費税は未確認 | [原価販売](https://developers.cloudflare.com/registrar/)・[参考値（非公式）](https://cfdomainpricing.com/) | 2027-01-01 |
| Spaceship | 未確認 | 未確認 | 未確認 | 未確認 | 未確認 | [料金ページ](https://www.spaceship.com/domain-search/pricing/)（取得を拒否された） | 2027-01-01 |
| Porkbun | $11.81 | クーポンで1ドル引き | $11.81 | $11.81 | 日本の消費税は未確認 | [料金API](https://api.porkbun.com/api/json/v3/pricing/get) | 2027-01-01 |

- お名前.comの調整費は、2027-01-04の12:00から27.25%になる。料率は、随時変わる。
- お名前.comの更新料は、保有数が5個未満の場合の額である。特典の2個目以降は750円である。
- XServerの公式トップには、`.com`の近くに「キャンペーン中」の表示がある。更新の1,750円が続く価格かは、未確認である。
- Cloudflareの公式の金額は、ログイン後の購入画面で確かめる。
- `.com`の卸値は、2026-11-01に$10.97へ上がった（[Verisignの発表](https://investor.verisign.com/news-releases/news-release-details/verisign-reports-first-quarter-2026-results)）。

## 3年・5年の総額

前提は、次のとおりである。

- 総額は「取得1回＋更新（年数−1）回」である。移管はしない
- 為替は1ドル162.6円とする（[2026-12-31のレート](https://api.frankfurter.app/latest?from=USD&to=JPY)）
- カード会社の手数料と、海外の事業者にかかる消費税は含めない（未確認）
- 今後の値上げは含めない。XServerの額は税込、お名前.comは調整費27.25%を加える
- 特典は、初年度だけに適用する。通常の総額とは分ける

| 取得先 | 3年（通常） | 5年（通常） | 3年（特典） | 5年（特典） |
|---|---|---|---|---|
| XServerドメイン | 5,221円 | 8,721円 | 3,500円 | 7,000円 |
| Cloudflare Registrar（参考値） | 5,449円 | 9,081円 | なし | なし |
| Porkbun | 5,761円 | 9,602円 | 5,598円 | 9,439円 |
| お名前.com | 未確認（更新分だけで3,583円） | 未確認（更新分だけで7,167円） | 約3,585円 | 約7,168円 |
| Spaceship | 未確認 | 未確認 | 未確認 | 未確認 |

通常価格で総額を出せた中の最安は、XServerドメインである。
ドル建ての2社は、円高になると下がる。
1ドルが約155円より円高なら、Cloudflare（参考値）がXServerを下回る。

**取得先の推奨は、Cloudflare Registrarである。**
DNSと同じ画面で管理でき、DNSSECの登録が自動になるためである。
原価販売なので、お名前.comのような変動する上乗せもない。
費用だけなら、XServerが安い。
5年の差は約360円、初回特典を使える場合は約2,100円である。
ただし、Cloudflare Registrarは、[ネームサーバーを他社へ変えられない](https://developers.cloudflare.com/registrar/get-started/register-domain/)。
円建てで最安を優先する場合は、XServerを選ぶ。
