import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";

export const metadata = { title: "Giriş · AI Öğretmen" };

export default async function Giris({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(sp.next || "/uygulama");
  return (
    <div className="page"><div className="wrap"><div className="auth">
      <h1>Giriş yap</h1>
      <p className="lead">Kaldığın yerden devam et.</p>
      <div className="card">
        {sp.hata && <div className="alert err" role="alert">{sp.hata}</div>}
        <form className="form" method="post" action="/api/auth/login">
          <input type="hidden" name="next" value={sp.next || ""} />
          <label>E-posta<input type="email" name="email" autoComplete="email" required /></label>
          <label>Şifre<input type="password" name="password" autoComplete="current-password" required /></label>
          <button className="btn red block" type="submit">Giriş yap</button>
        </form>
        <p className="switch">Hesabın yok mu? <Link href={`/kayit${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`}>Üye ol</Link></p>
      </div>
    </div></div></div>
  );
}
