import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AuthShell from "../components/AuthShell";
import PasswordField from "../components/PasswordField";

export const metadata = { title: "Giriş yap · AI Öğretmen" };

export default async function Giris({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(sp.next || "/uygulama");
  return (
    <AuthShell title="Tekrar hoş geldin" lead="Kaldığın yerden devam et."
      side={{ h: "Tahta seni bekliyor", items: ["Geçmişindeki soruları yeniden izle", "Bugünkü dersini tamamla, serini koru", "Takıldığın yerde araya gir, sor"] }}>
      {sp.hata && <div className="alert err" role="alert">{sp.hata}</div>}
      <form className="form" method="post" action="/api/auth/login">
        <input type="hidden" name="next" value={sp.next || ""} />
        <label>E-posta<input type="email" name="email" autoComplete="email" required autoFocus /></label>
        <PasswordField autoComplete="current-password" />
        <button className="btn red block lg" type="submit">Giriş yap</button>
      </form>
      <p className="switch">Hesabın yok mu? <Link href={`/kayit${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`}>Ücretsiz üye ol</Link></p>
    </AuthShell>
  );
}
