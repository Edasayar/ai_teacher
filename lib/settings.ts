// Yöneticinin düzenlediği genel ayarlar (app_meta tablosunda).
import { q } from "./db";

export type ExamDates = Record<"LGS" | "TYT" | "AYT", string>;
// Resmî takvim: MEB 2027 LGS 13 Haziran; ÖSYM 2027-YKS TYT 19 Haziran, AYT 20 Haziran. Yönetim > Ayarlar'dan güncellenir.
export const DEFAULT_EXAM_DATES: ExamDates = { LGS: "2027-06-13", TYT: "2027-06-19", AYT: "2027-06-20" };

export async function getExamDates(): Promise<ExamDates> {
  const { rows } = await q("SELECT value FROM app_meta WHERE key = 'exam_dates'");
  try { return { ...DEFAULT_EXAM_DATES, ...(rows[0] ? JSON.parse(rows[0].value) : {}) }; } catch { return DEFAULT_EXAM_DATES; }
}

export function validateExamDates(b: any): { ok: true; dates: ExamDates } | { ok: false; message: string } {
  const out = {} as ExamDates;
  for (const k of ["LGS", "TYT", "AYT"] as const) {
    const v = String(b?.[k] ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v))) return { ok: false, message: `${k} için geçerli bir tarih gir.` };
    out[k] = v;
  }
  return { ok: true, dates: out };
}

export async function saveExamDates(d: ExamDates) {
  await q("INSERT INTO app_meta (key, value) VALUES ('exam_dates', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [JSON.stringify(d)]);
}

/** Bugünden sınava kalan gün (Türkiye saatine göre). Geçmişse null. */
export function daysUntil(date: string, today: string) {
  const d = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
  return d >= 0 ? d : null;
}
