import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { TRIAL_QUESTIONS } from "@/lib/config";
import AuthShell from "../components/AuthShell";
import PasswordField from "../components/PasswordField";

export const metadata = { title: "Üye ol · AI Öğretmen" };

const GRADES: [string, string][] = [["", "Seç"], ["5", "5. sınıf"], ["6", "6. sınıf"], ["7", "7. sınıf"], ["8", "8. sınıf"], ["9", "9. sınıf"], ["10", "10. sınıf"], ["11", "11. sınıf"], ["12", "12. sınıf"], ["mezun", "Mezun"]];
const GOALS: [string, string][] = [["", "Seç"], ["LGS", "LGS hazırlık"], ["TYT", "TYT hazırlık"], ["AYT", "AYT hazırlık"], ["okul", "Okul derslerine destek"]];

export default async function Kayit({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(sp.next || "/uygulama");
  return (
    <AuthShell title="Ücretsiz üye ol" lead={TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soruyu ücretsiz dene. Kart bilgisi gerekmez.` : "Hesabını oluştur, paketini seç."}
      side={{ h: "Bir dakikada hazırsın", items: [TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soru ücretsiz, kart bilgisi yok` : "Kart bilgisi istemeden üye ol", "Tüm derslerde tahtada, sesli anlatım", "Paketler otomatik yenilenmez"] }}>
      {sp.hata && <div className="alert err" role="alert">{sp.hata}</div>}
      <form className="form" method="post" action="/api/auth/register">
        <input type="hidden" name="next" value={sp.next || ""} />
        <label>Ad soyad<input type="text" name="name" autoComplete="name" required minLength={2} maxLength={80} autoFocus /></label>
        <label>E-posta<input type="email" name="email" autoComplete="email" required /></label>
        <PasswordField autoComplete="new-password" strength />
        <div className="row2">
          <label title="Öğretmen anlatımını sınıfına göre ayarlar; sonra profilinden değiştirebilirsin.">Sınıf <span className="opt">isteğe bağlı</span><select name="grade" defaultValue="">{GRADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label title="Konu anlatımları hedef sınavınla açılır.">Hedef <span className="opt">isteğe bağlı</span><select name="goal" defaultValue="">{GOALS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        </div>
        <label className="check"><input type="checkbox" name="consent" required />
          <span>18 yaşından büyüğüm ya da velimin onayıyla kaydoluyorum.</span></label>
        <label className="check"><input type="checkbox" name="terms" required />
          <span><Link href="/kullanim-kosullari" target="_blank">Kullanım koşullarını</Link> ve <Link href="/kvkk" target="_blank">KVKK aydınlatma metnini</Link> okudum.</span></label>
        <button className="btn red block lg" type="submit">Üye ol</button>
      </form>
      <p className="switch">Hesabın var mı? <Link href={`/giris${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`}>Giriş yap</Link></p>
    </AuthShell>
  );
}
