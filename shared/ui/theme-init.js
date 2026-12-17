// 描画前に、保存済みのテーマ（ライト・ダーク・システム）を<html>へ反映する（ちらつき防止）。
// CSP（script-src 'self'）でインラインスクリプトを禁止するため、外部ファイルとして
// <head>内の通常スクリプトで同期実行する（issue #1843）。
// 使い方: sync-manifest.local.jsonで公開ディレクトリ（frontend/public/等）へsymlinkし、
// index.htmlの<head>で <script src="/theme-init.js"></script> と読み込む。
// 設定画面を持たないプロダクトは、localStorageに値が無いため「システム」として動く。
(function () {
  try {
    var media = window.matchMedia("(prefers-color-scheme: dark)");
    var apply = function () {
      var theme = "system";
      try {
        theme = localStorage.getItem("theme") || "system";
      } catch {
        // localStorageが使えない環境では「システム」として扱う
      }
      var isDark = theme === "dark" || (theme !== "light" && media.matches);
      document.documentElement.setAttribute("data-bs-theme", isDark ? "dark" : "light");
    };
    apply();
    // 「システム」の間は、OSの配色変更にも追従する（保存値がライト・ダークならapply側で無視される）
    if (media.addEventListener) media.addEventListener("change", apply);
  } catch {
    // matchMediaが使えない環境では、既定（ライト）のままにする
  }
})();
