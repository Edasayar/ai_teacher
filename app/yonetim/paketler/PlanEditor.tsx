"use client";

import { useEffect, useMemo, useState } from "react";
import type { Plan, CapKey } from "@/lib/plans";

type Cap = { key: CapKey; label: string; desc: string };
type Draft = Omit<Plan, "updatedAt"> & { priceText: string; daysText: string; weeklyText: string; schedDaysText: string; bonusText: string };

const toDraft = (p: Plan): Draft => ({ ...p, features: [...p.features], caps: { ...p.caps },
  priceText: String(p.price), daysText: String(p.days), weeklyText: String(p.weeklyQuestions), schedDaysText: String(p.scheduleDays), bonusText: String(p.streakBonus) });

const tl = (n: number) => new Intl.NumberFormat("tr-TR").format(n);
const when = (d: string | null) => d ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(d)) : "hiç düzenlenmedi";

export default function PlanEditor({ plans, capabilities }: { plans: Plan[]; capabilities: Cap[] }) {
  const [saved, setSaved] = useState<Record<string, Plan>>(() => Object.fromEntries(plans.map((p) => [p.id, p])));
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries(plans.map((p) => [p.id, toDraft(p)])));
  const [sel, setSel] = useState(plans[0]?.id || "standard");
  const [newItem, setNewItem] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const d = drafts[sel];
  const dirtyOf = (id: string) => JSON.stringify(payload(drafts[id])) !== JSON.stringify(payload(toDraft(saved[id])));
  const dirty = d ? dirtyOf(sel) : false;
  const anyDirty = plans.some((p) => dirtyOf(p.id));

  // Kaydedilmemiş değişiklik varken sayfadan çıkılırsa uyar.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (anyDirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [anyDirty]);

  const set = (patch: Partial<Draft>) => { setMsg(null); setDrafts((all) => ({ ...all, [sel]: { ...all[sel], ...patch } })); };
  const setFeatures = (f: string[]) => set({ features: f });
  const move = (i: number, dir: -1 | 1) => {
    const f = [...d.features]; const j = i + dir;
    if (j < 0 || j >= f.length) return;
    [f[i], f[j]] = [f[j], f[i]]; setFeatures(f);
  };
  const addItem = (text: string) => {
    const t = text.trim();
    if (!t || d.features.length >= 15 || d.features.includes(t)) return;
    setFeatures([...d.features, t]); setNewItem("");
  };

  // Açık yetkilerden fiyat kartına henüz eklenmemiş olanlar öneri olarak çıkar.
  const suggestions = useMemo(() => d ? capabilities.filter((c) => d.caps[c.key] && !d.features.some((f) => f.toLocaleLowerCase("tr").includes(c.label.toLocaleLowerCase("tr")))) : [], [d, capabilities]);

  async function save() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/admin/plans/${sel}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(d)) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || "Kaydedilemedi.");
      setSaved((s) => ({ ...s, [sel]: j.plan })); setDrafts((all) => ({ ...all, [sel]: toDraft(j.plan) }));
      setMsg({ kind: "ok", text: `${j.plan.name} paketi kaydedildi.` });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Kaydedilemedi." });
    } finally { setBusy(false); }
  }

  if (!d) return null;
  const price = Number(d.priceText.replace(",", "."));

  return (
    <div className="pe">
      <div className="pe-tabs" role="tablist" aria-label="Paket seç">
        {plans.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={sel === p.id} className={sel === p.id ? "on" : ""}
            onClick={() => { setSel(p.id); setMsg(null); setNewItem(""); }}>
            {drafts[p.id].name || p.id}{dirtyOf(p.id) && <i aria-label="kaydedilmedi">•</i>}
          </button>
        ))}
      </div>

      <div className="pe-grid">
        <div className="pe-form">
          <section className="card">
            <h2>Genel</h2>
            <div className="form">
              <div className="row2">
                <label>Paket adı<input type="text" value={d.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} /></label>
                <label>Kart etiketi (isteğe bağlı)<input type="text" value={d.badge} maxLength={40} placeholder="ör. En çok tercih edilen" onChange={(e) => set({ badge: e.target.value })} /></label>
              </div>
              <div className="row3">
                <label>Fiyat (TL, KDV dahil)<input type="text" inputMode="decimal" value={d.priceText} onChange={(e) => set({ priceText: e.target.value })} /></label>
                <label>Süre (gün)<input type="text" inputMode="numeric" value={d.daysText} onChange={(e) => set({ daysText: e.target.value })} /></label>
                <label>Haftalık soru hakkı<input type="text" inputMode="numeric" value={d.weeklyText} onChange={(e) => set({ weeklyText: e.target.value })} /></label>
              </div>
              <label className="check"><input type="checkbox" checked={d.active} onChange={(e) => set({ active: e.target.checked })} />
                <span><b>Satışta</b> — kapatırsan paket sitede görünmez ve satın alınamaz. Mevcut aboneler süreleri bitene kadar kullanmaya devam eder.</span></label>
          </div>
          </section>

          <section className="card">
            <h2>Ders programı</h2>
            <p className="sub">Öğrenci Programım sayfasında ders günlerini ve saatini seçer; program otomatik onaylanır, haftada bir değiştirilebilir.</p>
            <div className="form">
              <div className="row3">
                <label>Programda en fazla gün<input type="text" inputMode="numeric" value={d.schedDaysText} onChange={(e) => set({ schedDaysText: e.target.value })} /></label>
                <label>Seri ödülü (ek soru)<input type="text" inputMode="numeric" value={d.bonusText} onChange={(e) => set({ bonusText: e.target.value })} /></label>
              </div>
              <p className="hint">Programındaki derslerin hepsini yapan öğrenci, sonraki hafta haftalık hakkına ek olarak bu kadar soru kazanır. 0 yazarsan ödül kapanır. Soru hakkı haftanın her günü kullanılabilir.</p>

            </div>
          </section>

          <section className="card">
            <h2>Yetkiler</h2>
            <p className="sub">Bu paketi alan öğrencinin uygulamada neleri kullanabileceği. Kapalı yetki sunucuda engellenir; değişiklik mevcut abonelere de hemen yansır.</p>
            <ul className="caps">
              {capabilities.map((c) => (
                <li key={c.key}>
                  <label className="tog">
                    <input type="checkbox" role="switch" checked={d.caps[c.key]} onChange={(e) => set({ caps: { ...d.caps, [c.key]: e.target.checked } })} />
                    <span className="knob" aria-hidden="true" />
                    <span><b>{c.label}</b><small>{c.desc}</small></span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2>Fiyat kartındaki maddeler</h2>
            <p className="sub">Paketler sayfasında ve ana sayfada görünen özellik listesi. Sırayı oklarla değiştirebilirsin.</p>
            <ol className="items">
              {d.features.map((f, i) => (
                <li key={i}>
                  <input type="text" aria-label={`Madde ${i + 1}`} value={f} maxLength={120}
                    onChange={(e) => { const x = [...d.features]; x[i] = e.target.value; setFeatures(x); }} />
                  <button type="button" className="ic" aria-label="Yukarı taşı" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="ic" aria-label="Aşağı taşı" disabled={i === d.features.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button type="button" className="ic del" aria-label="Maddeyi sil" onClick={() => setFeatures(d.features.filter((_, k) => k !== i))}>✕</button>
                </li>
              ))}
              {d.features.length === 0 && <li className="empty">Henüz madde yok.</li>}
            </ol>
            <form className="add" onSubmit={(e) => { e.preventDefault(); addItem(newItem); }}>
              <input type="text" value={newItem} maxLength={120} placeholder="Yeni madde yaz…" aria-label="Yeni madde" onChange={(e) => setNewItem(e.target.value)} />
              <button className="btn ghost" type="submit" disabled={!newItem.trim() || d.features.length >= 15}>Ekle</button>
            </form>
            {suggestions.length > 0 && (
              <div className="sugg"><span>Açık yetkilerden ekle:</span>
                {suggestions.map((c) => <button key={c.key} type="button" onClick={() => addItem(c.label)}>+ {c.label}</button>)}
              </div>
            )}
          </section>
        </div>

        <aside className="pe-side">
          <span className="eyebrow">Önizleme</span>
          <div className={`plan ${sel === "pro" ? "pro" : ""}`}>
            {d.badge.trim() && <span className="badge">{d.badge}</span>}
            <h3>{d.name || "—"}</h3>
            <div className="price">{Number.isFinite(price) ? tl(price) : "—"} TL <small>/ {d.daysText || "—"} gün</small></div>
            <div className="quota">Haftada {d.weeklyText || "—"} soru{Number(d.bonusText) > 0 ? ` · programına uyana +${d.bonusText}` : ""}</div>
            <ul>{d.features.filter((f) => f.trim()).map((f, i) => <li key={i}>{f}</li>)}</ul>
            {!d.active && <span className="off">Satışta değil</span>}
          </div>
          {msg && <div className={`alert ${msg.kind}`} role="status">{msg.text}</div>}
          <div className="pe-actions">
            <button className="btn red" type="button" disabled={!dirty || busy} onClick={save}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
            <button className="btn ghost" type="button" disabled={!dirty || busy} onClick={() => { setDrafts((all) => ({ ...all, [sel]: toDraft(saved[sel]) })); setMsg(null); }}>Vazgeç</button>
          </div>
          <span className="meta">Son kayıt: {when(saved[sel].updatedAt)}</span>
        </aside>
      </div>
    </div>
  );
}

function payload(d: Draft) {
  return {
    name: d.name.trim(), badge: d.badge.trim(), active: d.active, caps: d.caps,
    price: Number(d.priceText.replace(",", ".")), days: Number(d.daysText), weeklyQuestions: Number(d.weeklyText), streakBonus: Number(d.bonusText), scheduleDays: Number(d.schedDaysText),
    features: d.features.map((f) => f.trim()).filter(Boolean),
  };
}
