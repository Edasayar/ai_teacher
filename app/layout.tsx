import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { SITE_NAME } from "@/lib/config";
import UserMenu from "./components/UserMenu";

export const metadata: Metadata = {
  title: `${SITE_NAME} · Tahtada anlatan yapay zekâ özel ders öğretmeni`,
  description: "Sorunun fotoğrafını çek; öğretmen tahtada adım adım, sesli anlatsın. Takıldığın yerde araya gir, anlayana kadar sor. LGS, TYT ve AYT'ye hazırlıkta bütün dersler.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Schibsted+Grotesk:wght@400;600;700&display=swap" />
      </head>
      <body>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="logo"><i>a²</i>{SITE_NAME}</Link>
            <nav aria-label="Site">
              <Link href="/#dersler">Dersler</Link>
              <Link href="/#nasil">Nasıl çalışır</Link>
              <Link href="/#ozellikler">Özellikler</Link>
              <Link href="/paketler">Paketler</Link>
              <Link href="/#sss">SSS</Link>
            </nav>
            <div className="act">
              {user ? (
                <>
                  {user.isAdmin && <Link className="btn ghost" href="/yonetim/paketler">Yönetim</Link>}
                  <UserMenu name={user.name} email={user.email} isAdmin={!!user.isAdmin} />
                  <a className="btn red" href="/uygulama">Uygulamayı aç</a>
                </>
              ) : (
                <>
                  <Link className="btn ghost" href="/giris">Giriş yap</Link>
                  <Link className="btn red" href="/kayit">Ücretsiz dene</Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main>{children}</main>
        <footer className="foot">
          <div className="wrap">
            <div>
              <b style={{ color: "var(--chalk)" }}>{SITE_NAME}</b><br />
              LGS, TYT ve AYT'ye hazırlanan öğrenciler için yapay zekâ destekli özel ders.<br />
              Ödemeler iyzico güvencesiyle alınır.
            </div>
            <nav aria-label="Yasal">
              <Link href="/kullanim-kosullari">Kullanım koşulları</Link>
              <Link href="/kvkk">KVKK aydınlatma metni</Link>
              <Link href="/mesafeli-satis">Mesafeli satış sözleşmesi</Link>
              <Link href="/iade">İptal ve iade</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
