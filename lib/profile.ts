// Öğrenci profili: sınıf, hedef sınav ve çalışma istatistikleri.
import { q } from "./db";
import { hashPassword, verifyPassword } from "./auth";
import { todayTR, weekStart, addDays } from "./week";

export const GRADES = ["5", "6", "7", "8", "9", "10", "11", "12", "mezun"] as const;
export const GOALS = ["LGS", "TYT", "AYT", "okul"] as const;
export const gradeLabel = (g: string | null) => (!g ? "" : g === "mezun" ? "Mezun" : `${g}. sınıf`);
export const goalLabel = (g: string | null) => (!g ? "" : g === "okul" ? "Okul derslerine destek" : `${g} hazırlık`);

export type Profile = { name: string; email: string; grade: string | null; goal: string | null; weeklyGoal: number | null; createdAt: string };

export async function getProfile(userId: string): Promise<Profile | null> {
  const { rows } = await q("SELECT name, email, grade, goal, weekly_goal, created_at FROM users WHERE id = $1", [userId]);
  const r = rows[0];
  return r ? { name: r.name, email: r.email, grade: r.grade || null, goal: r.goal || null, weeklyGoal: r.weekly_goal == null ? null : Number(r.weekly_goal), createdAt: new Date(r.created_at).toISOString() } : null;
}

export function validateProfile(b: any): { ok: true; name: string; grade: string | null; goal: string | null; weeklyGoal: number | null } | { ok: false; message: string } {
  const name = String(b?.name ?? "").trim().slice(0, 80);
  const grade = b?.grade ? String(b.grade) : null, goal = b?.goal ? String(b.goal) : null;
  if (name.length < 2) return { ok: false, message: "Adını yaz (en az 2 harf)." };
  if (grade && !(GRADES as readonly string[]).includes(grade)) return { ok: false, message: "Geçersiz sınıf." };
  if (goal && !(GOALS as readonly string[]).includes(goal)) return { ok: false, message: "Geçersiz hedef." };
  const weeklyGoal = b?.weeklyGoal === "" || b?.weeklyGoal == null ? null : Number(b.weeklyGoal);
  if (weeklyGoal != null && (!Number.isInteger(weeklyGoal) || weeklyGoal < 1 || weeklyGoal > 500)) return { ok: false, message: "Haftalık hedef 1–500 soru arasında olmalı." };
  return { ok: true, name, grade, goal, weeklyGoal };
}

export async function saveProfile(userId: string, p: { name: string; grade: string | null; goal: string | null; weeklyGoal: number | null }) {
  await q("UPDATE users SET name = $2, grade = $3, goal = $4, weekly_goal = $5 WHERE id = $1", [userId, p.name, p.grade, p.goal, p.weeklyGoal]);
}

export async function changePassword(userId: string, current: string, next: string): Promise<string | null> {
  if (next.length < 8) return "Yeni şifre en az 8 karakter olmalı.";
  if (next.length > 200) return "Şifre çok uzun.";
  const { rows } = await q("SELECT password_hash FROM users WHERE id = $1", [userId]);
  if (!rows[0] || !(await verifyPassword(current, rows[0].password_hash))) return "Mevcut şifren yanlış.";
  if (current === next) return "Yeni şifre eskisinden farklı olmalı.";
  await q("UPDATE users SET password_hash = $2 WHERE id = $1", [userId, await hashPassword(next)]);
  return null;
}

/** Seviye bilgisi yapay zekâya kısa bir not olarak gider (anlatımı öğrencinin düzeyine göre ayarlaması için). */
export async function levelNote(userId: string): Promise<string | null> {
  const p = await getProfile(userId);
  if (!p || (!p.grade && !p.goal)) return null;
  const parts = [p.grade && `${gradeLabel(p.grade)} öğrencisi`, p.goal && (p.goal === "okul" ? "okul derslerine destek istiyor" : `${p.goal} sınavına hazırlanıyor`)].filter(Boolean);
  return `Öğrenci bilgisi: ${parts.join(", ")}. Anlatımının dilini ve ayrıntısını bu seviyeye göre ayarla; soru başka bir seviyedense sorunun kendi seviyesinde çöz.`;
}

export type Stats = {
  totalQuestions: number;   // çözdürülen soru (deneme dahil)
  lessons: number;          // izlenen hazır ders
  asks: number;             // araya girip sorulan soru
  studyDays: number;        // çalışılan gün
  weeks: { start: string; n: number }[];   // son 8 hafta, soru sayısı
};

export async function getStats(userId: string): Promise<Stats> {
  const { rows } = await q(
    `SELECT kind, COALESCE(SUM(count), 0) AS n FROM usage WHERE user_id = $1 GROUP BY kind`, [userId]);
  const by = Object.fromEntries(rows.map((r: any) => [r.kind, Number(r.n)]));
  const { rows: d } = await q(
    `SELECT COUNT(DISTINCT day) AS n FROM usage WHERE user_id = $1 AND kind IN ('question','trial','ask','lesson') AND count > 0`, [userId]);
  const ws = weekStart(todayTR()), from = addDays(ws, -7 * 7);
  const { rows: w } = await q(
    `SELECT day::text AS day, SUM(count) AS n FROM usage WHERE user_id = $1 AND kind IN ('question','trial') AND day >= $2::date GROUP BY day`, [userId, from]);
  const weeks = Array.from({ length: 8 }, (_, i) => ({ start: addDays(from, i * 7), n: 0 }));
  for (const r of w) {
    const i = weeks.findIndex((x) => r.day >= x.start && r.day < addDays(x.start, 7));
    if (i >= 0) weeks[i].n += Number(r.n);
  }
  return { totalQuestions: (by.question || 0) + (by.trial || 0), lessons: by.lesson || 0, asks: by.ask || 0, studyDays: Number(d[0]?.n || 0), weeks };
}
