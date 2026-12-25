// Soru geçmişi ve yoklama sonuçları: yeniden izleme, zayıf konu analizi.
import { randomUUID } from "node:crypto";
import { q } from "./db";

export const SUBJECTS = ["Matematik", "Geometri", "Fizik", "Kimya", "Biyoloji", "Fen Bilimleri", "Türkçe", "Edebiyat", "Tarih", "İnkılap Tarihi", "Coğrafya", "Felsefe", "Din Kültürü", "İngilizce", "Diğer"] as const;
const KEEP = 300;   // öğrenci başına saklanan en fazla kayıt

/** Tahtadaki ile aynı onarım: LaTeX ters bölüleri JSON'u bozmasın. */
export function parseAI(text: string): any | null {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  const raw = text.slice(a, b + 1);
  const fixed = raw.replace(/\\(\\|"|\/|u[0-9a-fA-F]{4}|n(?!(?:eq|eg|abla|ot|u\b|ewline|i\b|mid|leq|geq|parallel|subset|exists|e\b)))|\\/g, (m, keep) => (keep ? m : "\\\\"));
  try { return JSON.parse(fixed); } catch { try { return JSON.parse(raw); } catch { return null; } }
}

export function normSubject(s: unknown): string | null {
  const t = String(s ?? "").trim().toLocaleLowerCase("tr-TR");
  if (!t) return null;
  const hit = SUBJECTS.find((x) => x.toLocaleLowerCase("tr-TR") === t)
    || SUBJECTS.find((x) => t.includes(x.toLocaleLowerCase("tr-TR")) || x.toLocaleLowerCase("tr-TR").includes(t))
    || (/edebiyat|türk dili/.test(t) ? "Edebiyat" : /din/.test(t) ? "Din Kültürü" : /inkılap|atatürk/.test(t) ? "İnkılap Tarihi" : /fen/.test(t) ? "Fen Bilimleri" : null);
  return hit || "Diğer";
}
const clip = (s: unknown, n: number) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t ? t.slice(0, n) : null; };
const LETTERS = "ABCDE";

export type RecordInput = {
  kind: "solve" | "practice" | "topic";
  text: string;                    // yapay zekânın cevabı
  prompt: string;                  // son kullanıcı mesajı (öğrencinin yazdığını çıkarmak için)
  image?: { media_type: string; data: string } | null;
  topic?: { unit: string; title: string; subject: string } | null;
};

/** Kaydeder; yeniden deneme ise son birkaç dakikadaki aynı türdeki kaydın üzerine yazar. Kayıt kimliğini döner. */
export async function record(userId: string, r: RecordInput, retry: boolean): Promise<string> {
  const o = parseAI(r.text);
  const typed = /Öğrencinin yazdığı: ([\s\S]*)$/.exec(r.prompt)?.[1];
  const question = r.kind === "topic" ? `${r.topic?.unit || ""} – ${r.topic?.title || ""}` : clip(o?.question_text, 4000) || clip(typed, 4000) || "";
  const answer = r.kind === "practice" ? (Number.isInteger(Number(o?.correct)) ? LETTERS[Number(o.correct)] : null) : clip(o?.answer, 200);
  const subject = r.topic ? normSubject(r.topic.subject) : normSubject(o?.ders);
  const topic = r.topic ? r.topic.title : clip(o?.konu, 120);
  const ok = !!(o && Array.isArray(o.steps) && o.steps.length);
  const img = r.image && r.image.data.length < 3_000_000 ? r.image : null;
  if (retry) {
    const { rows } = await q(
      `UPDATE history SET content = $3, question = $4, answer = $5, subject = COALESCE($6, subject), topic = COALESCE($7, topic), ok = $8
       WHERE id = (SELECT id FROM history WHERE user_id = $1 AND kind = $2 AND created_at > NOW() - INTERVAL '5 minutes' ORDER BY created_at DESC LIMIT 1)
       RETURNING id`, [userId, r.kind, r.text, question, answer, subject, topic, ok]);
    if (rows[0]) return rows[0].id;
  }
  const id = randomUUID();
  await q(
    `INSERT INTO history (id, user_id, kind, subject, topic, unit, question, answer, content, image, image_type, ok)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [id, userId, r.kind, subject, topic, r.topic?.unit || null, question, answer, r.text, img?.data || null, img?.media_type || null, ok]);
  // Eski kayıtları buda
  await q(`DELETE FROM history WHERE user_id = $1 AND id IN (SELECT id FROM history WHERE user_id = $1 ORDER BY created_at DESC OFFSET ${KEEP})`, [userId]);
  return id;
}

export type HistoryItem = { id: string; kind: string; subject: string | null; topic: string | null; question: string; answer: string | null;
  hasImage: boolean; quizRight: number; quizWrong: number; asks: number; createdAt: string };

const toItem = (r: any): HistoryItem => ({ id: r.id, kind: r.kind, subject: r.subject, topic: r.topic, question: r.question, answer: r.answer,
  hasImage: !!r.has_image, quizRight: Number(r.quiz_right), quizWrong: Number(r.quiz_wrong), asks: Number(r.asks), createdAt: new Date(r.created_at).toISOString() });

export async function listHistory(userId: string, f: { subject?: string; search?: string; filter?: string; before?: string; limit?: number } = {}) {
  const where = ["user_id = $1", "ok = TRUE"], params: unknown[] = [userId];
  if (f.subject) { params.push(f.subject); where.push(`subject = $${params.length}`); }
  if (f.search) { params.push(`%${f.search.slice(0, 80)}%`); where.push(`(question ILIKE $${params.length} OR topic ILIKE $${params.length})`); }
  if (f.filter === "zor") where.push("(quiz_wrong > 0 OR asks > 0)");
  if (f.filter === "foto") where.push("image IS NOT NULL");
  if (f.filter === "konu") where.push("kind = 'topic'");
  if (f.before) { params.push(f.before); where.push(`created_at < $${params.length}::timestamptz`); }
  const limit = Math.min(60, f.limit || 24);
  const { rows } = await q(
    `SELECT id, kind, subject, topic, question, answer, image IS NOT NULL AS has_image, quiz_right, quiz_wrong, asks, created_at
     FROM history WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT ${limit + 1}`, params);
  return { items: rows.slice(0, limit).map(toItem), more: rows.length > limit };
}

export async function historySubjects(userId: string): Promise<{ subject: string; n: number }[]> {
  const { rows } = await q("SELECT subject, COUNT(*) AS n FROM history WHERE user_id = $1 AND ok AND subject IS NOT NULL GROUP BY subject ORDER BY n DESC", [userId]);
  return rows.map((r: any) => ({ subject: r.subject, n: Number(r.n) }));
}

export async function getHistory(userId: string, id: string) {
  const { rows } = await q("SELECT * FROM history WHERE id = $1 AND user_id = $2", [id, userId]);
  return rows[0] || null;
}

export async function deleteHistory(userId: string, id: string) {
  await q("DELETE FROM history WHERE id = $1 AND user_id = $2", [id, userId]);
}

/** Tahtadan gelen olay: yoklama sonucu (ilk deneme) ya da araya girme. */
export async function logEvent(userId: string, ev: { hid?: string | null; type: "quiz" | "ask"; right?: boolean; kind?: string; subject?: string | null; topic?: string | null }) {
  let subject = ev.subject || null, topic = ev.topic || null;
  if (ev.hid) {
    const { rows } = await q("SELECT subject, topic FROM history WHERE id = $1 AND user_id = $2", [ev.hid, userId]);
    if (!rows[0]) return;   // başkasının ya da silinmiş kaydı
    subject = rows[0].subject; topic = rows[0].topic;
  }
  if (ev.type === "quiz" && !ev.hid && !subject && !topic) return;
  if (ev.type === "ask") {
    if (ev.hid) await q("UPDATE history SET asks = asks + 1 WHERE id = $1", [ev.hid]);
    return;
  }
  if (ev.hid) await q(`UPDATE history SET ${ev.right ? "quiz_right = quiz_right + 1" : "quiz_wrong = quiz_wrong + 1"} WHERE id = $1`, [ev.hid]);
  await q("INSERT INTO quiz_log (user_id, history_id, subject, topic, kind, first_try) VALUES ($1, $2, $3, $4, $5, $6)",
    [userId, ev.hid || null, subject, topic, String(ev.kind || "check").slice(0, 20), !!ev.right]);
}

export type SubjectStat = { subject: string; questions: number; quizzes: number; right: number; rate: number | null };
export type WeakTopic = { subject: string; topic: string; quizzes: number; wrong: number; asks: number; rate: number | null; score: number };

/** Ders bazında soru ve yoklama başarısı; zorlanılan konular (son 90 gün). */
export async function analysis(userId: string): Promise<{ subjects: SubjectStat[]; weak: WeakTopic[]; quizzes: number; rate: number | null }> {
  const { rows: h } = await q(
    `SELECT subject, topic, COUNT(*) AS n, SUM(asks) AS asks FROM history
     WHERE user_id = $1 AND ok AND created_at > NOW() - INTERVAL '90 days' GROUP BY subject, topic`, [userId]);
  const { rows: z } = await q(
    `SELECT subject, topic, COUNT(*) AS n, SUM(CASE WHEN first_try THEN 1 ELSE 0 END) AS ok FROM quiz_log
     WHERE user_id = $1 AND created_at > NOW() - INTERVAL '90 days' GROUP BY subject, topic`, [userId]);
  const subj = new Map<string, SubjectStat>(), top = new Map<string, WeakTopic>();
  const S = (s: string) => subj.get(s) || (subj.set(s, { subject: s, questions: 0, quizzes: 0, right: 0, rate: null }), subj.get(s)!);
  const T = (s: string, t: string) => { const k = s + "|" + t; return top.get(k) || (top.set(k, { subject: s, topic: t, quizzes: 0, wrong: 0, asks: 0, rate: null, score: 0 }), top.get(k)!); };
  for (const r of h) { const s = r.subject || "Diğer"; S(s).questions += Number(r.n); if (r.topic) T(s, r.topic).asks += Number(r.asks || 0); }
  for (const r of z) {
    const s = r.subject || "Diğer", n = Number(r.n), ok = Number(r.ok);
    const x = S(s); x.quizzes += n; x.right += ok;
    if (r.topic) { const t = T(s, r.topic); t.quizzes += n; t.wrong += n - ok; }
  }
  for (const x of subj.values()) x.rate = x.quizzes ? Math.round((x.right / x.quizzes) * 100) : null;
  const weak = [...top.values()].map((t) => ({ ...t, rate: t.quizzes ? Math.round(((t.quizzes - t.wrong) / t.quizzes) * 100) : null, score: t.wrong * 2 + t.asks }))
    .filter((t) => t.wrong >= 2 || (t.wrong >= 1 && t.asks >= 1) || t.asks >= 3)
    .sort((a, b) => b.score - a.score).slice(0, 6);
  const all = [...subj.values()];
  const quizzes = all.reduce((a, x) => a + x.quizzes, 0), right = all.reduce((a, x) => a + x.right, 0);
  return { subjects: all.filter((x) => x.questions || x.quizzes).sort((a, b) => b.questions + b.quizzes - (a.questions + a.quizzes)), weak, quizzes, rate: quizzes ? Math.round((right / quizzes) * 100) : null };
}
