import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { getPlan } from "@/lib/plans";

export const dynamic = "force-dynamic";

// Yalnızca PAYMENT_DEMO=1 iken: iyzico anahtarları olmadan akışı denemek için sahte ödeme sayfası.
export default async function Demo({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  if (process.env.PAYMENT_DEMO !== "1") notFound();
  const u = await currentUser();
  if (!u) redirect("/giris");
  const { odeme } = await searchParams;
  const { rows } = await q("SELECT plan, amount FROM payments WHERE id = $1 AND user_id = $2 AND provider = 'demo'", [odeme, u.id]);
  if (!rows[0]) notFound();
  const plan = await getPlan(rows[0].plan);
  return (
    <div className="page"><div className="wrap"><div className="auth">
      <h1>Demo ödeme</h1>
      <div className="alert err">Bu bir deneme ödemesidir; gerçek tahsilat yapılmaz. Yayında PAYMENT_DEMO kapatılmalıdır.</div>
      <div className="card">
        <p><b>{plan?.name || rows[0].plan}</b> · {Number(rows[0].amount)} TL</p>
        <form method="post" action="/api/checkout/demo"><input type="hidden" name="odeme" value={odeme} />
          <button className="btn red block" type="submit">Ödemeyi onayla (demo)</button></form>
      </div>
    </div></div></div>
  );
}
