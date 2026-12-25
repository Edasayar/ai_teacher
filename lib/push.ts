// Tarayıcı bildirimleri (Web Push). Anahtarlar .env.local'da yoksa ilk çalıştırmada üretilip veritabanında saklanır.
import { q } from "./db";

type Keys = { publicKey: string; privateKey: string };
const wp = async () => { const m: any = await import("web-push"); return (m.default || m) as typeof import("web-push"); };
let cached: Keys | null = null;

export async function vapidKeys(): Promise<Keys> {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  if (cached) return cached;
  const { rows } = await q("SELECT value FROM app_meta WHERE key = 'vapid'");
  if (rows[0]) return (cached = JSON.parse(rows[0].value));
  const webpush = await wp();
  const k = webpush.generateVAPIDKeys();
  await q("INSERT INTO app_meta (key, value) VALUES ('vapid', $1) ON CONFLICT (key) DO NOTHING", [JSON.stringify(k)]);
  const { rows: again } = await q("SELECT value FROM app_meta WHERE key = 'vapid'");
  return (cached = JSON.parse(again[0].value));
}

export async function saveSubscription(userId: string, sub: any): Promise<string | null> {
  const endpoint = String(sub?.endpoint || ""), p256dh = String(sub?.keys?.p256dh || ""), auth = String(sub?.keys?.auth || "");
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) return "Bildirim aboneliği okunamadı.";
  await q(`INSERT INTO push_subs (endpoint, user_id, keys) VALUES ($1, $2, $3)
           ON CONFLICT (endpoint) DO UPDATE SET user_id = $2, keys = $3`, [endpoint, userId, JSON.stringify({ p256dh, auth })]);
  return null;
}

export async function removeSubscription(userId: string, endpoint?: string) {
  if (endpoint) await q("DELETE FROM push_subs WHERE user_id = $1 AND endpoint = $2", [userId, endpoint]);
  else await q("DELETE FROM push_subs WHERE user_id = $1", [userId]);
}

export async function pushCount(userId: string) {
  const { rows } = await q("SELECT COUNT(*) AS n FROM push_subs WHERE user_id = $1", [userId]);
  return Number(rows[0]?.n || 0);
}

/** Öğrencinin bütün cihazlarına bildirim gönderir; geçersizleşen abonelikleri siler. */
export async function sendPush(userId: string, msg: { title: string; body: string; url?: string; tag?: string }): Promise<{ sent: number; failed: number }> {
  const { rows } = await q("SELECT endpoint, keys FROM push_subs WHERE user_id = $1", [userId]);
  if (!rows.length) return { sent: 0, failed: 0 };
  const webpush = await wp();
  const k = await vapidKeys();
  const subject = process.env.VAPID_SUBJECT || (process.env.MAIL_FROM?.match(/[\w.+-]+@[\w.-]+/)?.[0] ? `mailto:${process.env.MAIL_FROM.match(/[\w.+-]+@[\w.-]+/)![0]}` : "mailto:destek@example.com");
  let n = 0, failed = 0;
  for (const r of rows) {
    const keys = typeof r.keys === "string" ? JSON.parse(r.keys) : r.keys;
    try {
      await webpush.sendNotification({ endpoint: r.endpoint, keys }, JSON.stringify(msg), { vapidDetails: { subject, publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 3600 });
      n++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await q("DELETE FROM push_subs WHERE endpoint = $1", [r.endpoint]);
      else { failed++; console.error("Bildirim gönderilemedi:", e?.statusCode || e?.message || e); }
    }
  }
  return { sent: n, failed };
}
