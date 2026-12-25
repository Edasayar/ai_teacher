"use client";
import { useState } from "react";
import type { ExamDates } from "@/lib/settings";

export default function SettingsForm({ dates, mail, counts }: { dates: ExamDates; mail: boolean; counts: { push: number; parents: number; sent: number } }) {
  const [d, setD] = useState(dates), [msg, setMsg] = useState<{ k: string; t: string } | null>(null), [m2, setM2] = useState<{ k: string; t: string } | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ examDates: d }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { k: "ok", t: "Kaydedildi." } : { k: "err", t: j.message || "Kaydedilemedi." });
  }
  async function testMail() {
    setM2(null);
    const r = await fetch("/api/admin/settings/test-mail", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setM2(r.ok ? { k: "ok", t: j.mode === "smtp" ? "Deneme e-postası gönderildi; gelen kutunu kontrol et." : "SMTP ayarlı değil: e-posta .data/outbox klasörüne yazıldı." } : { k: "err", t: j.message });
  }
  return (
    <div className="set-grid">
      <form className="card pf-card pf-form" onSubmit={save}>
        <h2>Sınav tarihleri</h2>
        <p className="hint">Öğrencinin profilinde ve veli raporunda "sınava X gün kaldı" olarak görünür. Resmî takvim değişirse buradan güncelle.</p>
        <div className="three">
          {(["LGS", "TYT", "AYT"] as const).map((k) => <label key={k}>{k}<input type="date" value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} /></label>)}
        </div>
        <div className="act"><button className="btn red sm" type="submit">Kaydet</button>{msg && <span className={`m ${msg.k}`} role="status">{msg.t}</span>}</div>
      </form>
      <section className="card pf-card pf-form">
        <h2>Bildirimler ve e-posta</h2>
        <dl className="pf-kv">
          <dt>E-posta</dt><dd>{mail ? "SMTP ayarlı" : <span className="warn-t">Ayarlı değil (e-postalar .data/outbox klasörüne yazılır)</span>}</dd>
          <dt>Bildirim açık cihaz</dt><dd>{counts.push}</dd>
          <dt>Haftalık veli raporu</dt><dd>{counts.parents} öğrenci</dd>
          <dt>Son 7 günde gönderilen</dt><dd>{counts.sent} hatırlatma/rapor</dd>
        </dl>
        <p className="hint">E-posta için .env.local dosyasına SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS ve MAIL_FROM ekle (README'de anlatıldı). Ders hatırlatmaları ve pazartesi veli raporları sunucu açıkken kendiliğinden gider.</p>
        <div className="act"><button className="btn ghost sm" type="button" onClick={testMail}>Kendime deneme e-postası gönder</button>{m2 && <span className={`m ${m2.k}`} role="status">{m2.t}</span>}</div>
      </section>
    </div>
  );
}
