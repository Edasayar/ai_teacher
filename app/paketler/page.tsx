import Pricing from "../components/Pricing";
import { currentUser } from "@/lib/auth";
import { activePlan } from "@/lib/access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Paketler · AI Öğretmen" };

export default async function Paketler() {
  const u = await currentUser();
  const sub = u ? await activePlan(u.id) : undefined;
  return (
    <div className="page"><div className="wrap">
      <h1>Paketler</h1>
      <p className="lead">Aylık paketler 30 gün geçerlidir ve otomatik yenilenmez. Ödemeler iyzico ile güvenle alınır.</p>
      <Pricing current={sub?.plan} />
    </div></div>
  );
}
