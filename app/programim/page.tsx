import Link from "next/link";
import { LESSON_GOAL } from "@/lib/config";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";
import { getSchedule, maxDaysFor, weekReport, dayPoints } from "@/lib/schedule";
import { todayTR, weekStart, addDays, DAY_NAMES, DAY_SHORT } from "@/lib/week";
import ScheduleEditor from "./ScheduleEditor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Programım · AI Öğretmen" };

const LABEL = { done: "Yapıldı", missed: "Kaçırıldı", today: "Bugün", upcoming: "Sırada" } as const;
const ICON = { done: "✓", missed: "✕", today: "●", upcoming: "○" } as const;
const dm = (d: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export default async function Programim() {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/programim");
  const [s, maxDays, a] = await Promise.all([getSchedule(u.id), maxDaysFor(u.id), getAccess(u)]);
  const r = await weekReport(u.id, s);
  const thisWeek = weekStart(todayTR());
  const canChange = !s || (!s.locked && s.changedWeek !== thisWeek);
  const why = !s ? null : s.locked ? "Programın yönetici tarafından kilitlendi; değiştirmek için bize yaz."
    : s.changedWeek === thisWeek ? `Programını bu hafta değiştirdin. ${dm(addDays(thisWeek, 7))} Pazartesi yeniden değiştirebilirsin.` : null;
  const today = todayTR();
  const pts = Math.min(await dayPoints(u.id), LESSON_GOAL), left = LESSON_GOAL - pts;
  const need = `${left} soru çözümünü sonuna kadar izle ya da bir konu anlatımını bitir`;

  let msg: { kind: string; text: string } | null = null;
  if (r?.today?.status === "today") msg = { kind: "info", text: pts ? `Bugünkü dersin sürüyor: ${pts}/${LESSON_GOAL}. Tamamlamak için ${need}.` : `Bugün saat ${r.today.t}'da dersin var. Dersi tamamlamak için ${LESSON_GOAL} soru çözümünü sonuna kadar izle ya da bir konu anlatımını bitir.` };
  else if (r?.today?.status === "missed") msg = { kind: "warn", text: `Bugünkü dersin henüz tamamlanmadı (${pts}/${LESSON_GOAL}). Gün bitmeden telafi edebilirsin: ${need}.` };
  else if (r?.today?.status === "done") msg = { kind: "ok", text: "Bugünkü dersini tamamladın. Harika gidiyorsun!" };
  // Seri ödülü: geçen hafta eksiksizse bu hafta ek hak; değilse bu hafta tamamlarsa gelecek hafta kazanır.
  const reward = a.streakBonus <= 0 ? null
    : a.bonus > 0 ? { kind: "gift", text: `🎁 Geçen haftaki derslerinin hepsini yaptın: bu hafta +${a.bonus} soru hakkı kazandın (toplam ${a.weeklyLimit}).${r && r.total ? " Bu haftayı da tamamlarsan ödül devam eder." : ""}` }
    : r && r.total ? (r.missed > 0
        ? { kind: "info", text: `Bu hafta ${r.missed} dersini kaçırdığın için gelecek haftanın +${a.streakBonus} soru ödülü bu sefer yok. Gelecek hafta programına tam uyarsan ödülü yeniden kazanırsın.` }
        : { kind: "info", text: `🎁 Bu haftaki derslerinin hepsini yaparsan gelecek hafta +${a.streakBonus} soru hakkı kazanırsın.` })
    : null;

  return (
    <div className="page pg"><div className="wrap">
      <span className="eyebrow">Programım</span>
      <h1>Haftalık ders programın</h1>
      <p className="lead">Hangi günler ve saatte çalışacağını seç. Program hemen geçerli olur; takvimine ekleyip ders saatinde hatırlatma alabilirsin.</p>

      {r && (
        <section className="card pg-week" aria-labelledby="pg-w">
          <div className="pg-wh">
            <h2 id="pg-w">Bu hafta <span>{dm(thisWeek)} – {dm(addDays(thisWeek, 6))}</span></h2>
            <div className="pg-stats">
              <b>{r.done} / {r.total}</b> ders
              {r.streak > 0 && <span className="streak" title="Programına eksiksiz uyduğun ardışık haftalar">🔥 {r.streak} hafta üst üste</span>}
            </div>
          </div>
          {msg && <div className={`pg-msg ${msg.kind}`} role="status">{msg.text}</div>}
          {reward && <div className={`pg-msg ${reward.kind}`}>{reward.text}</div>}
          <ol className="pg-days">
            {DAY_NAMES.map((name, i) => {
              const date = addDays(thisWeek, i);
              const x = r.days.find((y) => y.d === i + 1);
              return (
                <li key={i} className={`${x ? x.status : "off"}${date === today ? " now" : ""}`}>
                  <span className="dn">{DAY_SHORT[i]}</span>
                  <span className="dt">{dm(date)}</span>
                  {x ? <><span className="ic" aria-hidden="true">{ICON[x.status]}</span><span className="st">{x.t} · {LABEL[x.status]}</span></>
                    : s?.slots.some((y) => y.d === i + 1) ? <span className="st">Program öncesi</span> : <span className="st">Ders yok</span>}
                </li>
              );
            })}
          </ol>
          <div className="pg-cta">
            <a className="btn red" href="/uygulama">Uygulamayı aç</a>
            <a className="btn ghost" href="/api/schedule/ics" download>📅 Takvimime ekle</a>
            <small>Takvim dosyası, ders saatinden 10 dakika önce telefonunda ya da bilgisayarında hatırlatma kurar.</small>
          </div>
        </section>
      )}

      <section className="card pg-edit" aria-labelledby="pg-e">
        <h2 id="pg-e">{s ? "Programını düzenle" : "Programını oluştur"}</h2>
        <p className="sub">
          En fazla <b>{maxDays} gün</b> seçebilirsin. {s ? "Programını haftada bir değiştirebilirsin." : "İlk programından sonra haftada bir değişiklik yapabilirsin."}
          {a.streakBonus > 0 && ` Programındaki derslerin hepsini yaptığın her haftanın ardından, sonraki hafta +${a.streakBonus} soru hakkı kazanırsın.`}
        </p>
        <ScheduleEditor initial={s?.slots || null} maxDays={maxDays} canChange={canChange} why={why} />
      </section>

      <p className="pg-more"><Link href="/yetkilerim">Yetkilerim</Link> · <Link href="/profil">Profilim</Link></p>
    </div></div>
  );
}
