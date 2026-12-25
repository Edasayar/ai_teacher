// Zamanlayıcı: dakikada bir ders hatırlatmalarını ve pazartesi veli raporlarını gönderir.
// Sunucu (next start) çalıştığı sürece çalışır; aynı bildirim sent_log sayesinde iki kez gitmez.
import { q } from "./db";
import { todayTR, minutesNowTR, weekdayOf, weekStart, toMinutes } from "./week";
import { sendPush } from "./push";
import { sendMail, layout, escHtml as esc } from "./mail";
import { DEFAULT_PREFS, sendParentReport } from "./notify";
import { SITE_NAME } from "./config";
import type { User } from "./auth";

export const baseUrl = () => (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, "");

async function once(userId: string, kind: string, ref: string) {
  const { rows } = await q("INSERT INTO sent_log (user_id, kind, ref) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1", [userId, kind, ref]);
  return rows.length > 0;
}

async function remind(u: { user_id: string; email: string; name: string }, prefs: typeof DEFAULT_PREFS, title: string, body: string, tag: string) {
  const url = `${baseUrl()}/uygulama`;
  await sendPush(u.user_id, { title, body, url, tag });
  if (prefs.email) {
    await sendMail({ to: u.email, subject: `${SITE_NAME} · ${title}`, text: `${body}\n\n${url}`,
      html: layout(title, `<p style="margin:0 0 16px">${esc(body)}</p><a href="${esc(url)}" style="display:inline-block;background:#c8371e;color:#fff;text-decoration:none;padding:10px 16px;border-radius:9px;font-weight:bold">Uygulamayı aç</a>`,
        `Bu hatırlatmayı Profilim › Bildirimler bölümünden kapatabilirsin.`) });
  }
}

export async function tick(now = new Date()) {
  const today = todayTR(now), mins = minutesNowTR(now), wd = weekdayOf(today);
  const { rows } = await q(
    `SELECT s.user_id, s.slots, u.notify, u.email, u.name FROM schedules s JOIN users u ON u.id = s.user_id WHERE s.slots::text <> '[]'`);
  for (const r of rows as { user_id: string; email: string; name: string; slots: any; notify: any }[]) {
    const slots = (typeof r.slots === "string" ? JSON.parse(r.slots) : r.slots) as { d: number; t: string }[];
    const slot = slots.find((x) => x.d === wd);
    if (!slot) continue;
    const t = toMinutes(slot.t);
    const prefs = { ...DEFAULT_PREFS, ...(typeof r.notify === "string" ? JSON.parse(r.notify) : r.notify || {}) };
    const studied = async () => (await q(
      `SELECT 1 FROM usage WHERE user_id = $1 AND day = $2 AND kind IN ('question','trial','ask','lesson') AND count > 0 LIMIT 1`, [r.user_id, today])).rows.length > 0;
    try {
      if (prefs.lesson && mins >= t - 10 && mins < t + 5 && !(await studied()) && (await once(r.user_id, "lesson", today)))
        await remind(r, prefs, "Dersin 10 dakika sonra", `${r.name.split(" ")[0]}, bugün saat ${slot.t}'da dersin var. Hazır olduğunda uygulamayı aç.`, "ders");
      if (prefs.late && mins >= t + 90 && mins < t + 120 && !(await studied()) && (await once(r.user_id, "late", today)))
        await remind(r, prefs, "Bugünkü dersini kaçırmak üzeresin", "Henüz çalışmadın. Bir soru çözmen ya da bir konu izlemen bugünkü dersi tamamlar; serini ve haftalık ödülünü koru.", "ders");
    } catch (e) { console.error("Hatırlatma gönderilemedi:", e); }
  }
  // Pazartesi 09:00'dan sonra: veliye geçen haftanın özeti
  if (wd === 1 && mins >= 9 * 60) {
    const ws = weekStart(today);
    const { rows: ps } = await q("SELECT id, email, name, trial_used, created_at, role FROM users WHERE parent_weekly AND parent_email IS NOT NULL");
    for (const u of ps) {
      try { if (await once(u.id, "parent", ws)) await sendParentReport({ ...u, isAdmin: false } as User, baseUrl()); }
      catch (e) { console.error("Veli raporu gönderilemedi:", e); }
    }
  }
}

export function startScheduler() {
  const g = globalThis as unknown as { __aioTimer?: NodeJS.Timeout };
  if (g.__aioTimer) return;
  const run = () => tick().catch((e) => console.error("Zamanlayıcı:", e));
  setTimeout(run, 15_000);
  g.__aioTimer = setInterval(run, 60_000);
}
