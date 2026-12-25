"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const GRADES: [string, string][] = [["", "Seç"], ["5", "5. sınıf"], ["6", "6. sınıf"], ["7", "7. sınıf"], ["8", "8. sınıf"], ["9", "9. sınıf"], ["10", "10. sınıf"], ["11", "11. sınıf"], ["12", "12. sınıf"], ["mezun", "Mezun"]];
const GOALS: [string, string][] = [["", "Seç"], ["LGS", "LGS hazırlık"], ["TYT", "TYT hazırlık"], ["AYT", "AYT hazırlık"], ["okul", "Okul derslerine destek"]];
const TABS = [["bilgi", "Bilgilerim"], ["sifre", "Şifre"], ["veli", "Veli"], ["bildirim", "Bildirimler"], ["veri", "Verilerim"]] as const;
type Tab = (typeof TABS)[number][0];
type Msg = { kind: "ok" | "err"; text: string } | null;
type Info = { name: string; grade: string; goal: string; weeklyGoal: string };
type Prefs = { lesson: boolean; late: boolean; email: boolean };

async function send(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || "İşlem yapılamadı.");
  return j;
}
const Note = ({ m }: { m: Msg }) => (m ? <span className={`m ${m.kind}`} role="status">{m.text}</span> : null);

export default function ProfileSettings(props: { initial: Info; email: string; prefs: Prefs; devices: number; mail: boolean;
  parent: { email: string; weekly: boolean; token: string | null }; hasSchedule: boolean }) {
  const [tab, setTab] = useState<Tab>("bilgi");
  useEffect(() => {
    const read = () => { const h = location.hash.replace("#ayar-", ""); if (TABS.some(([k]) => k === h)) { setTab(h as Tab); document.getElementById("ayarlar")?.scrollIntoView({ block: "start" }); } };
    read(); addEventListener("hashchange", read); return () => removeEventListener("hashchange", read);
  }, []);
  return (
    <div className="ps-wrap">
      <div className="st-tabs" role="tablist" aria-label="Ayarlar">
        {TABS.map(([k, t]) => <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`pane-${k}`} onClick={() => setTab(k)}>{t}</button>)}
      </div>
      <div className="st-pane" role="tabpanel" id={`pane-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "bilgi" && <InfoForm initial={props.initial} email={props.email} />}
        {tab === "sifre" && <PasswordForm />}
        {tab === "veli" && <ParentForm initial={props.parent} mail={props.mail} />}
        {tab === "bildirim" && <NotifyForm initial={props.prefs} devices={props.devices} mail={props.mail} hasSchedule={props.hasSchedule} />}
        {tab === "veri" && <DataForm />}
      </div>
    </div>
  );
}

function InfoForm({ initial, email }: { initial: Info; email: string }) {
  const router = useRouter();
  const [f, setF] = useState(initial), [saved, setSaved] = useState(initial), [m, setM] = useState<Msg>(null), [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setM(null);
    try { await send("/api/profile", "PUT", f); setSaved(f); setM({ kind: "ok", text: "Kaydedildi." }); router.refresh(); }
    catch (x) { setM({ kind: "err", text: (x as Error).message }); }
    setBusy(false);
  }
  return (
    <form onSubmit={save} className="pf-form st-narrow">
      <label>Ad soyad<input value={f.name} maxLength={80} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>E-posta<input value={email} disabled /></label>
      <div className="two">
        <label>Sınıf<select value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}>{GRADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label>Hedef<select value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })}>{GOALS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      </div>
      <label>Haftalık soru hedefi<input type="number" min={1} max={500} inputMode="numeric" placeholder="ör. 20" value={f.weeklyGoal} onChange={(e) => setF({ ...f, weeklyGoal: e.target.value })} /></label>
      <p className="hint">Öğretmen anlatımını sınıfına göre ayarlar; konu anlatımları hedef sınavınla açılır ve profilinde sınava kalan gün görünür.</p>
      <div className="act"><button className="btn red sm" type="submit" disabled={!dirty || busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button><Note m={m} /></div>
    </form>
  );
}

function PasswordForm() {
  const [pw, setPw] = useState({ current: "", next: "", again: "" }), [m, setM] = useState<Msg>(null), [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setM(null);
    if (pw.next !== pw.again) return setM({ kind: "err", text: "Yeni şifreler aynı değil." });
    setBusy(true);
    try { await send("/api/profile/password", "POST", { current: pw.current, next: pw.next }); setPw({ current: "", next: "", again: "" }); setM({ kind: "ok", text: "Şifren değiştirildi." }); }
    catch (x) { setM({ kind: "err", text: (x as Error).message }); }
    setBusy(false);
  }
  return (
    <form onSubmit={save} className="pf-form st-narrow">
      <label>Mevcut şifre<input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
      <label>Yeni şifre<input type="password" autoComplete="new-password" minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
      <label>Yeni şifre (tekrar)<input type="password" autoComplete="new-password" minLength={8} value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></label>
      <p className="hint">En az 8 karakter.</p>
      <div className="act"><button className="btn ghost sm" type="submit" disabled={busy || !pw.current || pw.next.length < 8}>{busy ? "Değiştiriliyor…" : "Şifreyi değiştir"}</button><Note m={m} /></div>
    </form>
  );
}

function ParentForm({ initial, mail }: { initial: { email: string; weekly: boolean; token: string | null }; mail: boolean }) {
  const [f, setF] = useState({ email: initial.email, weekly: initial.weekly }), [saved, setSaved] = useState({ email: initial.email, weekly: initial.weekly });
  const [token, setToken] = useState(initial.token), [m, setM] = useState<Msg>(null), [m2, setM2] = useState<Msg>(null), [copied, setCopied] = useState(false);
  const link = token ? `${location.origin}/veli/${token}` : "";
  async function save(e: React.FormEvent) {
    e.preventDefault(); setM(null);
    try { await send("/api/profile/parent", "PUT", f); const s = { email: f.email.trim(), weekly: f.weekly && !!f.email.trim() }; setSaved(s); setF(s); setM({ kind: "ok", text: "Kaydedildi." }); }
    catch (x) { setM({ kind: "err", text: (x as Error).message }); }
  }
  async function linkOn(on: boolean) {
    if (!on && !confirm("Veli bağlantısı kapatılsın mı? Eski bağlantı çalışmaz hale gelir.")) return;
    if (on && token && !confirm("Yeni bağlantı oluşturulsun mu? Eski bağlantı çalışmaz hale gelir.")) return;
    try { const j = await send("/api/profile/parent/link", "POST", { on }); setToken(j.token); setCopied(false); } catch (x) { setM2({ kind: "err", text: (x as Error).message }); }
  }
  async function test() {
    setM2(null);
    try { const j = await send("/api/profile/parent/test", "POST"); setM2({ kind: "ok", text: j.mode === "smtp" ? "Özet velinin e-postasına gönderildi." : "E-posta servisi henüz ayarlı değil; özet sunucuda kaydedildi." }); }
    catch (x) { setM2({ kind: "err", text: (x as Error).message }); }
  }
  return (
    <div className="st-cols">
      <form onSubmit={save} className="pf-form">
        <h3>Haftalık özet e-postası</h3>
        <p className="hint">Velin her pazartesi sabahı geçen haftanın özetini alır: çözülen soru, yapılan dersler, seri ve üzerinde durulabilecek konular. Soru içerikleri gönderilmez.</p>
        <label>Velinin e-postası<input type="email" autoComplete="off" placeholder="veli@ornek.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="check"><input type="checkbox" checked={f.weekly} disabled={!f.email.trim()} onChange={(e) => setF({ ...f, weekly: e.target.checked })} /><span>Her pazartesi özet gönder</span></label>
        <div className="act">
          <button className="btn red sm" type="submit" disabled={JSON.stringify(f) === JSON.stringify(saved)}>Kaydet</button>
          {saved.email && <button className="btn ghost sm" type="button" onClick={test}>Şimdi gönder</button>}
          <Note m={m} />
        </div>
        {!mail && <p className="hint warn-t">Not: Sitenin e-posta servisi henüz ayarlanmadı; ayarlanana kadar e-postalar gönderilmez.</p>}
      </form>
      <div className="pf-form">
        <h3>Veli bağlantısı</h3>
        <p className="hint">Giriş yapmadan açılan, salt okunur bir rapor sayfası. Bağlantıyı velinle WhatsApp ya da e-postayla paylaşabilirsin; istediğin zaman kapatabilirsin.</p>
        {token ? <>
          <div className="lnk-box"><input readOnly value={link} aria-label="Veli bağlantısı" onFocus={(e) => e.target.select()} />
            <button className="btn ghost sm" type="button" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch {} }}>{copied ? "Kopyalandı" : "Kopyala"}</button></div>
          <div className="act"><a className="lnk" href={link} target="_blank" rel="noopener">Önizle ↗</a><button className="lnk-btn" type="button" onClick={() => linkOn(true)}>Yenile</button><button className="lnk-btn danger" type="button" onClick={() => linkOn(false)}>Kapat</button></div>
        </> : <div className="act"><button className="btn ghost sm" type="button" onClick={() => linkOn(true)}>Bağlantı oluştur</button></div>}
        <Note m={m2} />
      </div>
    </div>
  );
}

function b64(s: string) { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); }

function NotifyForm({ initial, devices, mail, hasSchedule }: { initial: Prefs; devices: number; mail: boolean; hasSchedule: boolean }) {
  const [p, setP] = useState(initial), [m, setM] = useState<Msg>(null), [pm, setPm] = useState<Msg>(null);
  const [state, setState] = useState<"unknown" | "unsupported" | "denied" | "off" | "on">("unknown"), [count, setCount] = useState(devices);
  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);
  async function toggle(k: keyof Prefs, v: boolean) {
    const next = { ...p, [k]: v }; setP(next); setM(null);
    try { await send("/api/profile/notify", "PUT", { [k]: v }); setM({ kind: "ok", text: "Kaydedildi." }); } catch (x) { setP(p); setM({ kind: "err", text: (x as Error).message }); }
  }
  async function enable() {
    setPm(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = await send("/api/push", "GET");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
      await send("/api/push", "POST", sub.toJSON());
      setState("on"); setCount(count + 1); setPm({ kind: "ok", text: "Bu cihazda bildirimler açıldı." });
    } catch (x) { setPm({ kind: "err", text: (x as Error).message || "Bildirim açılamadı." }); }
  }
  async function disable() {
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) { await send("/api/push", "DELETE", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
      setState("off"); setCount(Math.max(0, count - 1)); setPm({ kind: "ok", text: "Bu cihazda bildirimler kapatıldı." });
    } catch (x) { setPm({ kind: "err", text: (x as Error).message }); }
  }
  async function test() {
    setPm(null);
    try { const j = await send("/api/push/test", "POST"); setPm({ kind: "ok", text: `Deneme bildirimi gönderildi (${j.devices} cihaz).` }); } catch (x) { setPm({ kind: "err", text: (x as Error).message }); }
  }
  return (
    <div className="st-cols">
      <div className="pf-form">
        <h3>Ne zaman haber verelim?</h3>
        {!hasSchedule && <p className="hint warn-t">Hatırlatmalar ders programına göre gönderilir. <a href="/programim">Programını oluştur</a>.</p>}
        <label className="check"><input type="checkbox" checked={p.lesson} onChange={(e) => toggle("lesson", e.target.checked)} /><span><b>Ders hatırlatması</b> — ders saatinden 10 dakika önce</span></label>
        <label className="check"><input type="checkbox" checked={p.late} onChange={(e) => toggle("late", e.target.checked)} /><span><b>Kaçırma uyarısı</b> — ders saatinden 1,5 saat sonra hâlâ çalışmadıysan</span></label>
        <h3 style={{ marginTop: 6 }}>Nereden?</h3>
        <label className="check"><input type="checkbox" checked={p.email} onChange={(e) => toggle("email", e.target.checked)} /><span><b>E-posta</b> — hatırlatmalar e-posta adresine de gelsin</span></label>
        {p.email && !mail && <p className="hint warn-t">Sitenin e-posta servisi henüz ayarlanmadı.</p>}
        <Note m={m} />
      </div>
      <div className="pf-form">
        <h3>Tarayıcı bildirimi</h3>
        <p className="hint">Telefonunda ya da bilgisayarında, site kapalıyken bile bildirim gelir. Her cihaz için ayrı açılır. Bu hesapta bildirimi açık <b>{count}</b> cihaz var.</p>
        {state === "unsupported" && <p className="hint warn-t">Bu tarayıcı bildirimleri desteklemiyor. iPhone'da önce Safari'de "Ana Ekrana Ekle" ile siteyi uygulama gibi ekle.</p>}
        {state === "denied" && <p className="hint warn-t">Bildirimlere izin verilmemiş. Tarayıcının site ayarlarından bildirim iznini açıp sayfayı yenile.</p>}
        <div className="act">
          {state === "off" && <button className="btn red sm" type="button" onClick={enable}>Bu cihazda aç</button>}
          {state === "on" && <><button className="btn ghost sm" type="button" onClick={test}>Deneme bildirimi</button><button className="lnk-btn danger" type="button" onClick={disable}>Bu cihazda kapat</button></>}
          <Note m={pm} />
        </div>
      </div>
    </div>
  );
}

function DataForm() {
  const [f, setF] = useState({ password: "", confirm: "" }), [m, setM] = useState<Msg>(null), [busy, setBusy] = useState(false), [open, setOpen] = useState(false);
  async function del(e: React.FormEvent) {
    e.preventDefault(); setM(null); setBusy(true);
    try { await send("/api/account/delete", "POST", f); location.href = "/?hesap=silindi"; }
    catch (x) { setM({ kind: "err", text: (x as Error).message }); setBusy(false); }
  }
  return (
    <div className="st-cols">
      <div className="pf-form">
        <h3>Verilerimi indir</h3>
        <p className="hint">Hesabın, paketlerin, ödemelerin, ders programın, kullanımın, soru geçmişin ve yoklama sonuçların tek bir dosyada (JSON). KVKK kapsamındaki hakkın.</p>
        <div className="act"><a className="btn ghost sm" href="/api/account/export" download>⬇ Verilerimi indir</a></div>
      </div>
      <div className="pf-form danger-zone">
        <h3>Hesabımı sil</h3>
        <p className="hint">Hesabın ve bütün verilerin (geçmiş, program, rozetler, bildirim ayarları) kalıcı olarak silinir; geri alınamaz. Kalan paket süren iade edilmez. Ödeme kayıtları yasal saklama süresi boyunca muhasebe için tutulur.</p>
        {!open ? <div className="act"><button className="lnk-btn danger" type="button" onClick={() => setOpen(true)}>Hesabımı silmek istiyorum</button></div> : (
          <form onSubmit={del} className="pf-form">
            <label>Şifren<input type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
            <label>Onaylamak için <b>SİL</b> yaz<input value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} autoComplete="off" /></label>
            <div className="act">
              <button className="btn danger sm" type="submit" disabled={busy || !f.password || f.confirm.trim().toLocaleUpperCase("tr-TR") !== "SİL"}>{busy ? "Siliniyor…" : "Hesabımı kalıcı olarak sil"}</button>
              <button className="lnk-btn" type="button" onClick={() => { setOpen(false); setF({ password: "", confirm: "" }); }}>Vazgeç</button>
              <Note m={m} />
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
