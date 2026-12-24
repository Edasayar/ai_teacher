// Paketler ve kullanım hakları. Fiyatları ve limitleri buradan (ya da .env.local'dan) değiştirebilirsin.
export type PlanId = "standard" | "pro";

export type Plan = {
  id: PlanId;
  name: string;
  price: number;          // TL, aylık (KDV dahil gösterilecek fiyat)
  dailyQuestions: number; // günlük soru hakkı (fotoğraflı/yazılı soru, benzer soru, konu anlatımı)
  topics: boolean;        // ünite ünite konu anlatımı
  features: string[];
};

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const PLANS: Record<PlanId, Plan> = {
  standard: {
    id: "standard",
    name: "Standart",
    price: num(process.env.PRICE_STANDARD, 199),
    dailyQuestions: num(process.env.DAILY_STANDARD, 15),
    topics: false,
    features: [
      "Fotoğrafla ya da yazarak soru sor",
      "Tahtada adım adım, sesli çözüm",
      "Takıldığın yerde araya gir, sesle sor",
      "\"Anladın mı?\" yoklaması ve ipuçları",
      "Benzer soruyla pekiştirme",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: num(process.env.PRICE_PRO, 349),
    dailyQuestions: num(process.env.DAILY_PRO, 40),
    topics: true,
    features: [
      "Standart'taki her şey",
      "Ünite ünite konu anlatımı (8. sınıf matematik)",
      "Konu sonunda örnek sorular",
      "Daha fazla günlük soru hakkı",
    ],
  },
};

export const PLAN_DAYS = num(process.env.PLAN_DAYS, 30);             // bir satın alma kaç gün geçerli
export const TRIAL_QUESTIONS = num(process.env.TRIAL_QUESTIONS, 3); // üyelikte ücretsiz deneme hakkı (0: kapalı)
export const ASK_PER_DAY = num(process.env.DAILY_ASKS, 200);       // araya girme sorusu günlük üst sınırı (kötüye kullanıma karşı)
export const SITE_NAME = process.env.SITE_NAME || "AI Öğretmen";
