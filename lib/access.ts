import { randomUUID } from "node:crypto";
import { q } from "./db";
import { TRIAL_QUESTIONS, ASK_PER_DAY, type PlanId } from "./config";
import { getPlan, type Caps } from "./plans";
import type { User } from "./auth";
import { todayTR, weekStart, addDays, DAY_SHORT } from "./week";
import { getSchedule, isLessonDay } from "./schedule";
export { todayTR };

// Günler Türkiye saatine göre sayılır. Soru hakkı haftalıktır: pazartesi 00:00'da yenilenir.

export type Access = {
  plan: PlanId | "trial" | "none";
  planName: string;
  endsAt: string | null;
  weeklyLimit: number;     // haftalık soru hakkı (paket); denemede 0
  usedWeek: number;        // bu hafta kullanılan
  remaining: number;       // bu hafta kalan (denemede kalan deneme sorusu)
  weekResetsOn: string;    // hakların yenileneceği pazartesi (YYYY-MM-DD)
  scheduleOnly: boolean;   // paket yalnızca ders günlerinde mi kullanılıyor
  lessonDay: boolean;      // bugün öğrencinin ders günü mü (programı yoksa true)
  trialLeft: number;
  topics: boolean;
  caps: Caps;
};

const NO_CAPS: Caps = { solve: false, photo: false, interrupt: false, practice: false, topics: false };
// Ücretsiz deneme Standart paketin yetkileriyle çalışır (konu anlatımı hariç).
async function trialCaps(): Promise<Caps> {
  const s = await getPlan("standard");
  return { ...(s?.caps || NO_CAPS), topics: false };
}

export async function activePlan(userId: string) {
  const { rows } = await q(
    `SELECT plan, ends_at FROM subscriptions WHERE user_id = $1 AND starts_at <= NOW() AND ends_at > NOW()
     ORDER BY CASE plan WHEN 'pro' THEN 0 ELSE 1 END, ends_at DESC LIMIT 1`, [userId]);
  return rows[0] as { plan: PlanId; ends_at: string } | undefined;
}

async function used(userId: string, kind: string) {
  const { rows } = await q("SELECT count FROM usage WHERE user_id = $1 AND day = $2 AND kind = $3", [userId, todayTR(), kind]);
  return Number(rows[0]?.count || 0);
}

/** Bu hafta (pazartesiden bugüne) kullanılan soru hakkı. */
async function usedThisWeek(userId: string) {
  const today = todayTR();
  const { rows } = await q("SELECT COALESCE(SUM(count), 0) AS n FROM usage WHERE user_id = $1 AND kind = 'question' AND day >= $2::date AND day <= $3::date",
    [userId, weekStart(today), today]);
  return Number(rows[0]?.n || 0);
}

export async function getAccess(user: User): Promise<Access> {
  const sub = await activePlan(user.id);
  const usedWeek = await usedThisWeek(user.id);
  const weekResetsOn = addDays(weekStart(todayTR()), 7);
  const p = sub ? await getPlan(sub.plan) : undefined;
  const lessonDay = isLessonDay(await getSchedule(user.id));
  if (sub && p) {
    return { plan: p.id, planName: p.name, endsAt: new Date(sub.ends_at).toISOString(), weeklyLimit: p.weeklyQuestions,
      usedWeek, remaining: Math.max(0, p.weeklyQuestions - usedWeek), weekResetsOn, scheduleOnly: p.scheduleOnly, lessonDay,
      trialLeft: 0, topics: p.caps.topics, caps: p.caps };
  }
  const trialLeft = Math.max(0, TRIAL_QUESTIONS - Number(user.trial_used || 0));
  return { plan: trialLeft > 0 ? "trial" : "none", planName: trialLeft > 0 ? "Ücretsiz deneme" : "Paket yok",
    endsAt: null, weeklyLimit: 0, usedWeek, remaining: trialLeft, weekResetsOn, scheduleOnly: false, lessonDay, trialLeft, topics: false,
    caps: trialLeft > 0 ? await trialCaps() : NO_CAPS };
}

export type Purpose = "solve" | "practice" | "topic" | "ask";

/** Bir isteğe izin var mı? Varsa hakkı düşer. Yoksa nedenini döner. */
const CAP_FOR: Record<Purpose, keyof Caps> = { solve: "solve", practice: "practice", topic: "topics", ask: "interrupt" };
const CAP_MSG: Record<keyof Caps, string> = {
  solve: "Soru çözümü paketinde yok.",
  photo: "Fotoğraflı soru paketinde yok.",
  interrupt: "Araya girip soru sorma paketinde yok.",
  practice: "Benzer soru paketinde yok.",
  topics: "Konu anlatımı paketinde yok.",
};

const RETRY_PER_DAY = 60;

