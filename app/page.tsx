import Link from "next/link";
import Pricing from "./components/Pricing";
import { IconBoard, IconBook, IconCamera, IconCheck, IconHand, IconRepeat } from "./components/Icons";
import { TRIAL_QUESTIONS } from "@/lib/config";

const FEATURES = [
  { icon: <IconCamera />, t: "Fotoğrafla sor", d: "Defterindeki ya da test kitabındaki sorunun fotoğrafını çek. Tablolu, grafikli yeni nesil sorular da olur." },
  { icon: <IconBoard />, t: "Tahtada, sesli anlatım", d: "Öğretmen çözümü yeşil tahtaya adım adım yazar ve sesli anlatır; ilgili yeri işaretleyip yakınlaştırır." },
  { icon: <IconHand />, t: "Takıldığın an araya gir", d: "“36 nereden geldi?” diye yaz ya da sesle sor. Öğretmen tahtadaki satırı göstererek açıklar." },
  { icon: <IconCheck />, t: "“Anladın mı?” yoklaması", d: "Kilit adımlarda iki şıklı soru sorar. Yanlışta cevabı söylemez, düşündüren ipuçlarıyla seni doğruya götürür." },
  { icon: <IconRepeat />, t: "Benzer soruyla pekiştir", d: "Çözümden sonra aynı konudan yeni bir soru: önce sen çözersin, sonra beraber bakarsınız." },
  { icon: <IconBook />, t: "Ünite ünite konu anlatımı", d: "Liseye (LGS) ve üniversiteye (TYT, AYT) hazırlık konuları, aynı tahtada ve aynı soru-cevap akışıyla.", pro: true },
];

