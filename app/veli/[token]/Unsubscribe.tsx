"use client";
import { useState } from "react";
export default function Unsubscribe({ token }: { token: string }) {
  const [done, setDone] = useState(false), [err, setErr] = useState("");
  async function stop() {
    const r = await fetch(`/api/veli/${token}`, { method: "POST" });
    if (r.ok) setDone(true); else setErr("İşlem yapılamadı.");
  }
  return (
    <div className="card vl-stop" role="status">
      {done ? <p>Haftalık özet e-postaları durduruldu.</p>
        : <><p>Haftalık özet e-postalarını almak istemiyor musunuz?</p><button className="btn ghost sm" type="button" onClick={stop}>E-postaları durdur</button>{err && <span className="err">{err}</span>}</>}
    </div>
  );
}
