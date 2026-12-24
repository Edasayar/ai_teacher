import Legal, { P } from "../components/Legal";
import { PLANS, PLAN_DAYS } from "@/lib/config";
export const metadata = { title: "Mesafeli satış sözleşmesi · AI Öğretmen" };
export default function Page() {
  return (
    <Legal title="Mesafeli satış sözleşmesi">
      <h2>1. Taraflar</h2>
      <p><b>Satıcı:</b> <P>[Şirket unvanı, adres, telefon, e-posta, MERSİS / vergi no]</P><br /><b>Alıcı:</b> Ödeme sırasında bilgilerini giren üye.</p>
      <h2>2. Konu</h2>
      <p>Alıcının elektronik ortamda satın aldığı dijital eğitim hizmetine (AI Öğretmen {PLANS.standard.name} veya {PLANS.pro.name} paketi) ilişkin tarafların hak ve yükümlülükleri, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği'ne göre düzenlenir.</p>
      <h2>3. Hizmet ve bedel</h2>
      <p>{PLANS.standard.name}: {PLANS.standard.price} TL, {PLAN_DAYS} gün, günde {PLANS.standard.dailyQuestions} soru. {PLANS.pro.name}: {PLANS.pro.price} TL, {PLAN_DAYS} gün, günde {PLANS.pro.dailyQuestions} soru ve konu anlatımları. Fiyatlara KDV dahildir. Paketler otomatik yenilenmez.</p>
      <h2>4. İfa</h2>
      <p>Hizmet, ödemenin onaylanmasının ardından anında alıcının hesabında kullanıma açılır.</p>
      <h2>5. Cayma hakkı</h2>
      <p>Mesafeli Sözleşmeler Yönetmeliği m.15 uyarınca, elektronik ortamda anında ifa edilen hizmetlerde ve tüketiciye anında teslim edilen gayrimaddi mallarda cayma hakkı kullanılamaz. <P>[Bu istisnayı uygulayıp uygulamayacağınıza ve alıcıdan bunun için açık onay alma biçimine hukukçunuzla karar verin.]</P></p>
      <h2>6. Uyuşmazlık</h2>
      <p>Uyuşmazlıklarda Ticaret Bakanlığınca ilan edilen parasal sınırlar dahilinde tüketici hakem heyetleri ve tüketici mahkemeleri yetkilidir.</p>
    </Legal>
  );
}