export async function consume(user: User, purpose: Purpose, opts: { photo?: boolean; retry?: boolean } = {}): Promise<{ ok: true; access: Access } | { ok: false; code: string; message: string }> {
  const a = await getAccess(user);
  if (opts.retry) {
    // Bozuk cevabın yeniden denenmesi hak düşürmez; ama paket/yetki kontrolü yapılır ve günlük üst sınırı vardır.
    const todayUse = (await used(user.id, "question")) + (await used(user.id, "trial")) + (await used(user.id, "ask"));
    const need: keyof Caps = purpose === "solve" && opts.photo ? "photo" : CAP_FOR[purpose];
    if (todayUse === 0 || !a.caps[need] || (await used(user.id, "retry")) >= RETRY_PER_DAY)
      return { ok: false, code: "not_in_plan", message: "Bu istek tekrar edilemedi." };
    await bump(user.id, "retry");
    return { ok: true, access: a };
  }
  if (a.plan !== "none") {
    // Fotoğraflı soru: görsel varsa "photo" yetkisi gerekir; yazılı soru için "solve".
    const need: keyof Caps = purpose === "solve" && opts.photo ? "photo" : CAP_FOR[purpose];
    if (!a.caps[need]) return { ok: false, code: need === "topics" ? "pro_required" : "not_in_plan", message: CAP_MSG[need] };
  }

  // Paket yalnızca ders günlerinde kullanılıyorsa: bugün ders günü değilse soru sorulamaz (hazır dersler her gün açık).
  if (a.scheduleOnly && !a.lessonDay && a.plan !== "trial" && a.plan !== "none") {
    const s = await getSchedule(user.id);
    const days = (s?.slots || []).map((x) => DAY_SHORT[x.d - 1]).join(", ");
    return { ok: false, code: "not_lesson_day", message: `Bugün ders günün değil${days ? ` (ders günlerin: ${days})` : ""}. Hazır konu anlatımlarını her gün izleyebilirsin; programını Programım sayfasından değiştirebilirsin.` };
  }

  if (purpose === "ask") {
    // Araya girme soruları soru hakkından düşmez; yine de paket ya da deneme gerekir.
    if (a.plan === "none") return { ok: false, code: "no_plan", message: "Devam etmek için bir paket seç." };
    if ((await used(user.id, "ask")) >= ASK_PER_DAY) return { ok: false, code: "rate_limited", message: "Bugünlük soru sınırına ulaştın." };
    await bump(user.id, "ask");
    return { ok: true, access: a };
  }

  if (a.plan === "trial") {
    const { rows } = await q("UPDATE users SET trial_used = trial_used + 1 WHERE id = $1 AND trial_used < $2 RETURNING trial_used", [user.id, TRIAL_QUESTIONS]);
    if (!rows.length) return { ok: false, code: "no_plan", message: "Ücretsiz deneme hakkın bitti. Devam etmek için bir paket seç." };
    await bump(user.id, "trial");   // deneme soruları paketin günlük hakkından sayılmaz
    return { ok: true, access: { ...a, trialLeft: a.trialLeft - 1, remaining: a.remaining - 1 } };
  }
  if (a.plan === "none") return { ok: false, code: "no_plan", message: "Devam etmek için bir paket seç." };
  if (a.remaining <= 0) return { ok: false, code: "quota", message: `Bu haftaki ${a.weeklyLimit} soru hakkını kullandın. Hakların pazartesi yenilenir; hazır konu anlatımlarını izlemeye devam edebilirsin.` };
  await bump(user.id, "question");
  return { ok: true, access: { ...a, usedWeek: a.usedWeek + 1, remaining: a.remaining - 1 } };
}

export async function bump(userId: string, kind: string) {
  await q(`INSERT INTO usage (user_id, day, kind, count) VALUES ($1, $2, $3, 1)
           ON CONFLICT (user_id, day, kind) DO UPDATE SET count = usage.count + 1`, [userId, todayTR(), kind]);
}

/** Hata olursa (yapay zekâ cevap veremezse) düşülen hakkı geri ver. */
export async function refund(user: User, purpose: Purpose, wasTrial: boolean) {
  const kind = purpose === "ask" ? "ask" : wasTrial ? "trial" : "question";
  await q("UPDATE usage SET count = GREATEST(0, count - 1) WHERE user_id = $1 AND day = $2 AND kind = $3", [user.id, todayTR(), kind]);
  if (wasTrial && kind === "trial") await q("UPDATE users SET trial_used = GREATEST(0, trial_used - 1) WHERE id = $1", [user.id]);
}

/** Ödeme onaylanınca paketi başlatır; aynı paket hâlâ sürüyorsa süresinin sonuna ekler. */
export async function grantPlan(userId: string, plan: PlanId, paymentId: string) {
  const days = (await getPlan(plan))?.days || 30;
  const { rows } = await q("SELECT MAX(ends_at) AS ends FROM subscriptions WHERE user_id = $1 AND plan = $2 AND ends_at > NOW()", [userId, plan]);
  const start = rows[0]?.ends ? new Date(rows[0].ends) : new Date();
  const end = new Date(start.getTime() + days * 864e5);
  await q("INSERT INTO subscriptions (id, user_id, plan, starts_at, ends_at, payment_id) VALUES ($1, $2, $3, $4, $5, $6)",
    [randomUUID(), userId, plan, start, end, paymentId]);
}
