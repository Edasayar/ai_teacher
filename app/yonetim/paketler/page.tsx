import { getPlans, CAPABILITIES } from "@/lib/plans";
import PlanEditor from "./PlanEditor";

export default async function PaketYonetimi() {
  const plans = await getPlans();
  return (
    <>
      <h1>Paket içerikleri</h1>
      <p className="lead">Bir paket seç; fiyatını, süresini, yetkilerini ve fiyat kartındaki maddeleri düzenle. Kaydettiğin anda sitede ve uygulamada geçerli olur.</p>
      <PlanEditor plans={plans} capabilities={CAPABILITIES.map((c) => ({ ...c }))} />
    </>
  );
}
