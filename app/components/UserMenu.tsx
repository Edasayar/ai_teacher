"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Üst çubuktaki hesap menüsü: Profilim'e tıklayınca açılır; çıkış da buradan yapılır.
export default function UserMenu({ name, email, isAdmin }: { name: string; email: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("tr-TR")).join("") || "?";
  return (
    <div className="um" ref={box}>
      <button ref={btn} type="button" className="btn ghost me um-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="um-av" aria-hidden="true">{initials}</span><span className="um-t">Profilim</span><span className="um-car" aria-hidden="true" />
      </button>
      {open && (
        <div className="um-menu" role="menu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
          <div className="um-who"><b>{name}</b><span>{email}</span></div>
          <Link role="menuitem" href="/profil">👤 Profilim</Link>
          <Link role="menuitem" href="/programim">📅 Programım</Link>
          <Link role="menuitem" href="/gecmis">📚 Geçmişim</Link>
          <Link role="menuitem" href="/yetkilerim">🔑 Yetkilerim</Link>
          <Link role="menuitem" href="/paketler">💳 Paketler</Link>
          {isAdmin && <Link role="menuitem" className="um-admin" href="/yonetim/paketler">⚙️ Yönetim</Link>}
          <form method="post" action="/api/auth/logout"><button role="menuitem" type="submit">↩ Çıkış yap</button></form>
        </div>
      )}
    </div>
  );
}
