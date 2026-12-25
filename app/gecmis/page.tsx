import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { listHistory, historySubjects } from "@/lib/history";
import HistoryList from "./HistoryList";

export const dynamic = "force-dynamic";
export const metadata = { title: "Geçmişim · AI Öğretmen" };

export default async function Gecmis({ searchParams }: { searchParams: Promise<{ ara?: string; filtre?: string; ders?: string }> }) {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/gecmis");
  const sp = await searchParams;
  const f = { search: (sp.ara || "").slice(0, 80), filter: ["zor", "foto", "konu"].includes(sp.filtre || "") ? sp.filtre! : "", subject: (sp.ders || "").slice(0, 40) };
  const [first, subjects] = await Promise.all([listHistory(u.id, { search: f.search || undefined, filter: f.filter || undefined, subject: f.subject || undefined }), historySubjects(u.id)]);
  return (
    <div className="page hs"><div className="wrap">
      <div className="hs-head">
        <div>
          <span className="eyebrow">Geçmişim</span>
          <h1>Çözdüğün sorular ve dersler</h1>
          <p className="lead">Herhangi birini tahtada yeniden izleyebilirsin; tekrar izlemek soru hakkından düşmez.</p>
        </div>
        <Link className="btn ghost sm" href="/profil">← Profilim</Link>
      </div>
      <HistoryList initial={first} subjects={subjects} filters={f} />
    </div></div>
  );
}
