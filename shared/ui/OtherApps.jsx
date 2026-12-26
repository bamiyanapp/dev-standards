// 「他のアプリもどうぞ」の共通表示（dev-standards#1977）。
// アプリ一覧の単一ソースはdev-standardsのsite/apps.jsonで、ハブページ
// （https://bamiyanapp.github.io/dev-standards/）に公開されている。
// symlink共有では兄弟ファイルを相対importできないため、一覧はpropsで受け取る。
// appsを渡さない場合は、ハブページへのリンクだけを出す。
//
// apps: [{ id, name, description, url, loginRequired, category }]（site/apps.jsonと同じ形）
// currentAppId: 自分自身のid。一覧から除外する。appsにcategoryがあれば、用途を引く
// category: 用途のid（play・life・study・tech）。指定すると、絞り込み済みハブへ飛ぶ
// categoryLabel: 用途の表示名。リンク文言に使う
// tech: 技術のid。指定すると、技術で絞り込んだハブへ飛ぶ
// hubUrl: ハブページのURL
// label: 見出しの文言
//
// ハブのURLの形は、公開の約束である（docs/frontend/hub-page-url-contract.md）。
// 用途だけのときは旧形（#play）を、技術を含むときは新形（#c=all&t=react）を使う。
export const OTHER_APPS_HUB_URL = "https://bamiyanapp.github.io/dev-standards/";

export function hubLinkUrl({ hubUrl = OTHER_APPS_HUB_URL, category, tech } = {}) {
  const base = hubUrl.split("#")[0];
  if (tech) return `${base}#c=${category || "all"}&t=${tech}`;
  if (category) return `${base}#${category}`;
  return base;
}

export default function OtherApps({
  apps = [],
  currentAppId,
  category,
  categoryLabel,
  tech,
  hubUrl = OTHER_APPS_HUB_URL,
  label = "他のアプリもどうぞ",
}) {
  const ownCategory = category || apps.find((app) => app && app.id === currentAppId)?.category;
  const others = apps
    .filter((app) => app && app.id !== currentAppId && app.url)
    .sort((a, b) => Number(b.category === ownCategory) - Number(a.category === ownCategory));
  const hubLink = hubLinkUrl({ hubUrl, category: ownCategory, tech });
  const hubLabel = categoryLabel ? `${categoryLabel}のアプリ一覧を見る →` : "アプリ一覧を見る →";
  return (
    <nav aria-label={label} className="container py-3" style={{ maxWidth: "42rem" }}>
      <h2 className="h6">{label}</h2>
      {others.length > 0 && (
        <ul className="list-unstyled mb-2">
          {others.map((app) => (
            <li key={app.id} className="mb-1">
              <a href={app.url}>
                {app.loginRequired ? "🔒 " : ""}
                {app.name}
              </a>
              {app.description && <span className="text-body-secondary small">（{app.description}）</span>}
            </li>
          ))}
        </ul>
      )}
      <a href={hubLink} className="link-secondary small">
        {hubLabel}
      </a>
    </nav>
  );
}
