"use client";
import { useEffect, useRef, useState } from "react";
import type { HistoryItem } from "@/lib/history";
import { plainMath } from "@/lib/plain";

const KIND: Record<string, string> = { solve: "Soru", practice: "Benzer soru", topic: "Konu anlatımı" };
const FILTERS: [string, string][] = [["", "Tümü"], ["zor", "Zorlandıklarım"], ["foto", "Fotoğraflı"], ["konu", "Konu anlatımları"]];
const when = (d: string) => {
  const x = new Date(d), now = new Date();
  const day = (a: Date) => a.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
  const time = x.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  if (day(x) === day(now)) return `Bugün ${time}`;
  if (day(x) === day(new Date(now.getTime() - 864e5))) return `Dün ${time}`;
  return x.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: x.getFullYear() === now.getFullYear() ? undefined : "numeric", timeZone: "Europe/Istanbul" }) + ` · ${time}`;
};

export default function HistoryList({ initial, subjects, filters }: { initial: { items: HistoryItem[]; more: boolean }; subjects: { subject: string; n: number }[]; filters: { search: string; filter: string; subject: string } }) {
  const [items, setItems] = useState(initial.items), [more, setMore] = useState(initial.more);
  const [ders, setDers] = useState(filters.subject), [filtre, setFiltre] = useState(filters.filter), [ara, setAra] = useState(filters.search);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const first = useRef(true);

  async function load(reset: boolean) {
    setBusy(true); setErr("");
    const p = new URLSearchParams();
    if (ders) p.set("ders", ders); if (filtre) p.set("filtre", filtre); if (ara.trim()) p.set("ara", ara.trim());
    if (!reset && items.length) p.set("once", items[items.length - 1].createdAt);
    try {
      const r = await fetch(`/api/history?${p}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message);
      setItems(reset ? d.items : [...items, ...d.items]); setMore(d.more);
    } catch (e) { setErr((e as Error).message || "Yüklenemedi."); }
    setBusy(false);
  }
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => load(true), ara ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ders, filtre, ara]);

  async function remove(id: string) {
    if (!confirm("Bu kayıt geçmişinden silinsin mi?")) return;
    const r = await fetch(`/api/history/${id}`, { method: "DELETE" });
    if (r.ok) setItems(items.filter((x) => x.id !== id));
  }

  const empty = !items.length && !busy;
  return (
    <>
      <div className="hs-bar" role="search">
        <input type="search" placeholder="Soru ya da konu ara…" value={ara} onChange={(e) => setAra(e.target.value)} aria-label="Geçmişte ara" />
        <select value={ders} onChange={(e) => setDers(e.target.value)} aria-label="Ders">
          <option value="">Bütün dersler</option>
          {subjects.map((s) => <option key={s.subject} value={s.subject}>{s.subject} ({s.n})</option>)}
        </select>
        <div className="hs-chips" role="group" aria-label="Filtre">
          {FILTERS.map(([v, t]) => <button key={v} type="button" className={filtre === v ? "on" : ""} aria-pressed={filtre === v} onClick={() => setFiltre(v)}>{t}</button>)}
        </div>
      </div>
      {err && <div className="alert err">{err}</div>}
      {empty && (
        <div className="card hs-empty">
          {ders || filtre || ara ? <p>Bu filtreyle eşleşen kayıt yok.</p>
            : <><p><b>Henüz geçmişin boş.</b> Tahtada çözdürdüğün sorular ve izlediğin konular burada birikir.</p><a className="btn red sm" href="/uygulama">İlk sorunu sor</a></>}
        </div>
      )}
      <ul className="hs-list">
        {items.map((x) => (
          <li key={x.id} className="hs-item">
            <div className="hs-top">
              <span className={`hs-kind ${x.kind}`}>{KIND[x.kind] || x.kind}</span>
              {x.subject && <span className="hs-subj">{x.subject}</span>}
              <span className="hs-when">{when(x.createdAt)}</span>
            </div>
            <div className="hs-body">
              <div className="hs-text">
                {x.topic && x.kind !== "topic" && <span className="hs-topic">{x.topic}</span>}
                <p className="hs-q">{plainMath(x.question) || "Soru metni yok"}</p>
              </div>
              {x.hasImage && <img className="hs-img" src={`/api/history/${x.id}/image`} alt="Soru fotoğrafı" loading="lazy" />}
            </div>
            <div className="hs-foot">
              <span className="hs-res">
                {x.answer && x.kind !== "topic" && <span>Cevap: <b>{plainMath(x.answer).slice(0, 30)}</b></span>}
                {x.quizRight + x.quizWrong > 0 && <span className={x.quizWrong ? "warn" : "ok"}>Yoklama {x.quizRight}/{x.quizRight + x.quizWrong}</span>}
                {x.asks > 0 && <span className="warn">{x.asks} kez araya girdin</span>}
              </span>
              <span className="hs-act">
                <button type="button" className="hs-del" onClick={() => remove(x.id)} aria-label="Kaydı sil" title="Sil">Sil</button>
                <a className="btn red sm" href={`/uygulama?gecmis=${x.id}`}>▶ Tahtada izle</a>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {more && <div className="hs-more"><button className="btn ghost sm" type="button" disabled={busy} onClick={() => load(false)}>{busy ? "Yükleniyor…" : "Daha fazla göster"}</button></div>}
    </>
  );
}
