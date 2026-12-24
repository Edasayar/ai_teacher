import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Yönetim · AI Öğretmen", robots: { index: false } };

export default async function YonetimLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/yonetim/paketler");
  if (!u.isAdmin) redirect("/hesap");
  return (
    <div className="page admin"><div className="wrap">
      <div className="admin-head">
        <span className="eyebrow">Yönetim</span>
        <nav aria-label="Yönetim">
          <Link href="/yonetim/paketler" className="on">Paketler</Link>
          <span className="soon" title="Sıradaki adım">Üniteler ve konular</span>
          <span className="soon" title="Sıradaki adım">Kullanıcılar</span>
        </nav>
      </div>
      {children}
    </div></div>
  );
}
