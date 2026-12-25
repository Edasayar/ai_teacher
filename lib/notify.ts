// Bildirim tercihleri, veli bağlantısı ve veli raporu.
import { randomBytes } from "node:crypto";
import { q } from "./db";
import { getAccess } from "./access";
import { weekReport, weekDone } from "./schedule";
import { getProfile, getStats, gradeLabel, goalLabel } from "./profile";
import { analysis } from "./history";
import { getExamDates, daysUntil } from "./settings";
import { todayTR, weekStart, addDays } from "./week";
import { sendMail, layout, escHtml as esc } from "./mail";
import { SITE_NAME } from "./config";
import type { User } from "./auth";

export type NotifyPrefs = { lesson: boolean; late: boolean; email: boolean };
export const DEFAULT_PREFS: NotifyPrefs = { lesson: true, late: true, email: false };

export async function getPrefs(userId: string): Promise<NotifyPrefs & { parentEmail: string | null; parentWeekly: boolean; parentToken: string | null }> {
  const { rows } = await q("SELECT notify, parent_email, parent_weekly, parent_token FROM users WHERE id = $1", [userId]);
  const r = rows[0] || {};
  const n = typeof r.notify === "string" ? JSON.parse(r.notify) : r.notify || {};
  return { ...DEFAULT_PREFS, ...n, parentEmail: r.parent_email || null, parentWeekly: !!r.parent_weekly, parentToken: r.parent_token || null };
}

export async function savePrefs(userId: string, p: Partial<NotifyPrefs>) {
  const cur = await getPrefs(userId);
  const next: NotifyPrefs = { lesson: p.lesson ?? cur.lesson, late: p.late ?? cur.late, email: p.email ?? cur.email };
  await q("UPDATE users SET notify = $2 WHERE id = $1", [userId, JSON.stringify(next)]);
  return next;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export async function saveParent(userId: string, b: { email?: unknown; weekly?: unknown }): Promise<string | null> {
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 160);
  if (email && !EMAIL.test(email)) return "Velinin e-posta adresini doğru yaz.";
  const weekly = b.weekly === true && !!email;
  await q("UPDATE users SET parent_email = $2, parent_weekly = $3 WHERE id = $1", [userId, email || null, weekly]);
  return null;
}

/** Veli bağlantısı: yeni gizli anahtar üretir (eskisi geçersiz olur) ya da kapatır. */
export async function setParentLink(userId: string, on: boolean): Promise<string | null> {
  const token = on ? randomBytes(18).toString("base64url") : null;
  await q("UPDATE users SET parent_token = $2 WHERE id = $1", [userId, token]);
  return token;
}

export async function userByParentToken(token: string): Promise<User | null> {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const { rows } = await q("SELECT id, email, name, trial_used, created_at, role FROM users WHERE parent_token = $1", [token]);
  return rows[0] ? ({ ...rows[0], isAdmin: false } as User) : null;
}

/** Veli sayfası ve haftalık e-posta için özet (soru içerikleri yok; yalnızca çalışma bilgisi). */
export async function parentSummary(u: User) {
  const today = todayTR(), ws = weekStart(today), lastWs = addDays(ws, -7);
  const [p, a, st, r, an, last, dates] = await Promise.all([getProfile(u.id), getAccess(u), getStats(u.id), weekReport(u.id), analysis(u.id), weekDone(u.id, lastWs), getExamDates()]);
  const lastWeekQ = st.weeks.find((w) => w.start === lastWs)?.n || 0, thisWeekQ = st.weeks.find((w) => w.start === ws)?.n || 0;
  const exam = p?.goal && p.goal !== "okul" ? { name: p.goal, days: daysUntil((dates as any)[p.goal], today) } : null;
  return { name: p?.name || u.name, meta: [gradeLabel(p?.grade || null), goalLabel(p?.goal || null)].filter(Boolean).join(" · "),
    planName: a.planName, report: r, last, lastWs, ws, lastWeekQ, thisWeekQ, stats: st, analysis: an, exam };
}

export async function sendParentReport(u: User, baseUrl: string): Promise<{ sent: boolean; mode: string } | null> {
  const pr = await getPrefs(u.id);
  if (!pr.parentEmail) return null;
  let token = pr.parentToken;
  if (!token) token = await setParentLink(u.id, true);
  const s = await parentSummary(u);
  const link = `${baseUrl}/veli/${token}`;
  const first = s.name.split(" ")[0];
  const rows: [string, string][] = [
    ["Geçen hafta çözülen soru", String(s.lastWeekQ)],
    ["Geçen haftanın dersleri", s.last ? `${s.last.done} / ${s.last.total}` : "Ders programı yok"],
    ["Seri", s.report?.streak ? `${s.report.streak} hafta üst üste` : "—"],
    ["Yoklama başarısı (90 gün)", s.analysis.rate == null ? "—" : `%${s.analysis.rate}`],
  ];
  if (s.exam?.days != null) rows.push([`${s.exam.name} sınavına`, `${s.exam.days} gün`]);
  const weak = s.analysis.weak.slice(0, 3).map((w) => `${w.subject} · ${w.topic}`);
  const html = layout(`${first} bu hafta neler yaptı?`,
    `<p style="margin:0 0 14px;color:#5b6660">${esc(s.name)}${s.meta ? " · " + esc(s.meta) : ""}</p>
     <table role="presentation" width="100%" cellpadding="8" style="border-collapse:collapse;font-size:15px">${rows.map(([k, v]) => `<tr><td style="border-bottom:1px solid #eee;color:#5b6660">${esc(k)}</td><td style="border-bottom:1px solid #eee;font-weight:bold;text-align:right">${esc(v)}</td></tr>`).join("")}</table>
     ${weak.length ? `<p style="margin:16px 0 6px;font-weight:bold">Üzerinde durulabilecek konular</p><ul style="margin:0;padding-left:18px">${weak.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
     <p style="margin:20px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#c8371e;color:#fff;text-decoration:none;padding:10px 16px;border-radius:9px;font-weight:bold">Ayrıntılı raporu gör</a></p>`,
    `Bu e-postayı ${esc(s.name)} veli e-postası olarak sizi eklediği için alıyorsunuz. Almak istemiyorsanız <a href="${esc(link)}?abonelik=iptal">buradan</a> durdurabilirsiniz.`);
  const text = `${first} bu hafta neler yaptı?\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}${weak.length ? `\n\nÜzerinde durulabilecek konular: ${weak.join(", ")}` : ""}\n\nAyrıntılı rapor: ${link}\nAlmak istemiyorsanız: ${link}?abonelik=iptal`;
  return sendMail({ to: pr.parentEmail, subject: `${SITE_NAME} · ${first} için haftalık özet`, html, text });
}
