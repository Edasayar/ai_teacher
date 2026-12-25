import { getExamDates } from "@/lib/settings";
import { mailConfigured } from "@/lib/mail";
import { q } from "@/lib/db";
import SettingsForm from "./SettingsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ayarlar · Yönetim" };

export default async function Ayarlar() {
  const dates = await getExamDates();
  const { rows } = await q(`SELECT (SELECT COUNT(*) FROM push_subs) AS push, (SELECT COUNT(*) FROM users WHERE parent_weekly) AS parents,
    (SELECT COUNT(*) FROM sent_log WHERE sent_at > NOW() - INTERVAL '7 days') AS sent`);
  return (
    <>
      <h1>Ayarlar</h1>
      <p className="lead">Sınav tarihleri ve bildirim altyapısı.</p>
      <SettingsForm dates={dates} mail={mailConfigured()} counts={{ push: Number(rows[0].push), parents: Number(rows[0].parents), sent: Number(rows[0].sent) }} />
    </>
  );
}
