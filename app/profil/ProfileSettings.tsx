"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const GRADES: [string, string][] = [["", "Seç"], ["5", "5. sınıf"], ["6", "6. sınıf"], ["7", "7. sınıf"], ["8", "8. sınıf"], ["9", "9. sınıf"], ["10", "10. sınıf"], ["11", "11. sınıf"], ["12", "12. sınıf"], ["mezun", "Mezun"]];
const GOALS: [string, string][] = [["", "Seç"], ["LGS", "LGS hazırlık"], ["TYT", "TYT hazırlık"], ["AYT", "AYT hazırlık"], ["okul", "Okul derslerine destek"]];
type Msg = { kind: "ok" | "err"; text: string } | null;

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || "Kaydedilemedi.");
}

export default function ProfileSettings({ initial, email }: { initial: { name: string; grade: string; goal: string }; email: string }) {
  const router = useRouter();
  const [f, setF] = useState(initial), [saved, setSaved] = useState(initial);
  const [m1, setM1] = useState<Msg>(null), [busy1, setBusy1] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [m2, setM2] = useState<Msg>(null), [busy2, setBusy2] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);

  async function saveInfo(e: React.FormEvent) {
    e.preventDefault(); setBusy1(true); setM1(null);
    try { await send("/api/profile", "PUT", f); setSaved(f); setM1({ kind: "ok", text: "Bilgilerin kaydedildi." }); router.refresh(); }
    catch (x) { setM1({ kind: "err", text: (x as Error).message }); }
    setBusy1(false);
  }
  async function savePw(e: React.FormEvent) {
    e.preventDefault(); setM2(null);
    if (pw.next !== pw.again) return setM2({ kind: "err", text: "Yeni şifreler aynı değil." });
    setBusy2(true);
    try { await send("/api/profile/password", "POST", { current: pw.current, next: pw.next }); setPw({ current: "", next: "", again: "" }); setM2({ kind: "ok", text: "Şifren değiştirildi." }); }
    catch (x) { setM2({ kind: "err", text: (x as Error).message }); }
    setBusy2(false);
  }

  return (
    <div className="pf-forms">
      <form onSubmit={saveInfo} className="pf-form" aria-labelledby="pf-f1">
        <h3 id="pf-f1">Bilgilerim</h3>
        <label>Ad soyad<input value={f.name} maxLength={80} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label>E-posta<input value={email} disabled /></label>
        <div className="two">
          <label>Sınıf<select value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}>{GRADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Hedef<select value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })}>{GOALS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        </div>
        <p className="hint">Öğretmen anlatımını sınıfına göre ayarlar; konu anlatımları hedef sınavınla açılır.</p>
        <div className="act">
          <button className="btn red sm" type="submit" disabled={!dirty || busy1}>{busy1 ? "Kaydediliyor…" : "Kaydet"}</button>
          {m1 && <span className={`m ${m1.kind}`} role="status">{m1.text}</span>}
        </div>
      </form>
      <form onSubmit={savePw} className="pf-form" aria-labelledby="pf-f2">
        <h3 id="pf-f2">Şifre değiştir</h3>
        <label>Mevcut şifre<input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
        <label>Yeni şifre<input type="password" autoComplete="new-password" minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
        <label>Yeni şifre (tekrar)<input type="password" autoComplete="new-password" minLength={8} value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></label>
        <div className="act">
          <button className="btn ghost sm" type="submit" disabled={busy2 || !pw.current || pw.next.length < 8}>{busy2 ? "Değiştiriliyor…" : "Şifreyi değiştir"}</button>
          {m2 && <span className={`m ${m2.kind}`} role="status">{m2.text}</span>}
        </div>
      </form>
    </div>
  );
}