const FAQ = [
  ["Hangi sınıflar ve dersler var?", "Soru çözümü ortaokul ve lisenin bütün derslerinde çalışır: matematik, geometri, fizik, kimya, biyoloji, Türkçe, edebiyat, tarih, coğrafya, felsefe, İngilizce ve diğerleri. Konu anlatımlarında LGS ve TYT/AYT konuları yer alır; yeni konular sürekli eklenir."],
  ["Standart ile Pro arasındaki fark ne?", "İkisinde de fotoğraflı soru çözümü, araya girme, yoklama soruları ve benzer soru var. Pro'da ayrıca ünite ünite konu anlatımı ve daha fazla haftalık soru hakkı bulunur."],
  ["Soru hakkı nasıl sayılır?", "Soru hakkı haftalıktır ve her pazartesi 00:00'da yenilenir; haftanın istediğin gününde kullanırsın. Tahtada çözdürdüğün her soru ve her benzer soru bir hak sayılır. Hazır konu anlatımlarını izlemek ve ders sırasında araya girip soru sormak hakkından düşmez."],
  ["Ders programı nedir?", "Programım sayfasında haftanın ders günlerini ve saatini seçersin; program hemen geçerli olur ve haftada bir değiştirebilirsin. Takvimine ekleyip ders saatinde hatırlatma alırsın, programına uydukça serin büyür. Bir haftanın bütün derslerini yaparsan sonraki hafta ödül olarak ek soru hakkı kazanırsın."],
  ["Paket otomatik yenilenir mi?", "Hayır. Satın aldığın paket belirli bir süre (paket kartında yazar) geçerlidir; süre bitince istersen yeniden alırsın. Kartından habersiz çekim yapılmaz."],
  ["Yapay zekâ hata yapar mı?", "Yapabilir. Öğretmen her çözümü kendi içinde kontrol ederek anlatır ama emin olmadığın bir yeri öğretmenine ya da kitabına danışmanı öneririz."],
  ["Çocuğumun verileri nasıl korunuyor?", "18 yaşından küçük öğrenciler velisinin onayıyla kaydolur. Ses kayıtları saklanmaz; ayrıntılar KVKK aydınlatma metninde."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <span className="eyebrow">LGS · TYT · AYT · Bütün dersler</span>
            <h1>Takıldığın soruyu <u>tahtada, sesli ve adım adım</u> anlatan öğretmen</h1>
            <p className="lead">Sorunun fotoğrafını çek. Öğretmen çözümü tahtaya yazarak anlatsın, sana arada sorular sorsun. Anlamadığın yerde durdur, sor; anlayana kadar başka yoldan anlatır.</p>
            <div className="cta">
              <Link className="btn red lg" href="/kayit">{TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soruyu ücretsiz dene` : "Hemen başla"}</Link>
              <Link className="btn ghost lg" href="/paketler">Paketleri gör</Link>
            </div>
            <small>Kart bilgisi gerekmeden dene. Paketler otomatik yenilenmez.</small>
          </div>

          <div className="demo" aria-label="Uygulamadan bir görünüm: tahtada çözüm ve iki şıklı soru">
            <div className="surface">
              <div className="col">
                <span className="ln" style={{ animationDelay: ".2s" }}>3x + 7 = 25</span>
                <span className="ln y" style={{ animationDelay: "1.2s" }}>3x = 25 − 7</span>
                <span className="ln" style={{ animationDelay: "2.2s" }}>3x = ?</span>
              </div>
              <svg className="tri" viewBox="0 0 150 150" style={{ animationDelay: ".6s" }} aria-hidden="true">
                <path d="M20 130V30l110 100z" fill="none" stroke="#f4f2ea" strokeWidth="3" strokeLinejoin="round" />
                <path d="M20 116h14v14" fill="none" stroke="#f4f2ea" strokeWidth="2.5" />
                <text x="2" y="84" fill="#f4f2ea" fontFamily="Caveat" fontSize="22">6</text>
                <text x="70" y="148" fill="#f4f2ea" fontFamily="Caveat" fontSize="22">8</text>
                <text x="80" y="72" fill="#ffd957" fontFamily="Caveat" fontSize="24">x</text>
              </svg>
              <span className="hand">✋ araya gir</span>
              <div className="quiz">
                <b>Sence 3x kaç eder?</b>
                <div className="o"><span>32</span><span className="ok">18</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="band" id="nasil">
        <div className="wrap">
          <h2>Nasıl çalışır?</h2>
          <p className="sub">Bir özel ders öğretmeninin yanında çalışır gibi: sen soruyorsun, o tahtada anlatıyor, takıldığında birlikte duruyorsunuz.</p>
          <ol className="steps">
            <li><h3>Sorunu gönder</h3><p>Fotoğrafını çek ya da yaz. Öğretmen soruyu okur, okuduğunu sana da gösterir.</p></li>
            <li><h3>Tahtada izle</h3><p>Çözüm tahtaya satır satır yazılır ve sesli anlatılır. Kilit yerlerde sana sorar.</p></li>
            <li><h3>Anlayana kadar sor</h3><p>İstediğin an durdur, yazarak ya da konuşarak sor. Anladığında kaldığı yerden devam eder.</p></li>
          </ol>
        </div>
      </section>

      <section className="band" id="ozellikler" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <h2>Ezber değil, anlayarak</h2>
          <p className="sub">Cevabı söyleyip geçmez; düşündürür, yoklar, pekiştirir.</p>
          <div className="features">
            {FEATURES.map((f) => (
              <div key={f.t} className={`feat ${f.pro ? "pro" : ""}`}>
                {f.icon}
                <h3>{f.t}{f.pro && <span className="tag">Pro</span>}</h3>
                <p>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band spot">
        <div className="wrap">
          <div>
            <span className="eyebrow">Araya girme</span>
            <h2 style={{ marginTop: 10 }}>“Hocam, burayı anlamadım.”</h2>
            <p className="sub">Gerçek bir derste olduğu gibi. Öğretmen açıklar, anlayıp anlamadığını kısa bir soruyla yoklar. Anlamadıysan aynı şeyi tekrarlamaz; daha basit sayılarla ya da bir benzetmeyle başka yoldan anlatır.</p>
          </div>
          <div className="chat" aria-label="Örnek bir araya girme konuşması">
            <div className="m s">36 nereden geldi?</div>
            <div className="m t"><b>6² = 6 · 6 = 36</b>Altı kare, altıyı kendisiyle çarpmak demek. Tahtada üçüncü satıra bak.</div>
            <div className="q"><b>Peki 5² kaç?</b><span>10</span><span className="ok">25</span></div>
            <div className="m t">Harika, aynen öyle! Şimdi kaldığımız yerden devam edelim.</div>
          </div>
        </div>
      </section>

      <section className="band" id="paketler">
        <div className="wrap">
          <h2>Paketler</h2>
          <p className="sub">İki paket, gizli ücret yok. İstediğin zaman yükselt.</p>
          <Pricing />
        </div>
      </section>

      <section className="band" id="sss" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <h2>Sık sorulanlar</h2>
          <div className="faq" style={{ marginTop: 24 }}>
            {FAQ.map(([q, a]) => (<details key={q}><summary>{q}</summary><p>{a}</p></details>))}
          </div>
        </div>
      </section>

      <section className="final">
        <div className="wrap">
          <h2>Bir sonraki soruyu tahtada çözelim</h2>
          <p>Üye ol, {TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soruyu ücretsiz dene` : "hemen başla"}.</p>
          <Link className="btn red lg" href="/kayit">Ücretsiz üye ol</Link>
        </div>
      </section>
    </>
  );
}
