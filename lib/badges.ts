// Rozetler: çalışmadan hesaplanır, kazanılan rozet kalıcı olarak kaydedilir (sonradan kaybedilmez).
import { q } from "./db";

export type Badge = { code: string; icon: string; name: string; desc: string; need: number; have: number; earned: boolean; earnedAt: string | null };
type Def = { code: string; icon: string; name: string; desc: string; need: number; metric: keyof Metrics };
type Metrics = { questions: number; photos: number; lessons: number; streak: number; quizRight: number; subjects: number; days: number };

const DEFS: Def[] = [
  { code: "ilk-soru", icon: "✏️", name: "İlk adım", desc: "İlk sorunu tahtada çözdür.", need: 1, metric: "questions" },
  { code: "soru-10", icon: "📗", name: "Isınma turu", desc: "10 soru çözdür.", need: 10, metric: "questions" },
  { code: "soru-50", icon: "📘", name: "Soru avcısı", desc: "50 soru çözdür.", need: 50, metric: "questions" },
  { code: "soru-100", icon: "📙", name: "Yüzler kulübü", desc: "100 soru çözdür.", need: 100, metric: "questions" },
  { code: "soru-250", icon: "🏆", name: "Soru ustası", desc: "250 soru çözdür.", need: 250, metric: "questions" },
  { code: "foto", icon: "📷", name: "Fotoğrafçı", desc: "Bir sorunun fotoğrafını çekip sor.", need: 1, metric: "photos" },
  { code: "konu-ilk", icon: "🎓", name: "Konu meraklısı", desc: "Bir konu anlatımı izle.", need: 1, metric: "lessons" },
  { code: "konu-10", icon: "📚", name: "Ders kurdu", desc: "10 konu anlatımı izle.", need: 10, metric: "lessons" },
  { code: "seri-1", icon: "🔥", name: "Programına sadık", desc: "Bir haftanın bütün derslerini yap.", need: 1, metric: "streak" },
  { code: "seri-4", icon: "🌟", name: "Dört hafta üst üste", desc: "4 hafta üst üste programına tam uy.", need: 4, metric: "streak" },
  { code: "yoklama-10", icon: "🎯", name: "Keskin zekâ", desc: "10 yoklama sorusunu ilk denemede bil.", need: 10, metric: "quizRight" },
  { code: "yoklama-50", icon: "🧠", name: "Hatasız", desc: "50 yoklama sorusunu ilk denemede bil.", need: 50, metric: "quizRight" },
  { code: "cok-yonlu", icon: "🧭", name: "Çok yönlü", desc: "4 farklı dersten soru sor.", need: 4, metric: "subjects" },
  { code: "gun-30", icon: "📅", name: "Azimli", desc: "30 farklı gün çalış.", need: 30, metric: "days" },
];

export async function metrics(userId: string, streak: number): Promise<Metrics> {
  const { rows: u } = await q(`SELECT kind, COALESCE(SUM(count),0) AS n FROM usage WHERE user_id = $1 GROUP BY kind`, [userId]);
  const by = Object.fromEntries(u.map((r: any) => [r.kind, Number(r.n)]));
  const { rows: h } = await q(
    `SELECT COUNT(*) FILTER (WHERE image IS NOT NULL) AS photos, COUNT(*) FILTER (WHERE kind = 'topic') AS topics,
            COUNT(DISTINCT subject) FILTER (WHERE kind <> 'topic' AND subject IS NOT NULL AND subject <> 'Diğer') AS subjects FROM history WHERE user_id = $1`, [userId]);
  const { rows: z } = await q("SELECT COUNT(*) AS n FROM quiz_log WHERE user_id = $1 AND first_try", [userId]);
  const { rows: d } = await q(`SELECT COUNT(DISTINCT day) AS n FROM usage WHERE user_id = $1 AND kind IN ('question','trial','ask','lesson') AND count > 0`, [userId]);
  return { questions: (by.question || 0) + (by.trial || 0), photos: Number(h[0]?.photos || 0), lessons: (by.lesson || 0) + Number(h[0]?.topics || 0),
    streak, quizRight: Number(z[0]?.n || 0), subjects: Number(h[0]?.subjects || 0), days: Number(d[0]?.n || 0) };
}

/** Rozetleri hesaplar, yeni kazanılanları kaydeder. */
export async function getBadges(userId: string, streak: number): Promise<Badge[]> {
  const m = await metrics(userId, streak);
  const { rows } = await q("SELECT code, earned_at FROM user_badges WHERE user_id = $1", [userId]);
  const have = new Map(rows.map((r: any) => [r.code, new Date(r.earned_at).toISOString()]));
  const fresh = DEFS.filter((d) => !have.has(d.code) && m[d.metric] >= d.need);
  for (const d of fresh) {
    await q("INSERT INTO user_badges (user_id, code) VALUES ($1, $2) ON CONFLICT DO NOTHING", [userId, d.code]);
    have.set(d.code, new Date().toISOString());
  }
  return DEFS.map((d) => ({ code: d.code, icon: d.icon, name: d.name, desc: d.desc, need: d.need, have: Math.min(d.need, m[d.metric]),
    earned: have.has(d.code), earnedAt: have.get(d.code) || null }));
}
