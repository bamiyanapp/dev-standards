import { describe, expect, it, vi } from "vitest";
import { buildNotificationText, notifyLine } from "../src/lib/line.js";

describe("buildNotificationText", () => {
  it("チャンネル名・タイトル・要約・重要度・視聴推奨度・URLを含む通知文を組み立てる", () => {
    const text = buildNotificationText(
      "テストチャンネル",
      { videoId: "v1", title: "動画タイトル" },
      { summary: ["要点1", "要点2", "要点3"], importance: 4, recommendation: 5 },
    );

    expect(text).toContain("テストチャンネルが新しい動画を公開しました。");
    expect(text).toContain("「動画タイトル」");
    expect(text).toContain("・要点1");
    expect(text).toContain("⭐ 重要度：★★★★☆");
    expect(text).toContain("👀 視聴推奨：★★★★★");
    expect(text).toContain("https://www.youtube.com/watch?v=v1");
  });
});

describe("notifyLine", () => {
  it("送信先・本文・認証ヘッダーを付けてLINEへ送信する", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200 }));

    await notifyLine("通知本文", "test-token", "user-1", { fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.line.me/v2/bot/message/push");
    expect(init.method).toBe("POST");
    expect(init.headers.authorization).toBe("Bearer test-token");
    expect(JSON.parse(init.body)).toEqual({
      to: "user-1",
      messages: [{ type: "text", text: "通知本文" }],
    });
  });

  it("APIが失敗を返したらステータス付きで例外にする", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 401 }));

    await expect(notifyLine("本文", "test-token", "user-1", { fetchImpl })).rejects.toThrow(
      "LINE notify failed: 401",
    );
  });

  it("通信自体が失敗したらその例外をそのまま伝える", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });

    await expect(notifyLine("本文", "test-token", "user-1", { fetchImpl })).rejects.toThrow("network down");
  });
});
