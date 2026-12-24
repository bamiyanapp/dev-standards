// ShareButton.jsxの型定義（dev-standards#1927・#1878）。型定義が無いと、TypeScriptの参照側（tsc -b）では、
// 既定値の無い分割代入のprops（renderModal）が「必須」と推論され、使わないpropsも渡す必要があった。
// reactの型は、importせず、グローバルの`React`名前空間を使う（AppShell.d.tsと同じ理由）。
//
// symlinkの名前が`ShareButton.jsx`と異なる場合は、型定義のsymlinkも、同じ名前の`.d.ts`で置く。

export interface ShareButtonModalProps {
  label: string;
  shareUrl: string;
  copied: boolean;
  onCopy: () => void | Promise<void>;
  onClose: () => void;
}

export interface ShareButtonProps {
  /** トリガーボタン・モーダル見出しの文言（既定は「このページを共有」） */
  label?: string;
  /** トリガーボタンへ追加するクラス名 */
  className?: string;
  /** 共有するURLを返す関数（既定はwindow.location.href） */
  getUrl?: () => string;
  /** モーダルの表示を差し替える関数。渡さなければ、既定のBootstrap風モーダルを表示する */
  renderModal?: (props: ShareButtonModalProps) => React.ReactNode;
}

export default function ShareButton(props: ShareButtonProps): React.JSX.Element;
