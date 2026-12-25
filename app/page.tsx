import Link from "next/link";
import Pricing from "./components/Pricing";
import SubjectBoard from "./components/SubjectBoard";
import Newsletter from "./components/Newsletter";
import { IconBoard, IconBook, IconCamera, IconCheck, IconHand, IconRepeat } from "./components/Icons";
import { TRIAL_QUESTIONS } from "@/lib/config";
import { getUnits } from "@/lib/units";
import { getExamDates, daysUntil } from "@/lib/settings";
import { todayTR } from "@/lib/week";

export const dynamic = "force-dynamic";

// Tebeşirle çizilmiş DNA sarmalı
const Helix = ({ size }: { size: number }) => (
  <svg width={size * 0.6} height={size * 1.3} viewBox="0 0 30 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M6 2c0 10 18 10 18 20S6 32 6 42s18 10 18 20" /><path d="M24 2c0 10-18 10-18 20s18 10 18 20S6 52 6 62" />
    <path d="M9 8h12M8 16h14M9 27h12M9 37h12M8 48h14M9 56h12" strokeWidth="1.6" />
  </svg>
);

// Tahta duvarına dağılan ders sembolleri: [metin, sol %, üst %, eğim, boyut, gecikme]
const SYMBOLS: [string, number, number, number, number, number][] = [
  ["∑", 4, 14, -8, 64, 0], ["π", 15, 66, 6, 58, 1.2], ["F = m·a", 7, 42, -4, 34, 2.1], ["H₂O", 13, 26, 5, 40, .6], ["△", 28, 78, -6, 54, 2.8],
  ["sin θ", 84, 16, 7, 36, 1.6], ["1923", 90, 58, -5, 42, .3], ["“ ”", 78, 80, 4, 60, 2.4], ["Aa", 81, 38, -7, 46, 3.1], ["dna", 93, 30, 12, 64, 1.9],
  ["√x", 62, 84, 6, 44, .9], ["⚛", 34, 10, -3, 50, 2.2], ["N ↑", 50, 88, 0, 32, 1.4], ["∫", 88, 86, -9, 60, 3.4], ["x²", 3, 84, 9, 46, 1.1], ["≈", 64, 8, -4, 48, 2.6],
];

// Akan örnek sorular: [ders, soru]
const ASKS: [string, string][] = [
  ["Türkçe", "Bu paragrafın ana düşüncesi ne?"], ["Kimya", "Mol sayısını nasıl buldun?"], ["Matematik", "Türevin işareti neden değişti?"],
  ["Tarih", "Tanzimat Fermanı neden önemli?"], ["Fizik", "İvme neden negatif çıktı?"], ["Fen Bilimleri", "Mevsimler neden oluşur?"],
  ["Biyoloji", "Mitoz ile mayoz farkı ne?"], ["Geometri", "Bu açı neden 30 derece?"], ["Coğrafya", "Muson yağmurları nasıl oluşur?"], ["Edebiyat", "Bu dize hangi söz sanatı?"],
];

const FEATURES = [
  { icon: <IconCamera />, t: "Fotoğrafla sor", d: "Defterindeki ya da test kitabındaki sorunun fotoğrafını çek: paragraf, grafik, tablo, deney düzeneği, harita… Yeni nesil sorular da olur." },
  { icon: <IconBoard />, t: "Tahtada, sesli anlatım", d: "Öğretmen çözümü yeşil tahtaya adım adım yazar ve sesli anlatır; sorudaki ilgili yeri işaretleyip yakınlaştırır." },
  { icon: <IconHand />, t: "Takıldığın an araya gir", d: "“Bu formül nereden geldi?” diye yaz ya da sesle sor. Öğretmen tahtadaki satırı göstererek açıklar." },
  { icon: <IconCheck />, t: "“Anladın mı?” yoklaması", d: "Kilit adımlarda kısa sorular sorar. Yanlışta cevabı söylemez, düşündüren ipuçlarıyla seni doğruya götürür." },
  { icon: <IconRepeat />, t: "Benzer soruyla pekiştir", d: "Çözümden sonra aynı konudan yeni bir soru: önce sen çözersin, sonra beraber bakarsınız." },
  { icon: <IconBook />, t: "Ünite ünite konu anlatımı", d: "LGS ve TYT/AYT konuları aynı tahtada, aynı soru-cevap akışıyla. Önce konuyu öğren, sonra sorusunu çöz.", pro: true },
];

