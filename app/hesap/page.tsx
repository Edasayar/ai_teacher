import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";
import { q } from "@/lib/db";
import { getPlans } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hesabım · AI Öğretmen" };

const date = (d: string | Date) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(d));
const tl = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
const STATUS: Record<string, string> = { paid: "Ödendi", pending: "Bekliyor", failed: "Başarısız" };

export default async function Hesap() {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/hesap");
  const a = await getAccess(u);
  const plans = await getPlans();
  const pro = plans.find((p) => p.id === "pro")!;
  const nameOf = (id: string) => plans.find((p) => p.id === id)?.name || id;
  const { rows: pays } = await q("SELECT plan, amount, status, created_at FROM payments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", [u.id]);
  return (
    <div className="page"><div className="wrap">
      <h1>Merhaba {u.name}</h1>
      <p className="lead">{u.email}</p>
      <div className="grid2">
        <div className="card">
          <h2 style={{ fontSize: 22, marginBottom: 16 }}>Paketin</h2>
          <dl className="kv">
            <dt>Paket</dt><dd>{a.planName}</dd>
            {a.endsAt && (<><dt>Bitiş</dt><dd>{date(a.endsAt)}</dd></>)}
            {a.plan === "trial" && (<><dt>Kalan deneme</dt><dd>{a.trialLeft} soru</dd></>)}
            {(a.plan === "standard" || a.plan === "pro") && (<><dt>Bu hafta kalan</dt><dd>{a.remaining} / {a.weeklyLimit} soru</dd></>)}
            <dt>Konu anlatımı</dt><dd>{a.topics ? "Açık" : pro.caps.topics ? `${pro.name} pakette` : "Kapalı"}</dd>
          </dl>
          <div className="row" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
            <a className="btn red" href="/uygulama">Uygulamayı aç</a>
            <Link className="btn ghost" href="/programim">Programım</Link>
            <Link className="btn ghost" href="/yetkilerim">Yetkilerim</Link>
            {a.plan !== "pro" && <Link className="btn ghost" href="/odeme/pro">{pro.name}'ya geç ({pro.price} TL)</Link>}
            {a.plan === "pro" && <Link className="btn ghost" href="/odeme/pro">Süreyi uzat</Link>}
          </div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: 22, marginBottom: 12 }}>Ödemeler</h2>
          {pays.length === 0 ? <p style={{ color: "var(--mute)", margin: 0 }}>Henüz ödeme yok.</p> : (
            <table className="pay">
              <thead><tr><th>Tarih</th><th>Paket</th><th>Tutar</th><th>Durum</th></tr></thead>
              <tbody>{pays.map((p, i) => (
                <tr key={i}><td>{date(p.created_at)}</td><td>{nameOf(p.plan)}</td><td>{tl(Number(p.amount))}</td><td>{STATUS[p.status] || p.status}</td></tr>
              ))}</tbody>
            </table>
          )}
          <form method="post" action="/api/auth/logout" style={{ marginTop: 20 }}>
            <button className="btn ghost" type="submit">Çıkış yap</button>
          </form>
        </div>
      </div>
    </div></div>
  );
}
