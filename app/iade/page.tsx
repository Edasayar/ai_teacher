import Legal, { P } from "../components/Legal";
export const metadata = { title: "İptal ve iade · AI Öğretmen" };
export default function Page() {
  return (
    <Legal title="İptal ve iade koşulları">
      <p>Paketler otomatik yenilenmez; süre sonunda ek ücret alınmaz.</p>
      <h2>İade</h2>
      <p><P>[İade politikanızı yazın. Örnek: Satın alımdan sonraki 3 gün içinde ve en fazla 3 soru kullanıldıysa ücretin tamamı iade edilir.]</P></p>
      <h2>Teknik sorun</h2>
      <p>Hizmetin bizden kaynaklı bir sebeple kullanılamaması durumunda kullanılamayan süre kadar uzatma ya da iade yapılır.</p>
      <h2>Başvuru</h2>
      <p>İptal ve iade talepleriniz için <P>[destek e-posta adresi]</P>. İadeler, ödemenin yapıldığı karta iyzico aracılığıyla yapılır.</p>
    </Legal>
  );
}
