import Link from "next/link";
import { PLANS, PLAN_DAYS, TRIAL_QUESTIONS } from "@/lib/config";

const tl = (n: number) => new Intl.NumberFormat("tr-TR").format(n);

export default function Pricing({ current }: { current?: string | null }) {
  const plans = [PLANS.standard, PLANS.pro];
  return (
    <>
      <div className="plans">
        {plans.map((p) => (
          <div key={p.id} className={`plan ${p.id === "pro" ? "pro" : ""}`}>
            {p.id === "pro" && <span className="badge">Konu anlatımı dahil</span>}
            <h3>{p.name}</h3>
            <div className="price">{tl(p.price)} TL <small>/ ay</small></div>
            <div className="quota">Günde {p.dailyQuestions} soru</div>
            <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <Link className={`btn block ${p.id === "pro" ? "chalk" : "red"}`} href={`/odeme/${p.id}`}>
              {current === p.id ? "Süreyi uzat" : `${p.name} paketini al`}
            </Link>
            <span className="note">{PLAN_DAYS} gün geçerli. Otomatik yenilenmez; süre bitince istersen yeniden alırsın.</span>
          </div>
        ))}
      </div>
      {TRIAL_QUESTIONS > 0 && (
        <p className="trial">
          <b>Önce dene:</b> Ücretsiz üye ol, {TRIAL_QUESTIONS} soruyu ödeme yapmadan tahtada çözdür. Kart bilgisi istemiyoruz.
        </p>
      )}
    </>
  );
}