const FAQ = [
  ["Hangi sınıflar ve dersler var?", "Soru çözümü ortaokul ve lisenin bütün derslerinde çalışır: matematik, geometri, fizik, kimya, biyoloji, fen bilimleri, Türkçe, edebiyat, tarih, coğrafya, felsefe ve diğerleri. Konu anlatımlarında LGS ve TYT/AYT konuları yer alır; yeni konular sürekli eklenir."],
  ["Standart ile Pro arasındaki fark ne?", "İkisinde de soru çözümü, araya girme, yoklama soruları, ders programı ve geçmiş var. Pro'da ayrıca ünite ünite konu anlatımı, fotoğraflı soru ve benzer soru ile daha fazla haftalık soru hakkı bulunur. Ayrıntılar paket kartlarında."],
  ["Soru hakkı nasıl sayılır?", "Soru hakkı haftalıktır ve her pazartesi 00:00'da yenilenir; haftanın istediğin gününde kullanırsın. Tahtada çözdürdüğün her soru ve her benzer soru bir hak sayılır. Hazır konu anlatımlarını izlemek, geçmişteki bir çözümü yeniden izlemek ve ders sırasında araya girip soru sormak hakkından düşmez."],
  ["Ders programı nedir?", "Programım sayfasında haftanın ders günlerini ve saatini seçersin. Ders saatinden önce telefonuna ya da e-postana hatırlatma gelir. O gün 3 soru çözümünü sonuna kadar izlediğinde ya da bir konu anlatımını bitirdiğinde dersin tamamlanır; programına uydukça serin büyür. Bir haftanın bütün derslerini yaparsan sonraki hafta ödül olarak ek soru hakkı kazanırsın."],
  ["Daha önce çözdüğüm soruları tekrar izleyebilir miyim?", "Evet. Geçmişim sayfasında çözdürdüğün sorular ve izlediğin konular durur; ders ya da konuya göre bulup tahtada baştan izleyebilirsin. Profilinde hangi konularda zorlandığın da görünür."],
  ["Velim ilerlememi görebilir mi?", "Görebilir. Profilinden velinle paylaşabileceğin, giriş gerektirmeyen bir rapor bağlantısı oluşturursun; istersen velin her pazartesi haftalık özet e-postası da alır. Soru içerikleri paylaşılmaz, bağlantıyı istediğin zaman kapatabilirsin."],
  ["Paket otomatik yenilenir mi?", "Hayır. Satın aldığın paket belirli bir süre (paket kartında yazar) geçerlidir; süre bitince istersen yeniden alırsın. Kartından habersiz çekim yapılmaz."],
  ["Yapay zekâ hata yapar mı?", "Yapabilir. Öğretmen her çözümü kendi içinde kontrol ederek anlatır ama emin olmadığın bir yeri öğretmenine ya da kitabına danışmanı öneririz."],
  ["Çocuğumun verileri nasıl korunuyor?", "18 yaşından küçük öğrenciler velisinin onayıyla kaydolur. Ses kayıtları saklanmaz; öğrenci verilerini istediği zaman indirebilir ya da hesabını silebilir. Ayrıntılar KVKK aydınlatma metninde."],
];

const EXAMS = [
  { key: "LGS", name: "LGS", who: "8. sınıf · liseye geçiş", tone: "lgs" },
  { key: "TYT", name: "TYT", who: "Üniversiteye hazırlık · temel yeterlilik", tone: "tyt" },
  { key: "AYT", name: "AYT", who: "Üniversiteye hazırlık · alan yeterlilik", tone: "ayt" },
] as const;

