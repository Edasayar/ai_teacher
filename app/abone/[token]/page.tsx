import { notFound } from "next/navigation";
import { byToken } from "@/lib/newsletter";
import SubAction from "./SubAction";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bülten aboneliği", robots: { index: false, follow: false } };

// E-postadaki bağlantı buraya gelir. Bağlantıyı açmak tek başına bir şey değiştirmez
// (e-posta güvenlik tarayıcıları bağlantıları önceden açabilir); işlem butonla yapılır.
export default async function Abone({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await byToken(token);
  if (!s) notFound();
  return <div className="ab"><SubAction token={token} email={s.email} initial={s.status} /></div>;
}
