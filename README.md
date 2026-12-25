# AI Öğretmen — web sitesi, üyelik ve uygulama

Tanıtım sitesi, üyelik, iyzico ile paket satışı ve paketlere göre erişimi olan, Claude dışında çalışan tam sürüm.

## Neler var?

| Sayfa | Ne yapar |
|---|---|
| `/` | Tanıtım: nasıl çalışır, özellikler, araya girme, paketler, SSS |
| `/paketler` | Standart ve Pro paketleri |
| `/kayit`, `/giris` | Üyelik (veli onayı kutusuyla) |
| `/uygulama` | Öğretmen. **Yalnızca üyelere açık.** Üstte paket ve kalan hak görünür. |
| `/hesap` | Paket, bitiş tarihi, günlük hak, ödeme geçmişi |
| `/odeme/standard`, `/odeme/pro` | Fatura bilgileri → iyzico ödeme sayfası |
| `/kvkk`, `/mesafeli-satis`, `/iade`, `/kullanim-kosullari` | Yasal metin **şablonları** (doldurulmalı, hukukçuya inceletilmeli) |

### Yönetim paneli (`/yonetim/paketler`)

`.env.local` içindeki `ADMIN_EMAILS` satırına kendi e-postanı yaz (birden fazlaysa virgülle ayır), uygulamayı yeniden başlat ve o e-postayla üye ol ya da giriş yap. Üst menüde **Yönetim** düğmesi çıkar.

Panelde Standart ya da Pro'yu seçip şunları düzenlersin: paket adı, fiyat, süre, günlük soru hakkı, kart etiketi, satışta olup olmadığı, **yetkiler** (soru çözümü, fotoğraflı soru, araya girme, benzer soru, konu anlatımı) ve fiyat kartındaki maddeler. Kaydedince site ve uygulama hemen yeni değerleri kullanır. Kapalı yetki sunucuda engellenir ve uygulamada ilgili düğme gizlenir. Fiyat değişikliği yalnızca yeni satın almaları etkiler; yetki değişikliği mevcut abonelere de hemen yansır.

### Üniteler ve konular (`/yonetim/uniteler`)

Konu anlatımı kataloğu veritabanında durur; ilk açılışta 8. sınıf LGS matematik üniteleri yüklenir. Panelde ünite ve konu ekleyip silebilir, adlarını değiştirebilir, sıralayabilir ve yayından kaldırabilirsin. Her ünite için **hangi paketlerde açık** olduğunu seçersin. Başka ders ya da sınıf eklemek için ünitenin "Ders" ve "Sınıf" alanlarını doldurman yeterli; uygulama üniteleri ders ve sınıfa göre gruplar.

Bir ünitenin öğrenciye açık olması için iki şart vardır: paketinde **Konu anlatımı** yetkisi açık olmalı ve ünite o pakete açılmış olmalı. Sunucu, istenen konunun öğrencinin açık bir ünitesine ait olduğunu her istekte kontrol eder.

### Yetkilerim (`/yetkilerim`)

Öğrenci paketini, kalan süresini, bugünkü hakkını, açık ve kilitli özellikleri ve tüm üniteleri kilit durumuyla görür. Kilitli bir özellik ya da ünite, onu açan paketi gösterir. Açık bir konuya tıklayınca uygulama o konu seçili olarak açılır.

### Paketler ve erişim (başlangıç değerleri; sonrasında yönetim panelinden)

| | Standart | Pro |
|---|---|---|
| Fiyat | 199 TL / 30 gün | 349 TL / 30 gün |
| Günlük soru | 15 | 40 |
| Fotoğraflı soru, sesli anlatım, araya girme, yoklama, benzer soru | ✓ | ✓ |
| Ünite ünite konu anlatımı | – | ✓ |

- **Ücretsiz deneme:** Yeni üyeye 3 soru (kart istemeden). `TRIAL_QUESTIONS=0` ile kapatılabilir. Deneme soruları paketin günlük hakkından düşmez.
- **Ne sayılır:** Her çözülen soru, benzer soru ve konu anlatımı 1 hak. Ders sırasında araya girip sorulan sorular sayılmaz. Haklar her gece 00:00'da yenilenir (Türkiye saati).
- **Kontrol sunucuda:** Hak, yapay zekâya istek gitmeden önce sunucuda düşülür. Yapay zekâ cevap veremezse hak geri verilir. Pakette kapalı olan yetki (ör. konu anlatımı) sunucuda reddedilir. Ücretsiz deneme, Standart paketin yetkileriyle çalışır (konu anlatımı hariç).
- **Yenileme:** Paketler otomatik yenilenmez. Süre devam ederken yeniden alınırsa yeni süre mevcut sürenin sonuna eklenir.

## Çalıştırma