export default async function Home() {
  const [units, dates] = await Promise.all([getUnits().catch(() => []), getExamDates()]);
  const today = todayTR();
  const exam = (k: string) => {
    const us = units.filter((u) => u.exam === k && u.active);
    return { subjects: [...new Set(us.map((u) => u.subject))], topics: us.reduce((n, u) => n + u.topics.length, 0), days: daysUntil((dates as Record<string, string>)[k], today) };
  };
  const totalTopics = units.filter((u) => u.active).reduce((n, u) => n + u.topics.length, 0);
  const trial = TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soruyu ücretsiz dene` : "Hemen başla";

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <span className="eyebrow">Tüm alanlar · LGS · TYT · AYT</span>
            <h1>Her dersten takıldığın soruyu <u>tahtada, sesli ve adım adım</u> anlatan öğretmen</h1>
            <p className="lead">Sorunun fotoğrafını çek ya da yaz. Öğretmen çözümü tahtaya yazarak anlatsın, arada sana sorular sorsun. Anlamadığın yerde durdur, sor; anlayana kadar başka yoldan anlatır.</p>
            <div className="cta">
              <Link className="btn red lg" href="/kayit">{trial}</Link>
              <Link className="btn ghost lg" href="#dersler">Hangi dersler var?</Link>
            </div>
            <ul className="hero-stats" aria-label="Kısaca">
              <li><b>Tüm</b><span>dersler</span></li>
              <li><b>{totalTopics || "380+"}</b><span>konu anlatımı</span></li>
              <li><b>7/24</b><span>yanında</span></li>
            </ul>
          </div>
          <SubjectBoard />
        </div>
      </section>

      <section className="wall" id="dersler" aria-labelledby="wall-h">
        <div className="wall-sym" aria-hidden="true">
          {SYMBOLS.map(([t, x, y, r, sz, d], k) => <span key={k} style={{ left: `${x}%`, top: `${y}%`, fontSize: sz, ["--r" as string]: `${r}deg`, animationDelay: `${d}s` }}>{t === "dna" ? <Helix size={sz} /> : t}</span>)}
        </div>
        <div className="wrap wall-in">
          <span className="eyebrow">Tüm alanlar</span>
          <h2 id="wall-h">Bütün dersler <u>tek tahtada</u></h2>
          <p className="wall-sub">Sayısal ya da sözel, hangi soruda takılırsan takıl: fotoğrafını çek, öğretmen aynı sabırla tahtaya yazarak anlatsın. Anlayana kadar.</p>
          <ul className="wall-points">
            <li><b>Tüm dersler</b><span>tek öğretmen, tek tahta</span></li>
            <li><b>Her seviye</b><span>ortaokuldan üniversite hazırlığa</span></li>
            <li><b>Her soru</b><span>test, ödev, yazılı hazırlık</span></li>
          </ul>
          <Link className="btn red lg" href="/kayit">Kendi sorunu dene</Link>
        </div>
        <div className="wall-ticker" aria-label="Öğrencilerin sorabileceği örnek sorular">
          <ul>
            {[...ASKS, ...ASKS].map(([, q], k) => <li key={k} aria-hidden={k >= ASKS.length ? true : undefined}>{q}</li>)}
          </ul>
        </div>
      </section>

      <section className="band" id="nasil" style={{ paddingTop: 0 }}>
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

      <section className="band exams-band" id="sinavlar">
        <div className="wrap">
          <span className="eyebrow">Pro · Konu anlatımı</span>
          <h2 style={{ marginTop: 8 }}>Sınavına göre, ünite ünite</h2>
          <p className="sub">Önce konuyu tahtada öğren, sonra o konudan soru çöz. Konular sınav müfredatına göre sıralı; profiline hedefini yazınca seninkiler öne gelir.</p>
          <div className="exams">
            {EXAMS.map((e) => {
              const x = exam(e.key);
              return (
                <article key={e.key} className={`exam ${e.tone}`}>
                  <header><h3>{e.name}</h3>{x.days != null && <span className="days"><b>{x.days}</b> gün kaldı</span>}</header>
                  <p className="who">{e.who}</p>
                  <p className="cnt"><b>{x.topics}</b> konu · <b>{x.subjects.length}</b> ders</p>
                  <ul>{x.subjects.slice(0, 9).map((s) => <li key={s}>{s}</li>)}</ul>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="band" id="ozellikler">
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
            <p className="sub">Gerçek bir derste olduğu gibi. Öğretmen açıklar, anlayıp anlamadığını kısa bir soruyla yoklar. Anlamadıysan aynı şeyi tekrarlamaz; daha basit bir örnekle ya da bir benzetmeyle başka yoldan anlatır.</p>
          </div>
          <div className="chat" aria-label="Örnek bir araya girme konuşması">
            <div className="m s">İvme neden 5 çıktı?</div>
            <div className="m t"><b>a = F ÷ m = 20 ÷ 4 = 5</b>Kuvveti kütleye bölüyoruz. Aynı kuvvet daha hafif bir cismi daha çok hızlandırır; tahtada ikinci satıra bak.</div>
            <div className="q"><b>Kütle 2 kg olsaydı ivme?</b><span>5</span><span className="ok">10</span></div>
            <div className="m t">Harika, aynen öyle! Şimdi kaldığımız yerden devam edelim.</div>
          </div>
        </div>
      </section>

      <section className="band" id="ilerleme">
        <div className="wrap habit">
          <div>
            <h2>Düzenli çalış, ilerlemeni gör</h2>
            <p className="sub">Tek seferlik çözüm değil, bir çalışma alışkanlığı. Ne zaman çalışacağını sen seçersin; gerisini öğretmen takip eder.</p>
            <ul className="habit-list">
              <li><b>📅 Ders programı ve hatırlatma</b><span>Haftanın günlerini ve saatini seç; dersten önce telefonuna bildirim gelsin.</span></li>
              <li><b>🔥 Seri ve haftalık ödül</b><span>Programına eksiksiz uyduğun her hafta serin büyür, ek soru hakkı kazanırsın.</span></li>
              <li><b>📚 Geçmişim</b><span>Çözdüğün her soruyu tahtada yeniden izle; hakkından düşmez.</span></li>
              <li><b>🎯 Zorlandığın konular</b><span>Yoklama sonuçlarından hangi konuda takıldığın çıkar; tek tıkla tekrar et.</span></li>
              <li><b>👨‍👩‍👧 Veli raporu</b><span>Velin her pazartesi haftanın özetini alır; soru içerikleri paylaşılmaz.</span></li>
            </ul>
          </div>
          <div className="habit-mock" aria-label="Profil sayfasından bir görünüm">
            <div className="hm-card">
              <div className="hm-top"><b>Bu hafta</b><span>🔥 3 hafta</span></div>
              <ol className="hm-week">
                {[["Pzt", "✓", "done"], ["Sal", "✓", "done"], ["Çar", "", "off"], ["Per", "●", "today"], ["Cum", "○", "up"], ["Cmt", "", "off"], ["Paz", "", "off"]].map(([d, i, c]) => <li key={d} className={c}><span>{d}</span><b>{i}</b></li>)}
              </ol>
              <p className="hm-gift">🎁 Haftayı tamamlarsan gelecek hafta +5 soru</p>
            </div>
            <div className="hm-card">
              <div className="hm-top"><b>Derslere göre</b><span>yoklama başarısı</span></div>
              {[["Matematik", 82, "ok"], ["Fizik", 64, "mid"], ["Türkçe", 91, "ok"], ["Kimya", 45, "low"]].map(([n, v, c]) => (
                <div key={n as string} className="hm-row"><span>{n}</span><i><em className={c as string} style={{ width: `${v}%` }} /></i><b>%{v}</b></div>
              ))}
              <p className="hm-weak">Zorlandığın konu: <b>Kimya · Mol kavramı</b></p>
            </div>
            <div className="hm-badges" aria-hidden="true"><span>✏️</span><span>📗</span><span>📷</span><span>🔥</span><span>🎯</span><span className="off">🏆</span></div>
          </div>
        </div>
      </section>

      <section className="band" id="paketler">
        <div className="wrap">
          <h2>Paketler</h2>
          <p className="sub">İki paket, gizli ücret yok. Otomatik yenilenmez; istediğin zaman yükselt.</p>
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
          <p>Hangi dersten olursa olsun. Üye ol, {TRIAL_QUESTIONS > 0 ? `${TRIAL_QUESTIONS} soruyu ücretsiz dene` : "hemen başla"}.</p>
          <Link className="btn red lg" href="/kayit">Ücretsiz üye ol</Link>
        </div>
      </section>

      <Newsletter />
    </>
  );
}
