"use client";
import { useState } from "react";
import Link from "next/link";

type St = "pending" | "active" | "unsub";
const Mail = () => (
  <span className="nl-ico" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
  </span>
);

export default function SubAction({ token, email, initial }: { token: string; email: string; initial: St }) {
  const [st, setSt] = useState<St>(initial), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [justDone, setJustDone] = useState(false);
  async function act(action: "confirm" | "unsub") {
    setBusy(true); setErr("");
    const r = await fetch(`/api/abone/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) { setErr(j.message || "İşlem yapılamadı, tekrar dene."); return; }
    setSt(j.status); setJustDone(true);
  }
  return (
    <div className="ab-card" role="status" aria-live="polite">
      <Mail />
      {st === "pending" && <>
        <h1>Aboneliğini onayla</h1>
        <p><span className="em">{email}</span> adresine kampanya, duyuru ve haberlerimizi göndermemizi onaylıyor musun?</p>
        <div className="row"><button className="btn red" onClick={() => act("confirm")} disabled={busy}>Evet, abone ol</button></div>
      </>}
      {st === "active" && <>
        <h1>{justDone ? "Aboneliğin onaylandı" : "Bültene abonesin"}</h1>
        <p>{justDone ? "Teşekkürler! Kampanya ve haberler" : "Kampanya ve haberler"} <span className="em">{email}</span> adresine gelecek.</p>
        <div className="row"><Link className="btn ghost" href="/">Anasayfaya dön</Link></div>
        <p className="small"><button type="button" onClick={() => act("unsub")} disabled={busy}>Abonelikten çık</button></p>
      </>}
      {st === "unsub" && <>
        <h1>{justDone ? "Abonelikten çıktın" : "Abone değilsin"}</h1>
        <p><span className="em">{email}</span> adresine artık bülten göndermeyeceğiz.</p>
        <div className="row">
          <Link className="btn ghost" href="/">Anasayfaya dön</Link>
          <button className="btn red" onClick={() => act("confirm")} disabled={busy}>Yeniden abone ol</button>
        </div>
      </>}
      {err && <p className="nl-msg err" style={{ marginTop: 14 }}>{err}</p>}
    </div>
  );
}
