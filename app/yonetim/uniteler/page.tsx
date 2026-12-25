import { getUnits } from "@/lib/units";
import { getPlans } from "@/lib/plans";
import UnitEditor from "./UnitEditor";

export default async function UniteYonetimi() {
  const [units, plans] = await Promise.all([getUnits(), getPlans()]);
  return (
    <>
      <h1>Üniteler ve konular</h1>
      <p className="lead">Konu anlatımında görünen üniteleri ve konuları düzenle; her ünitenin hangi pakette açık olacağını seç. Değişiklikler kaydettiğin anda uygulamada görünür.</p>
      <UnitEditor units={units} plans={plans.map((p) => ({ id: p.id, name: p.name, topics: p.caps.topics, active: p.active }))} />
    </>
  );
}
