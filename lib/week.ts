// Tarih yardımcıları: her şey Türkiye saatine göre. Hafta pazartesi 00:00'da başlar.
const TZ = "Europe/Istanbul";

/** Bugünün tarihi (YYYY-MM-DD), Türkiye saatiyle. */
export function todayTR(at = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(at);
}

/** Türkiye saatiyle şu anki dakika (00:00'dan beri). */
export function minutesNowTR(at = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  return Number(p.find((x) => x.type === "hour")!.value) * 60 + Number(p.find((x) => x.type === "minute")!.value);
}

const asUTC = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(d: string, n: number) {
  const x = asUTC(d); x.setUTCDate(x.getUTCDate() + n); return fmt(x);
}

/** 1 Pazartesi … 7 Pazar */
export function weekdayOf(d: string) {
  return ((asUTC(d).getUTCDay() + 6) % 7) + 1;
}

/** O tarihin haftasının pazartesi günü. */
export function weekStart(d: string) {
  return addDays(d, 1 - weekdayOf(d));
}

export const DAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const DAY_SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/** "19:30" → 1170 */
export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
