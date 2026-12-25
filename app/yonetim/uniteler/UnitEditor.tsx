"use client";

import { useEffect, useMemo, useState } from "react";
import type { Unit, LessonStatus } from "@/lib/units";

type PlanInfo = { id: string; name: string; topics: boolean; active: boolean };
type DTopic = { key: string; id?: number; title: string; active: boolean; lesson: LessonStatus };
type DUnit = { key: string; id?: number; exam: string; subject: string; grade: number | null; title: string; active: boolean; plans: string[]; topics: DTopic[] };

const EXAMS = ["LGS", "TYT", "AYT", "YDT"];
const LESSON_LABEL: Record<LessonStatus, string> = { none: "Hazır ders yok", draft: "Taslak", published: "Yayında", both: "Yayında · yeni taslak" };

let seq = 0;
const k = () => `n${++seq}`;
const toDraft = (us: Unit[]): DUnit[] => us.map((u) => ({ ...u, key: `u${u.id}`, plans: [...u.plans], topics: u.topics.map((t) => ({ ...t, key: `t${t.id}` })) }));
const strip = (us: DUnit[]) => us.map(({ key, topics, ...u }) => ({ ...u, title: u.title.trim(), subject: u.subject.trim(), exam: u.exam.trim(),
  topics: topics.map(({ key, lesson, ...t }) => ({ ...t, title: t.title.trim() })).filter((t) => t.title) }));

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a;
}
const label = (u: { exam: string; subject: string; grade: number | null }) => `${u.exam} · ${u.subject}${u.grade ? ` · ${u.grade}. sınıf` : ""}`;

