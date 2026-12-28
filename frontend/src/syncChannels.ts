// ログイン成功時に取得済みのチャンネル一覧をbackendへ同期する（POST /channels）。
// backend側はアクセストークンから取得したメールアドレスをキーに、そのユーザー
// 自身の行として永続化し、discover Lambda（新着検知）がそこから処理する。
// ベストエフォートで行い、失敗してもログイン自体は失敗させない（呼び出し側で
// try/catchし、エラーはコンソールへログ出力する程度に留める）。

import type { SubscribedChannel } from "./youtubeApi";

export async function syncChannels(
  channels: SubscribedChannel[],
  accessToken: string,
  apiBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  // 空・重複したchannelIdはbackendへ送らない（同じ行を何度も書かないため）。
  // 前後の空白は取り除き、最初に現れたものを残す
  const seen = new Set<string>();
  const uniqueChannels = [];
  for (const channel of channels) {
    const channelId = channel.channelId.trim();
    if (!channelId || seen.has(channelId)) continue;
    seen.add(channelId);
    uniqueChannels.push({ channelId, name: channel.title.trim(), enabled: true });
  }
  const body = { channels: uniqueChannels };

  let baseUrl = apiBaseUrl.trim();
  while (baseUrl.endsWith("/")) baseUrl = baseUrl.slice(0, -1);
  const res = await fetchImpl(`${baseUrl}/channels`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`チャンネル一覧の同期に失敗しました: HTTP ${res.status}`);
  }
}
