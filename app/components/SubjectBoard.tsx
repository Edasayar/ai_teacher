"use client";
import { useEffect, useState } from "react";

// Ana sayfadaki tahta: farklı derslerden örnek çözümler sırayla yazılır.
type Scene = { subject: string; lines: { t: string; y?: boolean }[]; side?: React.ReactNode; q: string; opts: [string, string]; ok: 0 | 1 };

const SCENES: Scene[] = [
  { subject: "Matematik", lines: [{ t: "3x + 7 = 25" }, { t: "3x = 25 − 7", y: true }, { t: "3x = ?" }], q: "Sence 3x kaç eder?", opts: ["32", "18"], ok: 1,
    side: <svg viewBox="0 0 150 150" aria-hidden="true"><path d="M20 130V30l110 100z" fill="none" stroke="#f4f2ea" strokeWidth="3" strokeLinejoin="round" /><path d="M20 116h14v14" fill="none" stroke="#f4f2ea" strokeWidth="2.5" /><text x="2" y="84" fill="#f4f2ea" fontFamily="Caveat" fontSize="22">6</text><text x="70" y="148" fill="#f4f2ea" fontFamily="Caveat" fontSize="22">8</text><text x="80" y="72" fill="#ffd957" fontFamily="Caveat" fontSize="24">x</text></svg> },
  { subject: "Fizik", lines: [{ t: "F = m · a" }, { t: "20 N = 4 kg · a", y: true }, { t: "a = ? m/s²" }], q: "İvme kaç m/s² olur?", opts: ["5", "80"], ok: 0,
    side: <svg viewBox="0 0 150 150" aria-hidden="true"><path d="M8 112h134" stroke="#f4f2ea" strokeWidth="3" /><rect x="40" y="70" width="44" height="42" rx="3" fill="none" stroke="#f4f2ea" strokeWidth="3" /><text x="50" y="98" fill="#f4f2ea" fontFamily="Caveat" fontSize="20">4 kg</text><path d="M86 91h44m-10-8 10 8-10 8" fill="none" stroke="#ffd957" strokeWidth="3" strokeLinecap="round" /><text x="100" y="80" fill="#ffd957" fontFamily="Caveat" fontSize="22">20 N</text></svg> },
  { subject: "Türkçe", lines: [{ t: "“Okumak, zihnin" }, { t: "en sessiz yolculuğudur.”", y: true }, { t: "Ana düşünce ne?" }], q: "Hangisi ana düşünce?", opts: ["Okumak zihni geliştirir", "Yolculuk yorucudur"], ok: 0,
    side: <svg viewBox="0 0 150 150" aria-hidden="true"><path d="M30 30h90v96H30z" fill="none" stroke="#f4f2ea" strokeWidth="3" strokeLinejoin="round" /><path d="M44 52h62M44 68h62M44 84h40" stroke="#f4f2ea" strokeWidth="2.5" strokeLinecap="round" /><path d="M42 98h66" stroke="#ffd957" strokeWidth="9" strokeLinecap="round" opacity=".55" /></svg> },
  { subject: "Kimya", lines: [{ t: "H₂ + O₂ → H₂O" }, { t: "2H₂ + O₂ → 2H₂O", y: true }, { t: "Denk mi? ✓" }], q: "Sağda kaç H atomu var?", opts: ["2", "4"], ok: 1,
    side: <svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="78" r="26" fill="none" stroke="#f4f2ea" strokeWidth="3" /><text x="66" y="86" fill="#f4f2ea" fontFamily="Caveat" fontSize="26">O</text><circle cx="34" cy="112" r="16" fill="none" stroke="#ffd957" strokeWidth="3" /><text x="28" y="119" fill="#ffd957" fontFamily="Caveat" fontSize="20">H</text><circle cx="116" cy="112" r="16" fill="none" stroke="#ffd957" strokeWidth="3" /><text x="110" y="119" fill="#ffd957" fontFamily="Caveat" fontSize="20">H</text><path d="M55 94 46 102M95 94l9 8" stroke="#f4f2ea" strokeWidth="3" /></svg> },
  { subject: "Tarih", lines: [{ t: "1919 → Samsun" }, { t: "1920 → TBMM açıldı", y: true }, { t: "1923 → ?" }], q: "1923'te ne oldu?", opts: ["Cumhuriyet ilan edildi", "Kongreler toplandı"], ok: 0,
    side: <svg viewBox="0 0 150 150" aria-hidden="true"><path d="M20 75h112" stroke="#f4f2ea" strokeWidth="3" strokeLinecap="round" /><circle cx="30" cy="75" r="6" fill="#f4f2ea" /><circle cx="75" cy="75" r="6" fill="#f4f2ea" /><circle cx="120" cy="75" r="8" fill="#ffd957" /><text x="16" y="104" fill="#f4f2ea" fontFamily="Caveat" fontSize="20">1919</text><text x="61" y="104" fill="#f4f2ea" fontFamily="Caveat" fontSize="20">1920</text><text x="104" y="104" fill="#ffd957" fontFamily="Caveat" fontSize="22">1923</text></svg> },
];

export default function SubjectBoard() {
  const [i, setI] = useState(0), [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((i + 1) % SCENES.length), 7000);
    return () => clearTimeout(t);
  }, [i, paused]);
  const s = SCENES[i];
  return (
    <div className="demo sb" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="sb-tabs" role="tablist" aria-label="Örnek ders">
        {SCENES.map((x, k) => <button key={x.subject} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)}>{x.subject}</button>)}
      </div>
      <div className="surface" key={i} aria-label={`${s.subject} dersinden örnek çözüm`}>
        <div className="col">
          {s.lines.map((l, k) => <span key={k} className={`ln${l.y ? " y" : ""}`} style={{ animationDelay: `${0.2 + k}s` }}>{l.t}</span>)}
        </div>
        <div className="tri" style={{ animationDelay: ".6s" }}>{s.side}</div>
        <span className="hand">✋ araya gir</span>
        <div className="quiz">
          <b>{s.q}</b>
          <div className="o">{s.opts.map((o, k) => <span key={k} className={k === s.ok ? "ok" : ""}>{o}</span>)}</div>
        </div>
      </div>
    </div>
  );
}
