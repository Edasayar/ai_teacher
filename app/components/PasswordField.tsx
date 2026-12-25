"use client";
import { useState } from "react";

// Şifre alanı: göster/gizle düğmesi ve (yeni şifrede) kısa güç göstergesi.
export default function PasswordField({ name = "password", label = "Şifre", autoComplete, strength = false }: { name?: string; label?: string; autoComplete: string; strength?: boolean }) {
  const [show, setShow] = useState(false), [v, setV] = useState("");
  const score = !v ? 0 : v.length < 8 ? 1 : (/[a-zçğıöşü]/i.test(v) ? 1 : 0) + (/\d/.test(v) ? 1 : 0) + (/[^\w]/.test(v) ? 1 : 0) + (v.length >= 12 ? 1 : 0);
  const lvl = !v ? "" : v.length < 8 ? "Çok kısa" : score <= 2 ? "Orta" : "Güçlü";
  return (
    <label>
      {label}
      <span className="pw">
        <input type={show ? "text" : "password"} name={name} autoComplete={autoComplete} required minLength={strength ? 8 : undefined} value={v} onChange={(e) => setV(e.target.value)} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Şifreyi gizle" : "Şifreyi göster"} aria-pressed={show}>{show ? "Gizle" : "Göster"}</button>
      </span>
      {strength && <span className="pw-meter" aria-live="polite"><i className={`l${!v ? 0 : v.length < 8 ? 1 : score <= 2 ? 2 : 3}`} /><em>{lvl || "En az 8 karakter"}</em></span>}
    </label>
  );
}