1. Node.js LTS kurulu olsun.
2. `.env.local.example` dosyasını `.env.local` olarak kopyala ve en az `ANTHROPIC_API_KEY` satırını doldur.
3. `baslat.bat` dosyasına çift tıkla (ya da `npm install` → `npm run build` → `npm start`).

**Veritabanı (PostgreSQL, Docker ile):** Bilgisayarında Docker Desktop açıkken `.env.local` içinde `DATABASE_URL=postgres://aiogretmen:aiogretmen@localhost:5433/aiogretmen` satırı varsa `baslat.bat` veritabanını kendisi başlatır (`docker compose up -d`). Elle yönetmek için: `docker compose up -d` (başlat), `docker compose stop` (durdur), `docker compose down -v` (veritabanını tamamen sil). Veriler `aiogretmen-pgdata` adlı Docker biriminde kalıcı durur. Tablolar uygulama ilk açıldığında kendiliğinden oluşur. pgAdmin, DBeaver gibi bir araçla bağlanmak için: sunucu `localhost`, port `5433`, kullanıcı/şifre/veritabanı `aiogretmen`.

`DATABASE_URL` boş bırakılırsa Docker'sız, dosya tabanlı yerel veritabanı (`.data` klasörü) kullanılır. Yayında Neon ya da Supabase gibi bir Postgres adresi girilir.

**Ödemeyi iyzico'suz denemek:** `.env.local` içinde `PAYMENT_DEMO=1` iken ödeme sayfası gerçek tahsilat yapmadan "Ödemeyi onayla (demo)" düğmesi gösterir. **Yayında `PAYMENT_DEMO=0` olmalı.**

## iyzico'yu bağlamak

1. sandbox-merchant.iyzipay.com'da test hesabı aç. API anahtarı ve gizli anahtarı `.env.local` içine `IYZICO_API_KEY` ve `IYZICO_SECRET_KEY` olarak yaz. `IYZICO_BASE_URL=https://sandbox-api.iyzipay.com` kalsın.
2. iyzico'nun test kartlarıyla ödemeyi dene.
3. Canlıya geçerken iyzico mağaza başvurusunu yap. Site adresinde yasal sayfaların (KVKK, mesafeli satış, iade) doldurulmuş olması istenir. Canlı anahtarları gir ve `IYZICO_BASE_URL=https://api.iyzipay.com` yap.
4. `PUBLIC_URL` değerine sitenin https adresini yaz. iyzico ödeme sonucunu bu adrese döndürür ve SSL ister.

Ödeme sonucu tarayıcıdan gelen bilgiye göre değil, sunucu iyzico'dan sorgulayıp doğruladıktan sonra işlenir: tutar ve sepet numarası kontrol edilir, aynı ödeme iki kez işlenmez.

**Not:** Paketler tek seferlik 30 günlük satın almadır. Otomatik yenilenen abonelik istersen iyzico'nun Abonelik (Subscription) ürünüyle sonraki adımda eklenebilir.

**T.C. kimlik no:** iyzico bu alanı zorunlu tutuyor. Kullanıcı boş bırakırsa `11111111111` gönderiliyor; dijital ürünlerde genelde kabul ediliyor ama mağazan için iyzico'yla teyit et.

## Yayına almadan önce

- [ ] Yasal sayfalardaki sarı alanları doldur ve bir hukukçuya inceletin.
- [ ] `PAYMENT_DEMO=0`, canlı iyzico anahtarları, `PUBLIC_URL` (https).
- [ ] `DATABASE_URL` ile kalıcı bir Postgres bağla.
- [ ] Şifre sıfırlama (e-posta) henüz yok. Bunun için bir e-posta servisi (Resend, SendGrid vb.) gerekiyor.

## Dosyalar

```
app/page.tsx                  Tanıtım sayfası
app/paketler, kayit, giris, hesap, odeme/...   Site sayfaları
app/uygulama/route.ts         Öğretmen sayfasını yalnızca üyelere verir
tutor/index.html              Öğretmen (Claude'daki sayfanın kopyası + claude-shim satırı)
public/claude-shim.js         claude.use(...) → kendi sunucumuz (yapay zekâ, ses, mikrofon, paket bilgisi)
app/api/sample/route.ts       Anthropic çağrısı + paket/hak kontrolü
app/api/auth/*                Kayıt, giriş, çıkış
app/api/checkout/*            iyzico başlatma ve geri dönüş, demo ödeme
lib/config.ts                 Paketler, fiyatlar, limitler
lib/access.ts                 Paket, günlük hak, deneme, paket verme
lib/iyzico.ts                 iyzico imzalı istekler (IYZWSv2 / HMACSHA256)
lib/db.ts                     Postgres / yerel veritabanı ve tablolar
```

## Ses

Ayrıntılar `.env.local.example` dosyasında: ElevenLabs, Azure ya da OpenAI. Hiçbiri ayarlı değilse tarayıcı sesi kullanılır.
