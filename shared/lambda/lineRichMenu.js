"use strict";

// LINEリッチメニューの登録helper（dev-standards#1832 候補18）。
// examination（infra/bot-stack/scripts/line-rich-menu.js）とmachiasobi（bot/richmenu.js）の
// 2実装を共通化したもの。資料: docs/backend/ops-integration/line-rich-menu-pattern.md
//
// 何度実行しても同じ結果になる（冪等）: 同名の古いメニューを置き換え、全員の既定にする。
// 順序が要点で、先に新しいメニューを作って画像を上げ、既定に設定してから古いものを消す。
// 途中で失敗しても、既定メニューが消えた状態にはならない。
//
// opsAlertNotifier.jsと同じくnpmパッケージをrequireしない。fetchは注入可能で、
// トークン・画像・ボタンの文言やURL（プロダクト固有の値）は呼び出し側が渡す。
// トークンをログやエラー本文へ含めないこと（エラーは工程名とHTTPステータスのみ）。

const API_BASE = "https://api.line.me/v2/bot";
const API_DATA_BASE = "https://api-data.line.me/v2/bot";
// LINEの推奨サイズ（横長・高さ半分）。画像も同じ寸法で用意する
const DEFAULT_SIZE = { width: 2500, height: 843 };

// ボタンを横一列に均等配置した、リッチメニュー作成リクエストの本文を組み立てる。
// 端数は最後のボタンへ足し、隙間なく全幅を埋める。
// buttons: LINEのactionオブジェクトの配列（例: {type:"uri",label,uri} / {type:"message",label,text}）。
// 画像の並びと左から同じ順にすること。
function buildRichMenu({ name, chatBarText = "メニュー", buttons, size = DEFAULT_SIZE, selected = true }) {
  if (!name) throw new TypeError("buildRichMenu: name（メニュー名）が未指定です");
  if (!Array.isArray(buttons) || buttons.length === 0) {
    throw new TypeError("buildRichMenu: buttonsは1件以上の配列で指定してください");
  }
  const width = Math.floor(size.width / buttons.length);
  return {
    size,
    selected,
    name,
    chatBarText,
    areas: buttons.map((action, i) => ({
      bounds: {
        x: i * width,
        y: 0,
        width: i === buttons.length - 1 ? size.width - i * width : width,
        height: size.height,
      },
      action,
    })),
  };
}

// 置き換えで削除する、同名の古いメニューのID（新しいメニュー自身は除く）
function staleRichMenuIds(menus, name, keepId) {
  return (menus || []).filter((m) => m.name === name && m.richMenuId !== keepId).map((m) => m.richMenuId);
}

// リッチメニューを登録し、全員の既定にする。同名の古いメニューは最後に削除する。
// options:
//   token: チャネルアクセストークン（呼び出し側が環境変数等から渡す。ここでは保持しない）
//   name / chatBarText / buttons / size: buildRichMenuと同じ
//   image: 画像データ（Buffer等。sizeと同じ寸法のPNG/JPEG）
//   imageContentType: 既定 "image/png"
//   fetchImpl: fetch互換関数（既定: グローバルfetch。テスト用に差し替え可能）
// 戻り値: { richMenuId, removed }（removedは削除した古いメニューのID配列）
async function registerRichMenu({ token, name, chatBarText, buttons, size, image, imageContentType = "image/png", fetchImpl = fetch }) {
  if (!token) throw new TypeError("registerRichMenu: tokenが未指定です");
  if (!image) throw new TypeError("registerRichMenu: imageが未指定です");
  const menu = buildRichMenu({ name, chatBarText, buttons, size });

  async function call(step, url, { method = "GET", json, body, contentType } = {}) {
    const headers = { Authorization: `Bearer ${token}` };
    if (json !== undefined) headers["Content-Type"] = "application/json";
    if (contentType) headers["Content-Type"] = contentType;
    const res = await fetchImpl(url, { method, headers, body: json !== undefined ? JSON.stringify(json) : body });
    const text = await res.text();
    if (!res.ok) throw new Error(`リッチメニューの${step}に失敗しました: HTTP ${res.status} ${text}`);
    return text ? JSON.parse(text) : {};
  }

  const { richmenus } = await call("一覧取得", `${API_BASE}/richmenu/list`);
  const { richMenuId } = await call("作成", `${API_BASE}/richmenu`, { method: "POST", json: menu });
  await call("画像アップロード", `${API_DATA_BASE}/richmenu/${richMenuId}/content`, {
    method: "POST",
    body: image,
    contentType: imageContentType,
  });
  await call("既定設定", `${API_BASE}/user/all/richmenu/${richMenuId}`, { method: "POST" });
  const removed = staleRichMenuIds(richmenus, name, richMenuId);
  for (const id of removed) {
    await call("古いメニューの削除", `${API_BASE}/richmenu/${id}`, { method: "DELETE" });
  }
  return { richMenuId, removed };
}

module.exports = { buildRichMenu, staleRichMenuIds, registerRichMenu, DEFAULT_SIZE };
