"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/yonetim/paketler", "Paketler"], ["/yonetim/uniteler", "Üniteler ve konular"], ["/yonetim/ogrenciler", "Öğrenciler"], ["/yonetim/aboneler", "Bülten"], ["/yonetim/ayarlar", "Ayarlar"]] as const;

export default function AdminNav() {
  const path = usePathname();
  return (
    <>
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={path.startsWith(href) ? "on" : ""} aria-current={path.startsWith(href) ? "page" : undefined}>{label}</Link>
      ))}
    </>
  );
}
