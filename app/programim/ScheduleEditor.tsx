"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Slot = { d: number; t: string };
const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const SUGGEST: Slot[] = [1, 2, 3, 4, 5].map((d) => ({ d, t: "19:00" }));   // ilk kez: hafta içi her akşam

export default function ScheduleEditor({ initial, maxDays, canChange, why, saveUrl = "/api/schedule", extra, onSaved }:
  { initial: Slot[] | null; maxDays: number; canChange: boolean; why: string | null; saveUrl?: string;
    extra?: Record<string, unknown>; onSaved?: () => void }) {
  const router = useRouter();
  const start = initial && initial.length ? initial : SUGGEST.slice(0, maxDays);
  const [on, setOn] = useState<Record<number, boolean>>(() => Object.fromEntries(DAYS.map((_, i) => [i + 1, start.some((s) => s.d === i + 1)])));
  const [time, setTime] = useState<Record<number, string>>(() => Object.fromEntries(DAYS.map((_, i) => [i + 1, start.find((s) => s.d === i + 1)?.t || "19:00"])));
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const count = Object.values(on).filter(Boolean).length;
  const slots = DAYS.map((_, i) => i + 1).filter((d) => on[d]).map((d) => ({ d, t: time[d] }));
  const changed = !initial || JSON.stringify(slots) !== JSON.stringify(initial);

  async function save() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(saveUrl, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slots, ...extra }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || "Kaydedilemedi.");
      setMsg({ kind: "ok", text: "Programın kaydedildi ve hemen geçerli oldu." });
      onSaved ? onSaved() : router.refresh();
    } catch (e) { setMsg({ kind: "err", text: e instanceof Error ? e.message : "Kaydedilemedi." }); }
    finally { setBusy(false); }
  }

  return (
    <div className="se">
      {why && <div className="pg-msg warn">{why}</div>}
      <ul className="se-days">
        {DAYS.map((name, i) => {
          const d = i + 1, full = !on[d] && count >= maxDays;
          return (
            <li key={d} className={on[d] ? "on" : ""}>
              <label className="se-day">
                <input type="checkbox" checked={on[d]} disabled={!canChange || full}
                  onChange={(e) => { setMsg(null); setOn((o) => ({ ...o, [d]: e.target.checked })); }} />
                <span>{name}</span>
              </label>
              <input type="time" step={900} aria-label={`${name} ders saati`} value={time[d]} disabled={!canChange || !on[d]}
                onChange={(e) => { setMsg(null); setTime((t) => ({ ...t, [d]: e.target.value })); }} />
              {full && <small>En fazla {maxDays} gün</small>}
            </li>
          );
        })}
      </ul>
      <div className="se-foot">
        <span className={count > maxDays ? "bad" : ""}>{count} / {maxDays} gün seçildi</span>
        <button className="btn red" type="button" disabled={!canChange || busy || count === 0 || count > maxDays || !changed} onClick={save}>
          {busy ? "Kaydediliyor…" : initial ? "Programı kaydet" : "Programı oluştur"}</button>
      </div>
      {msg && <div className={`pg-msg ${msg.kind === "ok" ? "ok" : "warn"}`} role="status">{msg.text}</div>}
    </div>
  );
}
