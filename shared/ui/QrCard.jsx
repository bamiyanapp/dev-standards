import { QRCodeSVG } from "qrcode.react";
import { useCopyToClipboard } from "./useCopyToClipboard.js";

// QRコードとURLとコピーを、1枚のカードにまとめる（dev-standards#2261）。
// 利用側は、依存としてqrcode.reactをpackage.jsonへ追加する必要がある。

export default function QrCard({ url, title = "QRコード", size = 192 }) {
  const { copy, message } = useCopyToClipboard();
  return (
    <div className="qr-card">
      <p>{title}</p>
      <QRCodeSVG value={url} size={size} />
      <p className="qr-card-url">{url}</p>
      <button type="button" onClick={() => copy(url)}>
        URLをコピー
      </button>
      {message ? <p role="status">{message}</p> : null}
    </div>
  );
}
