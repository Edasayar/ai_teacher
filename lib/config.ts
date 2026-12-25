// Paketler ve kullanım hakları. Fiyatları ve limitleri buradan (ya da .env.local'dan) değiştirebilirsin.
export type PlanId = "standard" | "pro";

export type Plan = {
  id: PlanId;
  name: string;
  price: number;          // TL, aylık (KDV dahil gösterilecek fiyat)
  weeklyQuestions: number; // haftalık soru hakkı (fotoğraflı/yazılı soru, benzer soru, canlı konu anlatımı)
  topics: boolean;        // ünite ünite konu anlatımı
  features: string[];
};

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const PLANS: Record<PlanId, Plan> = {
  standard: {
    id: "standard",
    name: "Standart",
    price: num(process.env.PRICE_STANDARD, 199),
    weeklyQuestions: num(process.env.WEEKLY_STANDARD, 40),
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
    weeklyQuestions: num(process.env.WEEKLY_PRO, 80),
    topics: true,
    features: [
      "Standart'taki her şey",
      "Ünite ünite konu anlatımı (LGS ve TYT/AYT)",
      "Konu sonunda örnek sorular",
      "Daha fazla haftalık soru hakkı",
    ],
  },
};

export const PLAN_DAYS = num(process.env.PLAN_DAYS, 30);             // bir satın alma kaç gün geçerli
export const TRIAL_QUESTIONS = num(process.env.TRIAL_QUESTIONS, 3); // üyelikte ücretsiz deneme hakkı (0: kapalı)
// Günlük ders hedefi: sonuna kadar izlenen her çözüm 1 puan, bitirilen konu anlatımı 3 puan. Hedefe ulaşan gün "ders yapıldı" sayılır.
export const LESSON_GOAL = num(process.env.LESSON_GOAL, 3);
export const TOPIC_POINTS = num(process.env.TOPIC_POINTS, 3);
export const ASK_PER_DAY = num(process.env.DAILY_ASKS, 200);       // araya girme sorusu günlük üst sınırı (kötüye kullanıma karşı)
export const SITE_NAME = process.env.SITE_NAME || "AI Öğretmen";
