import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { TRIAL_QUESTIONS } from "@/lib/config";

export const metadata = { title: "Üye ol · AI Öğretmen" };

export default async function Kayit({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(sp.next || "/uygulama");
  return (
    <div className="page"><div className="wrap"><div className="auth">
      <h1>Üye ol</h1>
      <p className="lead">{TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soruyu ücretsiz dene, kart bilgisi gerekmez.` : "Hesabını oluştur, paketini seç."}</p>
      <div className="card">
        {sp.hata && <div className="alert err" role="alert">{sp.hata}</div>}
        <form className="form" method="post" action="/api/auth/register">
          <input type="hidden" name="next" value={sp.next || ""} />
          <label>Ad soyad<input type="text" name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
          <label>E-posta<input type="email" name="email" autoComplete="email" required /></label>
          <label>Şifre<input type="password" name="password" autoComplete="new-password" required minLength={8} />
            <span className="hint">En az 8 karakter.</span></label>
          <label className="check"><input type="checkbox" name="consent" required />
            <span>18 yaşından büyüğüm ya da velimin onayıyla kaydoluyorum.</span></label>
          <label className="check"><input type="checkbox" name="terms" required />
            <span><Link href="/kullanim-kosullari" target="_blank">Kullanım koşullarını</Link> okudum, <Link href="/kvkk" target="_blank">KVKK aydınlatma metnini</Link> okudum.</span></label>
          <button className="btn red block" type="submit">Üye ol</button>
        </form>
        <p className="switch">Hesabın var mı? <Link href={`/giris${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`}>Giriş yap</Link></p>
      </div>
    </div></div></div>
  );
}
