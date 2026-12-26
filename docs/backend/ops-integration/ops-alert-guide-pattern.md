# 運用アラームの日本語通知パターン（`shared/lambda/opsAlertNotifier.js`）

運用アラームの通知を、日本語で、「原因」「影響」「対応」に分けて届けるパターンである。AWSの英語の理由（`Threshold Crossed: …`）も、日本語にする。

[`ops-monitoring-pattern.md`](ops-monitoring-pattern/README.md)の`buildOpsAlertMessage`（簡易な通知）は、そのまま使える。本パターンは、その上に足す任意の部品である。実例は、examinationの`opsAlertGuide.js`・`opsAlertCore.js`（examination#1115）。

## 通知の形

```
【エラー通知】APIの5xx（サーバー側の失敗）
発生: 12/10 16:33（日本時間）
内容: 直近2期間のうち2期間で、値が、しきい値に達しました（しきい値: 1以上）。値（日時は日本時間）: 1（12/10 15:21）、5（12/10 15:16）

■原因
…
■影響
…
■対応
…

アラーム名: app-prod-httpapi-5xx
```

## 共有部品

| 関数 | 役割 |
| --- | --- |
| `formatAlarmGuideMessage(rawMessage, { guideFor })` | SNSのMessageから、上の通知文を作る。ALARM以外は`null` |
| `matchGuideBySuffix(alarmName, guides)` | アラーム名の末尾で、案内を探す。無ければ`null` |
| `translateAlarmReason(reason)` | AWSの理由を、日本語（日本時間）にする。直せない文言は、「AWSの記載（英語）」として添える |
| `formatJst(iso)` | ISO時刻を、日本時間の`MM/DD HH:mm`にする |
| `DEFAULT_GUIDE` | 案内が見つからないときの既定 |

## 参照側が持つもの

アラーム名と案内の表は、プロダクトごとに違う。参照側が、`guideFor`として渡す。

```js
const { formatAlarmGuideMessage, matchGuideBySuffix, DEFAULT_GUIDE } = require("./opsAlertNotifier"); // symlink先

const GUIDES = [
  { suffix: "-httpapi-5xx", title: "APIの5xx", cause: "…", impact: "…", action: "…" },
];

const guideFor = (alarmName) => matchGuideBySuffix(alarmName, GUIDES) ?? DEFAULT_GUIDE;
const text = formatAlarmGuideMessage(record.Sns.Message, { guideFor });
if (text) await push(adminLineUserId, text);
```

- Lambda関数のエラーのように、アラーム名から関数名を取り出して案内を作る場合は、`guideFor`の中で組み立てる
- 案内の文は、日本語で、原因が分かり、次にすることが書ける形にする（[`error-message-catalog-pattern.md`](error-message-catalog-pattern.md)）

## 互換と注意

- 既存の`buildOpsAlertMessage`・`sendOpsAlert`は変えない。使わない参照側への影響はない
- 時刻の変換は、AWSの理由に含まれる`日/月/年 時:分:秒`（UTC）の形式を前提にする。形式が違う理由は、変換せず、そのまま添える
- 理由は、300文字で切り詰める
