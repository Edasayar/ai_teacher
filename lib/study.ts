// Günlük ders: sonuna kadar izlenen çözüm ve konu anlatımları puan getirir; hedefe ulaşınca o günün dersi tamamlanır.
import { q } from "./db";
import { LESSON_GOAL, TOPIC_POINTS } from "./config";
import { todayTR } from "./week";
import { dayPoints, weekReport } from "./schedule";
import { getTopic } from "./units";

/** Bir dersin sonuna gelindi. Aynı ders aynı gün bir kez sayılır. */
export async function logComplete(userId: string, ev: { hid?: string | null; topicId?: number | null; kind?: string }): Promise<boolean> {
  let ref: string | null = null, kind = "solve";
  if (ev.hid) {
    const { rows } = await q("SELECT kind FROM history WHERE id = $1 AND user_id = $2", [ev.hid, userId]);
    if (!rows[0]) return false;
    ref = `h:${ev.hid}`; kind = rows[0].kind;
  } else if (ev.topicId != null && Number.isInteger(ev.topicId)) {
    if (!(await getTopic(ev.topicId))) return false;
    ref = `t:${ev.topicId}`; kind = "topic";
  }
  if (!ref) return false;
  const points = kind === "topic" ? TOPIC_POINTS : 1;
  await q("INSERT INTO study_log (user_id, day, ref, kind, points) VALUES ($1, $2::date, $3, $4, $5) ON CONFLICT DO NOTHING",
    [userId, todayTR(), ref, kind, points]);
  return true;
}

/** Uygulamanın üst şeridi için bugünkü ders durumu ve ilerleme. */
export async function lessonInfo(userId: string) {
  const [r, points] = await Promise.all([weekReport(userId), dayPoints(userId)]);
  return r ? { today: r.today, done: r.done, total: r.total, missed: r.missed, streak: r.streak, points: Math.min(points, LESSON_GOAL), goal: LESSON_GOAL } : null;
}
