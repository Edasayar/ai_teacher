import Legal, { P } from "../components/Legal";
export const metadata = { title: "Kullanım koşulları · AI Öğretmen" };
export default function Page() {
  return (
    <Legal title="Kullanım koşulları">
      <h2>Hizmet</h2>
      <p>AI Öğretmen, yapay zekâ ile soru çözümü ve konu anlatımı sunan bir çalışma yardımcısıdır. Yapay zekâ hata yapabilir; çözümleri ders kitabın ve öğretmeninle birlikte kullanman önerilir.</p>
      <h2>Hesap</h2>
      <p>Hesabını başkasıyla paylaşamazsın. 18 yaşından küçüksen hizmeti velinin onayıyla kullanırsın.</p>
      <h2>Kullanım sınırları</h2>
      <p>Paketler haftalık soru hakkı içerir; ders programına eksiksiz uyan öğrenci, pakette belirtilen ek soru hakkını bir sonraki hafta için ödül olarak kazanır. Hizmeti otomatik araçlarla ya da hakları aşacak biçimde kullanmak yasaktır.</p>
      <h2>Yüklediğin içerik</h2>
      <p>Gönderdiğin soru görsellerinin ve metinlerinin paylaşım hakkına sahip olduğundan emin ol. <P>[İçerik ve telif hükümleri]</P></p>
      <h2>İletişim</h2>
      <p><P>[Şirket unvanı ve destek e-postası]</P></p>
    </Legal>
  );
}
