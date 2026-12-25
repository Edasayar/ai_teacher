// Ders programı: öğrenci haftanın en fazla N gününü ve saatini seçer. Program otomatik onaylanır;
// öğrenci haftada bir kez değiştirebilir, yönetici her zaman düzenleyip kilitleyebilir.
import { LESSON_GOAL } from "./config";
import { q } from "./db";
import { getPlan } from "./plans";
import { activePlan } from "./access";
import { todayTR, minutesNowTR, addDays, weekdayOf, weekStart, toMinutes, DAY_NAMES } from "./week";

export type Slot = { d: number; t: string };   // d: 1 Pazartesi … 7 Pazar, t: "HH:MM"
export type Schedule = { slots: Slot[]; locked: boolean; changedWeek: string | null; createdAt: string; updatedAt: string };

const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const dateStr = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

export async function getSchedule(userId: string): Promise<Schedule | null> {
  // DATE sütunları metin olarak okunur: JS Date'e çevrilince sunucunun saat dilimine göre bir gün kayabilir.
  const { rows } = await q("SELECT user_id, slots, locked, changed_week::text AS changed_week, created_at, updated_at FROM schedules WHERE user_id = $1", [userId]);
  const r = rows[0];
  if (!r) return null;
  return { slots: sortSlots((json(r.slots) as Slot[]) || []), locked: !!r.locked, changedWeek: dateStr(r.changed_week),
    createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString() };
}

const sortSlots = (s: Slot[]) => [...s].sort((a, b) => a.d - b.d);

/** Öğrencinin programında seçebileceği en fazla gün: paketinin ayarı (paketi yoksa Standart'ınki). */
export async function maxDaysFor(userId: string) {
  const sub = await activePlan(userId);
  return (await getPlan(sub?.plan || "standard"))?.scheduleDays || 5;
}

export function validateSlots(input: unknown, maxDays: number): { ok: true; slots: Slot[] } | { ok: false; message: string } {
  if (!Array.isArray(input)) return { ok: false, message: "Program okunamadı." };
  const seen = new Set<number>();
  const slots: Slot[] = [];
  for (const x of input as any[]) {
    const d = Number(x?.d), t = String(x?.t ?? "");
    if (!Number.isInteger(d) || d < 1 || d > 7) return { ok: false, message: "Geçersiz gün." };
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return { ok: false, message: `${DAY_NAMES[d - 1]} için geçerli bir saat seç.` };
    if (seen.has(d)) return { ok: false, message: "Aynı günü iki kez seçtin." };
    seen.add(d); slots.push({ d, t });
  }
  if (slots.length === 0) return { ok: false, message: "En az bir ders günü seç." };
  if (slots.length > maxDays) return { ok: false, message: `En fazla ${maxDays} gün seçebilirsin.` };
  return { ok: true, slots: sortSlots(slots) };
}

/** Öğrenci kaydediyor: kilitliyse ya da bu hafta zaten değiştirdiyse reddedilir. İlk oluşturma değişiklik sayılmaz. */
export async function saveByStudent(userId: string, slots: Slot[]): Promise<string | null> {
  const cur = await getSchedule(userId);
  const thisWeek = weekStart(todayTR());
  if (cur?.locked) return "Programın yönetici tarafından kilitlendi; değiştirmek için bize yaz.";
  if (cur && cur.changedWeek === thisWeek) return "Programını bu hafta zaten değiştirdin. Pazartesi yeniden değiştirebilirsin.";
  if (cur && JSON.stringify(cur.slots) === JSON.stringify(slots)) return null;
  await q(
    `INSERT INTO schedules (user_id, slots, changed_week, updated_at) VALUES ($1, $2, NULL, NOW())
     ON CONFLICT (user_id) DO UPDATE SET slots = $2, changed_week = $3, updated_at = NOW()`,
    [userId, JSON.stringify(slots), thisWeek]);
  return null;
}

/** Yönetici: programı düzenler ya da kilitler (haftalık sınır uygulanmaz). slots null ise yalnızca kilit değişir. */
export async function saveByAdmin(userId: string, slots: Slot[] | null, locked: boolean) {
  await q(
    `INSERT INTO schedules (user_id, slots, locked, updated_at) VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id) DO UPDATE SET slots = COALESCE($4, schedules.slots), locked = $3, updated_at = NOW()`,
    [userId, JSON.stringify(slots || []), locked, slots ? JSON.stringify(slots) : null]);
}

/** Günlük ders kuralının başladığı gün: bundan önceki günler eski kurala göre (o gün çalışıldıysa) sayılır. */
async function ruleStart(): Promise<string> {
  const { rows } = await q("SELECT value FROM app_meta WHERE key = 'study_rule_from'");
  if (rows[0]) return rows[0].value;
  const d = todayTR();
  await q("INSERT INTO app_meta (key, value) VALUES ('study_rule_from', $1) ON CONFLICT DO NOTHING", [d]);
  return (await q("SELECT value FROM app_meta WHERE key = 'study_rule_from'")).rows[0].value;
}

/** Bir günün ders puanı: sonuna kadar izlenen çözümler ve konu anlatımları. */
export async function dayPoints(userId: string, day = todayTR()): Promise<number> {
  const { rows } = await q("SELECT COALESCE(SUM(points), 0) AS p FROM study_log WHERE user_id = $1 AND day = $2::date", [userId, day]);
  return Number(rows[0]?.p || 0);
}

