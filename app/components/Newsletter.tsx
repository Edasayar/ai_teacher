"use client";
import { useState } from "react";
import Link from "next/link";

const CONSENT = "Kampanya, duyuru ve haberlerden e-posta ile haberdar olmak istiyorum.";

export default function Newsletter() {
  const [email, setEmail] = useState(""), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    if (!ok) { setMsg({ k: "err", t: "Abone olmak için onay kutusunu işaretle." }); return; }
    setBusy(true);
    const r = await fetch("/api/abone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, consent: true }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) { setMsg({ k: "err", t: j.message || "Bağlantı sorunu, tekrar dene." }); return; }
    setMsg({ k: "ok", t: j.state === "active" ? "Bu adres zaten abone. Haberleri kaçırmayacaksın."
      : j.state === "wait" ? "Onay e-postasını az önce gönderdik; gelen kutunu (ve gereksiz klasörünü) kontrol et."
      : "Neredeyse tamam! Gelen kutuna gönderdiğimiz bağlantıyla aboneliğini onayla." });
    if (j.state !== "wait") setEmail("");
  }
  return (
    <section className="nl" id="abone" aria-labelledby="nl-h">
      <div className="wrap nl-in">
        <div className="nl-txt">
          <span className="nl-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
          </span>
          <div>
            <h2 id="nl-h">Kampanyaları ilk sen duy</h2>
            <p>İndirimler, yeni özellikler ve sınav dönemi ipuçları ayda birkaç e-posta. İstediğin an tek tıkla ayrılabilirsin.</p>
          </div>
        </div>
        <form className="nl-form" onSubmit={submit} noValidate>
          <div className="nl-row">
            <label className="sr" htmlFor="nl-email">E-posta adresin</label>
            <input id="nl-email" type="email" inputMode="email" autoComplete="email" required placeholder="E-posta adresin"
              value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
            <button className="btn red" type="submit" disabled={busy}>{busy ? "Gönderiliyor…" : "Abone ol"}</button>
          </div>
          <label className="nl-ok">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            <span>{CONSENT} <Link href="/kvkk">Aydınlatma metni</Link></span>
          </label>
          {msg && <p className={`nl-msg ${msg.k}`} role="status">{msg.t}</p>}
        </form>
      </div>
    </section>
  );
}
