import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { PLANS, PLAN_DAYS, type PlanId } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ödeme · AI Öğretmen" };

export default async function Odeme({ params, searchParams }: { params: Promise<{ plan: string }>; searchParams: Promise<Record<string, string>> }) {
  const { plan: id } = await params;
  const sp = await searchParams;
  const plan = PLANS[id as PlanId];
  if (!plan) notFound();
  const u = await currentUser();
  if (!u) redirect(`/kayit?next=/odeme/${plan.id}`);
  const [first, ...rest] = u.name.split(" ");
  return (
    <div className="page"><div className="wrap">
      <h1>{plan.name} paketi</h1>
      <p className="lead">Fatura bilgilerini gir; kart bilgilerini iyzico'nun güvenli ödeme sayfasında gireceksin.</p>
      <div className="grid2">
        <div className="card">
          {sp.hata && <div className="alert err" role="alert">{sp.hata}</div>}
          <form className="form" method="post" action="/api/checkout/start">
            <input type="hidden" name="plan" value={plan.id} />
            <div className="row2">
              <label>Ad<input type="text" name="name" defaultValue={rest.length ? first : u.name} required autoComplete="given-name" /></label>
              <label>Soyad<input type="text" name="surname" defaultValue={rest.join(" ")} required autoComplete="family-name" /></label>
            </div>
            <label>Cep telefonu<input type="tel" name="gsm" placeholder="05xx xxx xx xx" required autoComplete="tel" /></label>
            <div className="row2">
              <label>Şehir<input type="text" name="city" required autoComplete="address-level1" /></label>
              <label>T.C. kimlik no (isteğe bağlı)<input type="text" name="tc" inputMode="numeric" maxLength={11} /></label>
            </div>
            <label>Fatura adresi<textarea name="address" required autoComplete="street-address" /></label>
            <label className="check"><input type="checkbox" name="agree" required />
              <span><Link href="/mesafeli-satis" target="_blank">Mesafeli satış sözleşmesini</Link> ve <Link href="/iade" target="_blank">iptal ve iade koşullarını</Link> okudum, onaylıyorum.</span></label>
            <button className="btn red block" type="submit">Ödemeye geç · {plan.price} TL</button>
          </form>
        </div>
        <aside className="summary">
          <span className="eyebrow">Özet</span>
          <b style={{ fontSize: 22 }}>{plan.name} · {PLAN_DAYS} gün</b>
          <div className="price">{plan.price} TL</div>
          <span>Günde {plan.dailyQuestions} soru{plan.topics ? " + ünite ünite konu anlatımı" : ""}</span>
          <span style={{ color: "var(--chalk-dim)", fontSize: 15 }}>Otomatik yenilenmez. Süren devam ederken yeniden alırsan, yeni süre mevcut sürenin sonuna eklenir.</span>
        </aside>
      </div>
    </div></div>
  );
}
