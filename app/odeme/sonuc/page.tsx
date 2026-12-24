import Link from "next/link";
import { getPlan } from "@/lib/plans";

export const dynamic = "force-dynamic";

export const metadata = { title: "Ödeme sonucu · AI Öğretmen" };

export default async function Sonuc({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const ok = sp.durum === "basarili";
  const plan = await getPlan(sp.paket || "");
  return (
    <div className="page"><div className="wrap"><div className="auth" style={{ textAlign: "center" }}>
      <h1>{ok ? "Ödemen alındı" : "Ödeme tamamlanamadı"}</h1>
      <div className="card" style={{ marginTop: 20 }}>
        {ok ? (
          <>
            <p style={{ fontSize: 19 }}><b>{plan?.name}</b> paketin açıldı. {plan?.caps.topics ? "Konu anlatımları da artık seninle." : ""}</p>
            <a className="btn red" href="/uygulama">Uygulamayı aç</a>
          </>
        ) : (
          <>
            <p>{sp.mesaj || "Kartından çekim yapılmadı. Bilgilerini kontrol edip tekrar deneyebilirsin."}</p>
            <Link className="btn red" href="/paketler">Paketlere dön</Link>
          </>
        )}
      </div>
    </div></div></div>
  );
}
