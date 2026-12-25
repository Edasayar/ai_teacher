"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Sub, Campaign } from "@/lib/newsletter";

type Msg = { k: "ok" | "err"; t: string } | null;
const LABEL = { active: "Aktif", pending: "Onay bekliyor", unsub: "Ayrıldı" } as const;
const dt = (s: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(s));

export default function Bulten({ subs, counts, campaigns, mail }: { subs: Sub[]; counts: { active: number; pending: number; unsub: number }; campaigns: Campaign[]; mail: boolean }) {
  const router = useRouter();
  const [c, setC] = useState({ subject: "", body: "", linkUrl: "", linkText: "" });
  const [msg, setMsg] = useState<Msg>(null), [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"" | Sub["status"]>(""), [search, setSearch] = useState("");
  const [camps, setCamps] = useState(campaigns);
  const sending = camps.some((x) => x.status === "sending");

  // Gönderim sürerken ilerlemeyi birkaç saniyede bir yenile.
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(async () => {
      const r = await fetch("/api/admin/aboneler/kampanya").catch(() => null);
      if (r?.ok) setCamps((await r.json()).campaigns);
    }, 2500);
    return () => clearInterval(t);
  }, [sending]);

  async function send(mode: "test" | "all") {
    setMsg(null);
    if (mode === "all" && !confirm(`"${c.subject}" e-postası ${counts.active} aktif aboneye gönderilecek. Bu işlem geri alınamaz. Gönderilsin mi?`)) return;
    setBusy(true);
    const r = await fetch("/api/admin/aboneler/kampanya", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...c, mode }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r || !r.ok) { setMsg({ k: "err", t: j.message || "Gönderilemedi." }); return; }
    if (mode === "test") setMsg({ k: "ok", t: j.mode === "smtp" ? `Deneme e-postası ${j.to} adresine gönderildi.` : "SMTP ayarlı değil: deneme e-postası .data/outbox klasörüne yazıldı." });
    else { setMsg({ k: "ok", t: "Gönderim başladı. İlerlemeyi aşağıdaki listede görebilirsin." }); setC({ subject: "", body: "", linkUrl: "", linkText: "" }); router.refresh();
      const g = await fetch("/api/admin/aboneler/kampanya").catch(() => null); if (g?.ok) setCamps((await g.json()).campaigns); }
  }
  async function remove(email: string) {
    if (!confirm(`${email} listeden tamamen silinsin mi? (Kişi bir daha abone olmak isterse yeniden onay vermesi gerekir.)`)) return;
    const r = await fetch("/api/admin/aboneler", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    if (r.ok) router.refresh();
  }
  const rows = useMemo(() => subs.filter((s) => (!filter || s.status === filter) && (!search || s.email.includes(search.trim().toLowerCase()))), [subs, filter, search]);
  const ready = c.subject.trim() && c.body.trim();

  return (
    <div className="bl">
      <div className="bl-stats">
        <div><b>{counts.active}</b><span>Aktif abone</span></div>
        <div><b>{counts.pending}</b><span>Onay bekliyor</span></div>
        <div><b>{counts.unsub}</b><span>Ayrılan</span></div>
      </div>

      <div className="bl-grid">
        <section className="card pf-card pf-form">
          <h2>Yeni e-posta</h2>
          {!mail && <p className="hint warn-t">SMTP ayarlı değil: e-postalar gerçekten gönderilmez, .data/outbox klasörüne yazılır.</p>}
          <label>Konu<input value={c.subject} maxLength={150} onChange={(e) => setC({ ...c, subject: e.target.value })} placeholder="Örn. LGS'ye 6 ay kala Pro pakette %20 indirim" /></label>
          <label>Metin<textarea value={c.body} rows={8} maxLength={10000} onChange={(e) => setC({ ...c, body: e.target.value })} placeholder={"Merhaba,\n\nBoş satır bırakarak paragraf oluşturabilirsin."} /></label>
          <div className="two">
            <label>Buton bağlantısı<input value={c.linkUrl} onChange={(e) => setC({ ...c, linkUrl: e.target.value })} placeholder="https://…/paketler" /></label>
            <label>Buton yazısı<input value={c.linkText} maxLength={40} onChange={(e) => setC({ ...c, linkText: e.target.value })} placeholder="Hemen incele" /></label>
          </div>
          <p className="hint">Buton isteğe bağlıdır; bağlantı boşsa e-postada buton olmaz. Her e-postanın altına kişiye özel "Abonelikten çık" bağlantısı kendiliğinden eklenir.</p>
          <div className="act">
            <button className="btn ghost sm" type="button" disabled={!ready || busy} onClick={() => send("test")}>Kendime deneme gönder</button>
            <button className="btn red sm" type="button" disabled={!ready || busy || sending || counts.active === 0} onClick={() => send("all")}>{counts.active} aboneye gönder</button>
            {msg && <span className={`m ${msg.k}`} role="status">{msg.t}</span>}
          </div>
        </section>

        <section className="card pf-card">
          <h2>Gönderilenler</h2>
          {camps.length === 0 ? <p className="mute">Henüz e-posta gönderilmedi.</p> : (
            <ul className="bl-camps">
              {camps.map((x) => (
                <li key={x.id}>
                  <b>{x.subject}</b>
                  <small>{dt(x.createdAt)} · {x.status === "sending" ? `gönderiliyor ${x.sent + x.failed}/${x.total}` : `${x.sent} kişiye gitti${x.failed ? `, ${x.failed} hata` : ""}`}</small>
                  {x.status === "sending" && <span className="bl-bar"><i style={{ width: `${x.total ? ((x.sent + x.failed) / x.total) * 100 : 0}%` }} /></span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card pf-card bl-list">
        <div className="bl-head">
          <h2>Aboneler</h2>
          <div className="bl-tools">
            <input type="search" placeholder="E-posta ara" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="E-posta ara" />
            <select value={filter} onChange={(e) => setFilter(e.target.value as any)} aria-label="Duruma göre süz">
              <option value="">Tümü ({subs.length})</option>
              <option value="active">Aktif</option><option value="pending">Onay bekliyor</option><option value="unsub">Ayrıldı</option>
            </select>
            <a className="btn ghost sm" href="/api/admin/aboneler" download>CSV indir</a>
          </div>
        </div>
        {rows.length === 0 ? <p className="mute">{subs.length ? "Bu filtreye uyan abone yok." : "Henüz abone yok. Anasayfanın en altındaki formdan abone olunabilir."}</p> : (
          <div style={{ overflowX: "auto" }}>
            <table className="st-table bl-table">
              <thead><tr><th>E-posta</th><th>Durum</th><th>Kayıt</th><th>Onay / ayrılma</th><th /></tr></thead>
              <tbody>{rows.slice(0, 500).map((s) => (
                <tr key={s.email}>
                  <td>{s.email}</td>
                  <td><span className={`bl-st ${s.status}`}>{LABEL[s.status]}</span></td>
                  <td className="mute">{dt(s.createdAt)}</td>
                  <td className="mute">{s.status === "unsub" && s.unsubAt ? dt(s.unsubAt) : s.confirmedAt ? dt(s.confirmedAt) : "—"}</td>
                  <td style={{ textAlign: "right" }}><button className="bl-del" type="button" onClick={() => remove(s.email)} aria-label={`${s.email} sil`}>Sil</button></td>
                </tr>
              ))}</tbody>
            </table>
            {rows.length > 500 && <p className="mute">İlk 500 kayıt gösteriliyor; tamamı için CSV indir.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
