// UpdateNotifier.jsxから分離した純粋関数（#1709）。
// コンポーネントのファイルからコンポーネントでない関数をexportすると、
// 参照側のreact/only-export-components（警告を失敗扱いにする構成）で
// lintが落ちるため、判定ロジックだけをこのファイルに置く
// （docs/ci-cd/test-quality/code-quality-conventions/README.md参照）。
// symlink共有では兄弟ファイルを相対importできないため、参照側は
// UpdateNotifier.jsxと同じディレクトリへこのファイルもsymlinkすること
// （docs/frontend/service-worker-update-pattern.md参照）。

// index.htmlが参照するスクリプト名の一覧を取り出す（#1709）。
// 属性の引用符は単一引用符の場合もあるため、両方を受ける
export function extractScriptSrcs(html) {
  return [...html.matchAll(/<script[^>]+src=(?:"([^"]+)"|'([^']+)')/g)]
    .map((m) => m[1] ?? m[2])
    .sort();
}

// 実行中のscript要素のsrcは、相対パス（assets/index-abc.js）で書かれている
// 場合がある。index.html側の表記（/assets/index-abc.js）とそのまま比べると、
// 同じ版でも「新しい」と誤検知してバナーが出続ける。パス部分だけへそろえる
export function normalizeScriptSrc(src) {
  try {
    return new URL(src, "https://example.invalid/").pathname;
  } catch {
    return src;
  }
}

export function hasNewVersion(currentSrcs, fetchedHtml) {
  const fetched = extractScriptSrcs(fetchedHtml).map(normalizeScriptSrc).sort();
  const current = [...currentSrcs].map(normalizeScriptSrc).sort();
  return fetched.length > 0 && JSON.stringify(fetched) !== JSON.stringify(current);
}
