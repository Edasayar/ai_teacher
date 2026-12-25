import Link from "next/link";
import { TRIAL_QUESTIONS } from "@/lib/config";
import { getPlans } from "@/lib/plans";

const tl = (n: number) => new Intl.NumberFormat("tr-TR").format(n);

export default async function Pricing({ current }: { current?: string | null }) {
  const plans = (await getPlans()).filter((p) => p.active);
  return (
    <>
      <div className="plans">
        {plans.map((p) => (
          <div key={p.id} className={`plan ${p.id === "pro" ? "pro" : ""}`}>
            {p.badge && <span className="badge">{p.badge}</span>}
            <h3>{p.name}</h3>
            <div className="price">{tl(p.price)} TL <small>/ {p.days} gün</small></div>
            <div className="quota">Haftada {p.weeklyQuestions} soru{p.streakBonus > 0 ? ` · programına uyana +${p.streakBonus}` : ""}</div>
            <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <Link className={`btn block ${p.id === "pro" ? "chalk" : "red"}`} href={`/odeme/${p.id}`}>
              {current === p.id ? "Süreyi uzat" : `${p.name} paketini al`}
            </Link>
            <span className="note">{p.days} gün geçerli. Otomatik yenilenmez; süre bitince istersen yeniden alırsın.</span>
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
