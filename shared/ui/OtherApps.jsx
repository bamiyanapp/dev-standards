// 「他のアプリもどうぞ」の共通表示（dev-standards#1977）。
// アプリ一覧の単一ソースはdev-standardsのsite/apps.jsonで、ハブページ
// （https://bamiyanapp.github.io/dev-standards/）に公開されている。
// symlink共有では兄弟ファイルを相対importできないため、一覧はpropsで受け取る。
// appsを渡さない場合は、ハブページへのリンクだけを出す。
//
// apps: [{ id, name, description, url, loginRequired }]（site/apps.jsonと同じ形）
// currentAppId: 自分自身のid。一覧から除外する
// hubUrl: ハブページのURL
// label: 見出しの文言
export const OTHER_APPS_HUB_URL = "https://bamiyanapp.github.io/dev-standards/";

export default function OtherApps({ apps = [], currentAppId, hubUrl = OTHER_APPS_HUB_URL, label = "他のアプリもどうぞ" }) {
  const others = apps.filter((app) => app && app.id !== currentAppId && app.url);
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
      <a href={hubUrl} className="link-secondary small">
        アプリ一覧を見る →
      </a>
    </nav>
  );
}