export default function UnitEditor({ units, plans }: { units: Unit[]; plans: PlanInfo[] }) {
  const [saved, setSaved] = useState(() => toDraft(units));
  const [list, setList] = useState(() => toDraft(units));
  const [open, setOpen] = useState<string | null>(null);
  const [newTopic, setNewTopic] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [examF, setExamF] = useState(() => units[0]?.exam || "");
  const [subjectF, setSubjectF] = useState("");
  const [search, setSearch] = useState("");

  const dirty = JSON.stringify(strip(list)) !== JSON.stringify(strip(saved));
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const exams = useMemo(() => [...new Set([...list.map((u) => u.exam), ...EXAMS.filter((e) => list.some((u) => u.exam === e))])], [list]);
  const subjects = useMemo(() => [...new Set(list.filter((u) => !examF || u.exam === examF).map((u) => u.subject))], [list, examF]);
  const allSubjects = useMemo(() => [...new Set(list.map((u) => u.subject))], [list]);
  const s = search.trim().toLocaleLowerCase("tr");
  const visible = list.filter((u) => (!examF || u.exam === examF) && (!subjectF || u.subject === subjectF)
    && (!s || u.title.toLocaleLowerCase("tr").includes(s) || u.topics.some((t) => t.title.toLocaleLowerCase("tr").includes(s))));

  const upd = (key: string, patch: Partial<DUnit>) => { setMsg(null); setList((l) => l.map((u) => (u.key === key ? { ...u, ...patch } : u))); };
  const updTopics = (key: string, f: (t: DTopic[]) => DTopic[]) => { setMsg(null); setList((l) => l.map((u) => (u.key === key ? { ...u, topics: f(u.topics) } : u))); };
  // Görünen listede komşusuyla yer değiştir (filtre açıkken de doğru çalışır).
  const moveUnit = (u: DUnit, d: -1 | 1) => {
    const vi = visible.indexOf(u), other = visible[vi + d];
    if (!other) return;
    setList((l) => { const a = [...l]; const i = a.indexOf(u), j = a.indexOf(other); [a[i], a[j]] = [a[j], a[i]]; return a; });
  };

  const summary = useMemo(() => plans.map((p) => ({ ...p, count: list.filter((u) => u.active && u.plans.includes(p.id) && u.topics.some((t) => t.active && t.title.trim())).length })), [list, plans]);
  const readyCount = list.reduce((n, u) => n + u.topics.filter((t) => t.lesson === "published" || t.lesson === "both").length, 0);
  const topicCount = list.reduce((n, u) => n + u.topics.length, 0);

  function addUnit() {
    const ref = visible[visible.length - 1] || list[list.length - 1];
    const u: DUnit = { key: k(), exam: examF || ref?.exam || "LGS", subject: subjectF || ref?.subject || "", grade: ref && ref.exam === (examF || ref.exam) ? ref.grade : null,
      title: "", active: true, plans: plans.filter((p) => p.topics).map((p) => p.id), topics: [] };
    setSearch("");
    setList((l) => [...l, u]); setOpen(u.key); setMsg(null);
    setTimeout(() => document.getElementById(`title-${u.key}`)?.focus(), 30);
  }
  function delUnit(u: DUnit) {
    const ready = u.topics.filter((t) => t.lesson !== "none").length;
    if ((u.topics.length || ready) && !confirm(`"${u.title || "Adsız ünite"}" ve içindeki ${u.topics.length} konu${ready ? ` (${ready} hazır ders dahil)` : ""} silinsin mi? Kaydedene kadar geri alabilirsin.`)) return;
    setList((l) => l.filter((x) => x.key !== u.key)); setMsg(null);
  }
  function addTopic(u: DUnit) {
    const t = (newTopic[u.key] || "").trim();
    if (!t) return;
    updTopics(u.key, (ts) => [...ts, { key: k(), title: t, active: true, lesson: "none" }]);
    setNewTopic((n) => ({ ...n, [u.key]: "" }));
  }

  async function save() {
    const bad = list.find((u) => !u.title.trim() || !u.subject.trim());
    if (bad) { setExamF(bad.exam); setSubjectF(""); setSearch(""); setOpen(bad.key); setMsg({ kind: "err", text: "Adı ya da dersi boş bir ünite var; doldur ya da üniteyi sil." }); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/admin/units", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ units: strip(list) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || "Kaydedilemedi.");
      const fresh = toDraft(j.units);
      const idx = list.findIndex((u) => u.key === open);
      setSaved(fresh); setList(fresh); setOpen(idx >= 0 ? fresh[idx]?.key ?? null : null);
      setMsg({ kind: "ok", text: "Üniteler kaydedildi." });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Kaydedilemedi." });
    } finally { setBusy(false); }
  }

  let lastGroup = "";
  return (
    <div className="ue">
      <div className="ue-sum">
        {summary.map((p) => (
          <div key={p.id} className={`ue-pill ${!p.topics ? "warn" : ""}`}>
            <b>{p.name}</b>
            {p.topics ? <span>{p.count} ünite açık</span> : <span>Konu anlatımı yetkisi kapalı — <a href="/yonetim/paketler">Paketler</a>'den açabilirsin</span>}
          </div>
        ))}
        <div className="ue-pill"><b>Hazır ders</b><span>{readyCount} / {topicCount} konu</span></div>
      </div>

      <div className="ue-filters">
        <div className="pe-tabs" role="tablist" aria-label="Sınav">
          {exams.map((e) => (
            <button key={e} type="button" role="tab" aria-selected={examF === e} className={examF === e ? "on" : ""} onClick={() => { setExamF(e); setSubjectF(""); }}>{e}</button>
          ))}
          <button type="button" role="tab" aria-selected={examF === ""} className={examF === "" ? "on" : ""} onClick={() => { setExamF(""); setSubjectF(""); }}>Tümü</button>
        </div>
        <label className="ue-sel">Ders
          <select value={subjectF} onChange={(e) => setSubjectF(e.target.value)}>
            <option value="">Bütün dersler</option>
            {subjects.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className="ue-sel grow">Ara
          <input type="search" value={search} placeholder="Ünite ya da konu adı" onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      <datalist id="exam-list">{EXAMS.map((e) => <option key={e} value={e} />)}</datalist>
      <datalist id="subject-list">{allSubjects.map((x) => <option key={x} value={x} />)}</datalist>

      <ol className="ue-list">
        {visible.map((u, i) => {
          const isOpen = open === u.key;
          const activeTopics = u.topics.filter((t) => t.active && t.title.trim()).length;
          const ready = u.topics.filter((t) => t.lesson === "published" || t.lesson === "both").length;
          const g = label(u);
          const head = g !== lastGroup ? (lastGroup = g, <li key={`g-${u.key}`} className="ue-group" aria-hidden="true">{g}</li>) : null;
          return [head,
            <li key={u.key} className={`ue-unit card ${u.active ? "" : "off"}`}>
              <div className="ue-head">
                <button type="button" className="ue-toggle" aria-expanded={isOpen} aria-controls={`body-${u.key}`} onClick={() => setOpen(isOpen ? null : u.key)}>
                  <span className="n">{list.indexOf(u) + 1}</span>
                  <span className="t">{u.title.trim() || <i>Adsız ünite</i>}</span>
                  <span className="meta">{activeTopics} konu · {ready} hazır ders{!u.active && " · yayında değil"}</span>
                  <span className="chev" aria-hidden="true">{isOpen ? "▴" : "▾"}</span>
                </button>
                <div className="ue-plans" role="group" aria-label={`${u.title || "Ünite"} hangi paketlerde açık`}>
                  {plans.map((p) => (
                    <label key={p.id} className={`chip ${u.plans.includes(p.id) ? "on" : ""}`} title={p.topics ? "" : `${p.name} paketinde konu anlatımı yetkisi kapalı`}>
                      <input type="checkbox" checked={u.plans.includes(p.id)}
                        onChange={(e) => upd(u.key, { plans: e.target.checked ? [...u.plans, p.id] : u.plans.filter((x) => x !== p.id) })} />
                      {p.name}{!p.topics && " ⚠"}
                    </label>
                  ))}
                </div>
                <div className="ue-tools">
                  <button type="button" className="ic" aria-label="Üniteyi yukarı taşı" disabled={i === 0} onClick={() => moveUnit(u, -1)}>↑</button>
                  <button type="button" className="ic" aria-label="Üniteyi aşağı taşı" disabled={i === visible.length - 1} onClick={() => moveUnit(u, 1)}>↓</button>
                  <button type="button" className="ic del" aria-label="Üniteyi sil" onClick={() => delUnit(u)}>✕</button>
                </div>
              </div>

              {isOpen && (
                <div className="ue-body" id={`body-${u.key}`}>
                  <div className="form">
                    <div className="ue-row">
                      <label className="grow">Ünite adı<input id={`title-${u.key}`} type="text" value={u.title} maxLength={80} onChange={(e) => upd(u.key, { title: e.target.value })} /></label>
                      <label>Sınav<input type="text" list="exam-list" value={u.exam} maxLength={20} onChange={(e) => upd(u.key, { exam: e.target.value })} /></label>
                      <label>Ders<input type="text" list="subject-list" value={u.subject} maxLength={60} onChange={(e) => upd(u.key, { subject: e.target.value })} /></label>
                      <label className="sm">Sınıf<input type="text" inputMode="numeric" placeholder="—" value={u.grade ?? ""} onChange={(e) => upd(u.key, { grade: Number(e.target.value.replace(/\D/g, "")) || null })} /></label>
                    </div>
                    <label className="check"><input type="checkbox" checked={u.active} onChange={(e) => upd(u.key, { active: e.target.checked })} />
                      <span><b>Yayında</b> — kapatırsan ünite öğrencilere hiç görünmez.</span></label>
                  </div>
                  <h3>Konular</h3>
                  <ol className="items">
                    {u.topics.map((t, j) => (
                      <li key={t.key} className={t.active ? "" : "off"}>
                        <input type="text" aria-label={`Konu ${j + 1}`} value={t.title} maxLength={120}
                          onChange={(e) => updTopics(u.key, (ts) => ts.map((x) => (x.key === t.key ? { ...x, title: e.target.value } : x)))} />
                        {t.id ? (
                          <a className={`lesson-chip ${t.lesson}`} href={`/uygulama?hazirla=${t.id}`} target="_blank" rel="noopener"
                            title="Hazır dersi hazırla, önizle ve yayınla (yeni sekmede açılır)">{LESSON_LABEL[t.lesson]} ›</a>
                        ) : <span className="lesson-chip none" title="Hazır ders için önce kaydet">Kaydedilmedi</span>}
                        <label className="mini" title="Yayında"><input type="checkbox" checked={t.active}
                          onChange={(e) => updTopics(u.key, (ts) => ts.map((x) => (x.key === t.key ? { ...x, active: e.target.checked } : x)))} /> Yayında</label>
                        <button type="button" className="ic" aria-label="Konuyu yukarı taşı" disabled={j === 0} onClick={() => updTopics(u.key, (ts) => move(ts, j, -1))}>↑</button>
                        <button type="button" className="ic" aria-label="Konuyu aşağı taşı" disabled={j === u.topics.length - 1} onClick={() => updTopics(u.key, (ts) => move(ts, j, 1))}>↓</button>
                        <button type="button" className="ic del" aria-label="Konuyu sil" onClick={() => {
                          if (t.lesson !== "none" && !confirm(`"${t.title}" konusunun hazır dersi de silinecek. Emin misin?`)) return;
                          updTopics(u.key, (ts) => ts.filter((x) => x.key !== t.key));
                        }}>✕</button>
                      </li>
                    ))}
                    {u.topics.length === 0 && <li className="empty">Henüz konu yok. Konusu olmayan ünite öğrencilere görünmez.</li>}
                  </ol>
                  <form className="add" onSubmit={(e) => { e.preventDefault(); addTopic(u); }}>
                    <input type="text" value={newTopic[u.key] || ""} maxLength={120} placeholder="Yeni konu yaz…" aria-label="Yeni konu"
                      onChange={(e) => setNewTopic((n) => ({ ...n, [u.key]: e.target.value }))} />
                    <button className="btn ghost" type="submit" disabled={!(newTopic[u.key] || "").trim()}>Konu ekle</button>
                  </form>
                </div>
              )}
            </li>];
        })}
        {visible.length === 0 && <li className="empty ue-none">Bu filtreye uyan ünite yok.</li>}
      </ol>
      <button type="button" className="btn ghost ue-addunit" onClick={addUnit}>+ Yeni ünite{examF ? ` (${examF}${subjectF ? ` · ${subjectF}` : ""})` : ""}</button>

      <div className={`ue-bar ${dirty || msg ? "show" : ""}`} role="region" aria-label="Kaydet">
        <div className="wrap">
          <span className={msg ? `m ${msg.kind}` : "m"} role="status">{msg ? msg.text : dirty ? "Kaydedilmemiş değişiklikler var." : ""}</span>
          <button className="btn ghost" type="button" disabled={!dirty || busy} onClick={() => { setList(saved); setMsg(null); }}>Vazgeç</button>
          <button className="btn red" type="button" disabled={!dirty || busy} onClick={save}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
        </div>
      </div>
    </div>
  );
}
