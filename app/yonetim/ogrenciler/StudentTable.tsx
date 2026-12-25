"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ScheduleEditor from "@/app/programim/ScheduleEditor";

type Slot = { d: number; t: string };
export type Row = {
  id: string; name: string; email: string; joined: string;
  plan: string | null; planName: string | null; endsAt: string | null; weekUsed: number; weekLimit: number;
  slots: Slot[]; locked: boolean; lastActive: string | null;
  report: { done: number; total: number; missed: number; streak: number; days: { d: number; status: string }[] } | null;
};

const SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const ICON: Record<string, string> = { done: "✓", missed: "✕", today: "●", upcoming: "○" };
const FILTERS = [["all", "Tümü"], ["behind", "Geride"], ["none", "Programı yok"], ["paid", "Paketli"]] as const;
const dm = (d: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" }).format(new Date(d.length === 10 ? `${d}T12:00:00Z` : d));

function status(r: Row) {
  if (!r.report) return { key: "none", label: "Programı yok" };
  if (r.report.missed > 0) return { key: "behind", label: `${r.report.missed} ders kaçırdı` };
  return { key: "ok", label: "Programına uyuyor" };
}

export default function StudentTable({ rows, today }: { rows: Row[]; today: string }) {
  const router = useRouter();
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("all");
  const [qText, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [lockMsg, setLockMsg] = useState<Record<string, string>>({});
  const [locks, setLocks] = useState<Record<string, boolean>>({});
  const isLocked = (r: Row) => locks[r.id] ?? r.locked;

  const counts = useMemo(() => ({
    all: rows.length, behind: rows.filter((r) => status(r).key === "behind").length,
    none: rows.filter((r) => !r.report).length, paid: rows.filter((r) => r.plan).length,
  }), [rows]);
  const s = qText.trim().toLocaleLowerCase("tr");
  const shown = rows.filter((r) => (f === "all" || (f === "paid" ? !!r.plan : status(r).key === f))
    && (!s || r.name.toLocaleLowerCase("tr").includes(s) || r.email.toLowerCase().includes(s)));

  async function setLock(r: Row, locked: boolean) {
    setLockMsg((m) => ({ ...m, [r.id]: "" }));
    setLocks((l) => ({ ...l, [r.id]: locked }));
    const res = await fetch(`/api/admin/schedule/${r.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locked }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) setLocks((l) => ({ ...l, [r.id]: !locked }));
    setLockMsg((m) => ({ ...m, [r.id]: res.ok ? (locked ? "Program kilitlendi." : "Kilit kaldırıldı.") : j.message || "Kaydedilemedi." }));
    if (res.ok) router.refresh();
  }

  return (
    <div className="st">
      <div className="ue-filters">
        <div className="pe-tabs" role="tablist" aria-label="Filtre">
          {FILTERS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={f === k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{label} <small>{counts[k]}</small></button>
          ))}
        </div>
        <label className="ue-sel grow">Ara<input type="search" value={qText} placeholder="Ad ya da e-posta" onChange={(e) => setQ(e.target.value)} /></label>
      </div>

      <div className="st-wrap">
        <table className="st-table">
          <thead><tr><th>Öğrenci</th><th>Paket</th><th>Bu hafta</th><th>Durum</th><th>Seri</th><th>Son etkinlik</th><th aria-label="Ayrıntı" /></tr></thead>
          <tbody>
            {shown.map((r) => {
              const st = status(r), isOpen = open === r.id;
              return (
                <Fragment key={r.id}>
                  <tr className={isOpen ? "open" : ""}>
                    <td><b>{r.name}</b><small>{r.email}</small></td>
                    <td>{r.planName ? <><b>{r.planName}</b><small>{dm(r.endsAt!)}'a kadar · {r.weekUsed}/{r.weekLimit} soru</small></> : <span className="mute">Paket yok</span>}</td>
                    <td>{r.report ? (
                      <span className="st-days" aria-label={`Bu hafta ${r.report.done} / ${r.report.total} ders`}>
                        {SHORT.map((n, i) => {
                          const x = r.report!.days.find((y) => y.d === i + 1);
                          return <span key={i} className={x ? x.status : "off"} title={`${n}: ${x ? x.status : "ders yok"}`}>{x ? ICON[x.status] : "·"}</span>;
                        })}
                        <em>{r.report.done}/{r.report.total}</em>
                      </span>) : <span className="mute">—</span>}</td>
                    <td><span className={`st-chip ${st.key}`}>{st.label}</span>{isLocked(r) && <span className="st-chip lock">Kilitli</span>}</td>
                    <td>{r.report?.streak ? `🔥 ${r.report.streak}` : <span className="mute">—</span>}</td>
                    <td>{r.lastActive ? (r.lastActive === today ? "Bugün" : dm(r.lastActive)) : <span className="mute">Hiç</span>}</td>
                    <td><button type="button" className="btn ghost sm" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>{isOpen ? "Kapat" : "Program"}</button></td>
                  </tr>
                  {isOpen && (
                    <tr className="st-detail"><td colSpan={7}>
                      <div className="st-edit">
                        <div>
                          <h3>{r.name} · ders programı</h3>
                          <p className="sub">Yönetici olarak haftalık sınır olmadan düzenleyebilirsin. Kilitlersen öğrenci programını değiştiremez.</p>
                          <ScheduleEditor initial={r.slots.length ? r.slots : null} maxDays={7} canChange why={null}
                            saveUrl={`/api/admin/schedule/${r.id}`} extra={{ locked: isLocked(r) }} onSaved={() => router.refresh()} />
                        </div>
                        <div className="st-side">
                          <label className="check"><input type="checkbox" checked={isLocked(r)} onChange={(e) => setLock(r, e.target.checked)} />
                            <span><b>Programı kilitle</b> — öğrenci değiştiremez.</span></label>
                          {lockMsg[r.id] && <p className="sub" role="status">{lockMsg[r.id]}</p>}
                          <p className="sub">Üyelik: {dm(r.joined)}</p>
                        </div>
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={7} className="mute">Bu filtreye uyan öğrenci yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
