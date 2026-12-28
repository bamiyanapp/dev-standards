// チャンネルの動画一覧画面でのタグ絞り込み用に、複数動画のタグをまとめて
// 自社バックエンドAPI（GET /videos?ids=...）から取得する。videoDetail.tsと同様、
// 読み取り専用の公開エンドポイントのため認証は不要。

interface VideosByIdsResponse {
  videos: Array<{ videoId: string; tags?: string[] }>;
}

// videoIdをキーとしたタグ一覧のマップを返す。未登録・タグ無しの動画は空配列になる。
export async function fetchVideoTags(
  videoIds: string[],
  apiBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Map<string, string[]>> {
  // 空文字・空白だけ・重複したIDは、APIへ送る前に除く。
  const ids = [...new Set(videoIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) {
    return new Map();
  }
  const params = new URLSearchParams({ ids: ids.join(",") });
  const res = await fetchImpl(`${apiBaseUrl.replace(/\/$/, "")}/videos?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`動画タグの取得に失敗しました: HTTP ${res.status}`);
  }
  const data: VideosByIdsResponse = await res.json();
  const map = new Map<string, string[]>();
  // 応答の形が崩れていても画面を落とさず、使える項目だけを拾う。
  const videos = Array.isArray(data?.videos) ? data.videos : [];
  for (const video of videos) {
    if (!video || typeof video.videoId !== "string" || !video.videoId) continue;
    const tags = Array.isArray(video.tags)
      ? video.tags.filter((tag): tag is string => typeof tag === "string")
      : [];
    map.set(video.videoId, tags);
  }
  return map;
}
