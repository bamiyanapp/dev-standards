"use strict";

// アプリ側で捕まえたシステムエラーを、管理者へ知らせる共有ロジック
// （machiasobi backend/src/admin-alert.js・bot/admin-alert.js の複製を一般化。issue #1832 候補17）。
// CloudWatch Alarm 経由の運用監視（opsAlertNotifier.js）とは別で、こちらは
// アプリ自身が例外を捕まえた時点で呼ぶ。通知先は実行時のDBにだけ保存し、
// リポジトリには置かない。通知の失敗や通知先の未登録で、本来の処理は止めない。
// 本文には種別・場所・時刻だけを載せ、エラー本文や個人情報は載せない。
//
// このファイル自体は npm パッケージを require しない（symlink 共有時の
// node_modules 解決回避。opsAlertNotifier.js と同方針）。LINE push と
// メール送信の実体は、参照側から注入する。

const DEFAULT_GAP_SEC = 600; // 同じ種別・場所は、10分に1回まで

const CHANNELS = new Set(["line", "email", "both"]);

const jst = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(5, 16).replace("T", " ");

// repo: { getAdminTarget() → LINEのユーザーID | null,
//         claimAlert(key, nowSec, gapSec) → 送ってよいか（同じ key の間隔制限を原子的に取る）,
//         getAlertSettings() → { channel, email } | null }
//       settings が無い・不正なときは、従来どおり LINE だけ
// push: async (to, text)。mailer: { send(address, subject, text) }
// appName: メール件名に入れるアプリ名。gapSec: 同じ種別・場所の最小間隔（秒）
// 戻り値の関数は、1経路でも送れたら true。経路ごとの失敗は他の経路に影響しない
function createAdminNotifier({ repo, push, mailer, appName = "app", gapSec = DEFAULT_GAP_SEC, now = Date.now }) {
  const sendEach = async (jobs) => {
    let sent = false;
    for (const job of jobs) {
      try {
        await job();
        sent = true;
      } catch (e) {
        console.error("admin alert channel failed", e && e.message);
      }
    }
    return sent;
  };
  // 送り先（LINEのユーザーID・メールアドレス）を決める。設定が無い・不正なら、従来どおりLINEだけ
  const targetsOf = async () => {
    const st = (repo.getAlertSettings && (await repo.getAlertSettings())) || {};
    const channel = CHANNELS.has(st.channel) ? st.channel : "line";
    return {
      to: channel !== "email" && push ? await repo.getAdminTarget() : null,
      mail: channel !== "line" && mailer && st.email ? st.email : null,
    };
  };
  return async (kind, where) => {
    try {
      if (!repo) return false;
      const { to, mail } = await targetsOf();
      if (!to && !mail) return false;
      const nowMs = now();
      if (!(await repo.claimAlert(`${kind}|${where}`, Math.floor(nowMs / 1000), gapSec))) return false;
      const body = `種別: ${kind}\n場所: ${where}\n時刻: ${jst(nowMs)}（日本時間）`;
      const jobs = [];
      if (to) jobs.push(() => push(to, `⚠️ システムエラー\n${body}`));
      if (mail) jobs.push(() => mailer.send(mail, `[${appName}] システムエラー`, `システムエラー\n${body}`));
      return await sendEach(jobs);
    } catch (e) {
      console.error("admin alert failed", e && e.message);
      return false;
    }
  };
}

module.exports = { createAdminNotifier, CHANNELS, DEFAULT_GAP_SEC };