/** Dersin yapıldığı günler: günlük ders hedefine (LESSON_GOAL puan) ulaşılan günler. */
export async function attendedDays(userIds: string[], from: string, to: string): Promise<Map<string, Set<string>>> {
  const out = new Map<string, Set<string>>();
  if (!userIds.length) return out;
  const add = (u: string, d: string) => { const s = out.get(u) || new Set<string>(); s.add(dateStr(d)!); out.set(u, s); };
  const { rows } = await q(
    `SELECT user_id, day::text AS day FROM study_log WHERE user_id = ANY($1::text[]) AND day >= $2::date AND day <= $3::date
     GROUP BY user_id, day HAVING SUM(points) >= $4`, [userIds, from, to, LESSON_GOAL]);
  for (const r of rows) add(r.user_id, r.day);
  const start = await ruleStart();
  if (from < start) {
    const { rows: old } = await q(
      `SELECT DISTINCT user_id, day::text AS day FROM usage WHERE user_id = ANY($1::text[]) AND day >= $2::date AND day < $3::date
         AND kind IN ('question', 'trial', 'ask', 'lesson') AND count > 0`, [userIds, from, start]);
    for (const r of old) add(r.user_id, r.day);
  }
  return out;
}

export type DayStatus = "done" | "missed" | "today" | "upcoming";
export type WeekReport = {
  weekStart: string;
  days: { d: number; t: string; date: string; status: DayStatus }[];
  done: number; total: number; missed: number;
  today: { t: string; status: DayStatus } | null;   // bugün ders günü mü, durumu
  streak: number;                                    // programa tam uyulan ardışık geçmiş haftalar (>0: geçen hafta eksiksiz)
  onTrack: boolean;                                  // bu hafta kaçırılan ders yok
};

const LATE_MIN = 120; // ders saatinden 2 saat sonra hâlâ çalışılmadıysa "kaçırıldı"

export function buildReport(s: Schedule, attended: Set<string>, now = new Date()): WeekReport {
  const today = todayTR(now), mins = minutesNowTR(now), ws = weekStart(today);
  const statusOf = (date: string, t: string): DayStatus => {
    if (attended.has(date)) return "done";
    if (date < today) return "missed";
    if (date > today) return "upcoming";
    return mins > toMinutes(t) + LATE_MIN ? "missed" : "today";
  };
  // Program oluşturulmadan önceki günler sayılmaz (hafta ortasında başlayan öğrenci "kaçırdı" görünmesin).
  const created = todayTR(new Date(s.createdAt));
  const days = s.slots.map((x) => { const date = addDays(ws, x.d - 1); return { ...x, date, status: statusOf(date, x.t) }; })
    .filter((x) => x.date >= created);
  const todaySlot = days.find((x) => x.date === today);
  // Seri: programın oluşturulduğu haftadan sonra, geçen haftadan geriye doğru eksiksiz haftalar.
  // Oluşturma haftasında yalnızca oluşturma gününden sonraki dersler sayılır.
  const firstWeek = weekStart(created);
  let streak = 0;
  for (let w = addDays(ws, -7); w >= firstWeek && streak < 52; w = addDays(w, -7)) {
    const due = s.slots.map((x) => addDays(w, x.d - 1)).filter((date) => date >= created);
    if (due.length && due.every((date) => attended.has(date))) streak++; else break;
  }
  const missed = days.filter((x) => x.status === "missed").length;
  return { weekStart: ws, days, done: days.filter((x) => x.status === "done").length, total: days.length, missed,
    today: todaySlot ? { t: todaySlot.t, status: todaySlot.status } : null, streak, onTrack: missed === 0 };
}

export async function weekReport(userId: string, s?: Schedule | null): Promise<WeekReport | null> {
  const sch = s === undefined ? await getSchedule(userId) : s;
  if (!sch || !sch.slots.length) return null;
  const today = todayTR();
  const att = await attendedDays([userId], addDays(weekStart(today), -7 * 53), today);
  return buildReport(sch, att.get(userId) || new Set());
}

/** Takvim dosyası: her ders günü için haftalık tekrar eden etkinlik ve 10 dakika önce hatırlatma. */
export function icsFor(s: Schedule, site: string, url: string) {
  const BY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
  const today = todayTR();
  const esc = (x: string) => x.replace(/[\\;,]/g, (c) => "\\" + c);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${esc(site)}//Ders Programi//TR`, "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE", "TZID:Europe/Istanbul", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0300", "TZOFFSETTO:+0300", "TZNAME:+03", "END:STANDARD", "END:VTIMEZONE"];
  for (const x of s.slots) {
    let date = today;
    while (weekdayOf(date) !== x.d) date = addDays(date, 1);
    const start = `${date.replace(/-/g, "")}T${x.t.replace(":", "")}00`;
    lines.push("BEGIN:VEVENT", `UID:ders-${x.d}-${x.t.replace(":", "")}-${stamp}@aiogretmen`, `DTSTAMP:${stamp}Z`,
      `DTSTART;TZID=Europe/Istanbul:${start}`, "DURATION:PT45M", `RRULE:FREQ=WEEKLY;BYDAY=${BY[x.d - 1]}`,
      `SUMMARY:${esc(site)} dersi`, `DESCRIPTION:${esc(`Bugünkü dersin: ${url}`)}`, `URL:${url}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(site)} dersin 10 dakika sonra`, "TRIGGER:-PT10M", "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

/** Belirli bir haftada programdaki derslerden kaçı yapıldı (veli raporu için). Program yoksa null. */
export async function weekDone(userId: string, ws: string): Promise<{ done: number; total: number } | null> {
  const s = await getSchedule(userId);
  if (!s || !s.slots.length) return null;
  const created = todayTR(new Date(s.createdAt));
  const due = s.slots.map((x) => addDays(ws, x.d - 1)).filter((d) => d >= created && d <= todayTR());
  if (!due.length) return null;
  const att = (await attendedDays([userId], ws, addDays(ws, 6))).get(userId) || new Set<string>();
  return { done: due.filter((d) => att.has(d)).length, total: due.length };
}
