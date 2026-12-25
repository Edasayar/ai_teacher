import { listSubs, subCounts, listCampaigns } from "@/lib/newsletter";
import { mailConfigured } from "@/lib/mail";
import Bulten from "./Bulten";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bülten · Yönetim" };

export default async function Aboneler() {
  const [subs, counts, campaigns] = await Promise.all([listSubs(), subCounts(), listCampaigns()]);
  return (
    <>
      <h1>Bülten</h1>
      <p className="lead">Anasayfadan abone olanlara kampanya ve haber e-postası gönder. Yalnızca e-postadaki bağlantıyla aboneliğini onaylayanlara gider.</p>
      <Bulten subs={subs} counts={counts} campaigns={campaigns} mail={mailConfigured()} />
    </>
  );
}
