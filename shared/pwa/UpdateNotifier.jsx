"use client";

import { useEffect, useState } from "react";

// Service Worker導入後、PWAとしてホーム画面に追加した状態では新しいバージョンに
// 切り替わったことに気づきにくく、キャッシュされた古い画面が表示され続けている
// ように見えてしまい、ホーム画面からの削除・再追加が必要になりがちだった。
// ページ読み込み時点で既にService Workerの制御下にあった場合のみ（＝初回
// インストールではなく既存バージョンからの切り替わりの場合のみ）controllerchange
// イベントを「更新」とみなし、再読み込みを促すバナーを表示する。入力中のフォーム等を
// 妨げないよう、自動的な強制リロードはしない。詳細な経緯・キャッシュ戦略の全体像は
// docs/service-worker-update-pattern.mdを参照。
//
// クラス名はBootstrap 5.3向け（docs/standard-tech-stack.mdの標準構成、issue #289）。
// daisyUI構成のプロダクト（examination等）はこのファイルをsymlink共有せず、個別コピーで
// daisyUIのクラス名に置き換えて管理する（docs/service-worker-update-pattern.md参照）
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

export default function UpdateNotifier({ indexUrl, pollIntervalMs = 5 * 60 * 1000 } = {}) {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const hadControllerAtLoad = Boolean(navigator.serviceWorker.controller);

    function handleControllerChange() {
      if (hadControllerAtLoad) {
        setUpdateAvailable(true);
      }
    }

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    // sw.jsが変わらないデプロイではcontrollerchangeが起きないため、index.htmlが
    // 参照するハッシュ付きスクリプト名の変化でも更新を検知する（#1709）。
    // バックグラウンドから戻ったとき（visibilitychange）にも確認する
    const currentSrcs = [...document.querySelectorAll("script[src]")].map((el) => el.getAttribute("src"));
    let cancelled = false;
    async function checkForNewVersion() {
      try {
        const res = await fetch(indexUrl || window.location.pathname, { cache: "no-store" });
        if (!cancelled && res.ok && hasNewVersion(currentSrcs, await res.text())) {
          setUpdateAvailable(true);
        }
      } catch {
        // オフライン等では次回に回す
      }
    }
    const timer = setInterval(checkForNewVersion, pollIntervalMs);
    function handleVisibility() {
      if (document.visibilityState === "visible") checkForNewVersion();
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    };
  }, [indexUrl, pollIntervalMs]);

  if (!updateAvailable) return null;

  return (
    <div className="position-fixed bottom-0 start-50 translate-middle-x mb-3" style={{ zIndex: 1080 }}>
      <div className="alert alert-info d-flex align-items-center gap-2 shadow mb-0" role="alert">
        <span>新しいバージョンがあります</span>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => window.location.reload()}>
          更新する
        </button>
      </div>
    </div>
  );
}
