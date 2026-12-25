import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";
import { getPlans, CAPABILITIES } from "@/lib/plans";
import { unitsFor } from "@/lib/units";
import { weekReport } from "@/lib/schedule";

export const dynamic = "force-dynamic";
export const metadata = { title: "Yetkilerim · AI Öğretmen" };

const date = (d: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(d));

export default async function Yetkilerim() {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/yetkilerim");
  const a = await getAccess(u);
  const plans = (await getPlans()).filter((p) => p.active);
  const lessonWeek = await weekReport(u.id);
  const units = await unitsFor(a, Object.fromEntries(plans.map((p) => [p.id, p.caps.topics])));
  const nameOf = (id: string) => plans.find((p) => p.id === id)?.name || id;

  const paid = a.plan === "standard" || a.plan === "pro";
  const daysLeft = a.endsAt ? Math.max(0, Math.ceil((new Date(a.endsAt).getTime() - Date.now()) / 864e5)) : 0;
  const pct = paid && a.weeklyLimit ? Math.round((a.remaining / a.weeklyLimit) * 100) : 0;

  // Sınav → ders grupları (kataloğun sırasıyla); ilk açık üniteli grup açık gelir.
  const groups: { key: string; exam: string; subject: string; units: typeof units }[] = [];
  for (const x of units) {
    const key = `${x.exam}|${x.subject}`;
    let g = groups.find((y) => y.key === key);
    if (!g) groups.push(g = { key, exam: x.exam, subject: x.subject, units: [] });
    g.units.push(x);
  }
  const firstOpen = Math.max(0, groups.findIndex((g) => g.units.some((x) => !x.locked)));
  const openUnits = units.filter((x) => !x.locked);
  const openTopics = openUnits.reduce((n, x) => n + x.topics.length, 0);
  const allTopics = units.reduce((n, x) => n + x.topics.length, 0);

  // Bir yetki kapalıysa onu açan paket(ler)
  const upsell = (key: (typeof CAPABILITIES)[number]["key"]) => plans.filter((p) => p.id !== a.plan && p.caps[key]);

  return (
    <div className="page yk"><div className="wrap">
      <span className="eyebrow">Yetkilerim</span>
      <h1>{u.name}, neleri kullanabilirsin?</h1>

      <section className="yk-plan card" aria-labelledby="yk-plan">
        <div>
          <h2 id="yk-plan">{a.planName}</h2>
          {paid && a.endsAt && <p className="sub">{date(a.endsAt)} tarihine kadar · <b>{daysLeft} gün</b> kaldı</p>}
          {a.plan === "trial" && <p className="sub">Kart bilgisi istemeden denemen için <b>{a.trialLeft}</b> ücretsiz soru hakkın kaldı.</p>}
          {a.plan === "none" && <p className="sub">Şu an etkin bir paketin yok. Bir paket seçerek devam edebilirsin.</p>}
        </div>
        {paid && (
          <div className="yk-quota">
            <div className="lbl"><span>Bu hafta kalan soru hakkı</span><b>{a.remaining} / {a.weeklyLimit}</b>{a.bonus > 0 && <em className="gift"> 🎁 +{a.bonus} ödül dahil</em>}</div>
            <div className="bar" role="progressbar" aria-label="Bu hafta kalan soru hakkı" aria-valuemin={0} aria-valuemax={a.weeklyLimit} aria-valuenow={a.remaining}><i style={{ width: `${pct}%` }} /></div>
            <small>Haklar her pazartesi 00:00'da yenilenir.{a.streakBonus > 0 ? ` Programına eksiksiz uyduğun haftanın ardından +${a.streakBonus} soru ödülü eklenir.` : ""} Hazır konu anlatımlarını izlemek ve ders sırasında araya girip soru sormak hakkından düşmez.</small>
          </div>
        )}
        <div className="yk-cta">
          <a className="btn red" href="/uygulama">Uygulamayı aç</a>
          {a.plan !== "pro" && <Link className="btn ghost" href="/paketler">{paid ? "Paketi yükselt" : "Paket seç"}</Link>}
        </div>
      </section>

      <section className="yk-sched card" aria-label="Ders programı">
        <div>
          <b>Ders programın</b>
          {lessonWeek ? <span>Bu hafta {lessonWeek.done} / {lessonWeek.total} ders{lessonWeek.streak > 0 ? ` · 🔥 ${lessonWeek.streak} hafta üst üste` : ""}
            {lessonWeek.today?.status === "today" ? ` · Bugün ${lessonWeek.today.t}'da dersin var` : lessonWeek.today?.status === "missed" ? " · Bugünkü dersini kaçırdın" : ""}</span>
            : <span>Henüz ders programın yok. Günlerini ve saatini seç, takvimine ekleyip hatırlatma al.</span>}
          {a.streakBonus > 0 && <span>🎁 Programındaki derslerin hepsini yaptığın her haftanın ardından sonraki hafta +{a.streakBonus} soru hakkı.</span>}
        </div>
        <Link className="btn ghost" href="/programim">{lessonWeek ? "Programımı gör" : "Program oluştur"}</Link>
      </section>

      <section aria-labelledby="yk-caps">
        <h2 id="yk-caps" className="yk-h">Özellikler</h2>
        <ul className="yk-caps">
          {CAPABILITIES.map((c) => {
            const on = a.caps[c.key];
            const ups = on ? [] : upsell(c.key);
            return (
              <li key={c.key} className={on ? "on" : "off"}>
                <span className="ico" aria-hidden="true">{on ? "✓" : "🔒"}</span>
                <div>
                  <b>{c.label}</b>
                  <small>{c.desc}</small>
                </div>
                <span className="st">
                  {on ? "Açık" : ups.length ? <Link href={`/odeme/${ups[0].id}`}>{ups.map((p) => p.name).join(" / ")} paketinde</Link> : "Kapalı"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="yk-units">
        <div className="yk-hrow">
          <h2 id="yk-units" className="yk-h">Konu anlatımları</h2>
          {units.length > 0 && <span className="yk-count">{openUnits.length} / {units.length} ünite · {openTopics} / {allTopics} konu açık</span>}
        </div>
        {units.length === 0 ? <p className="sub">Henüz yayında konu anlatımı yok.</p> : groups.map((g, gi) => (
          <details key={g.key} className="yk-grp" open={gi === firstOpen}>
            <summary>
              <span className="ex">{g.exam}</span><b>{g.subject}</b>
              <span className="c">{g.units.filter((x) => !x.locked).length} / {g.units.length} ünite açık</span>
            </summary>
            <div className="yk-units">
              {g.units.map((x, i) => (
                <div key={x.id} className={`yk-unit ${x.locked ? "locked" : ""}`}>
                  <div className="hd">
                    <span className="n">{i + 1}</span>
                    <div>
                      <h3>{x.title}</h3>
                      <small>{x.grade ? `${x.grade}. sınıf · ` : ""}{x.topics.length} konu</small>
                    </div>
                    {x.locked && <span className="lock">🔒 {x.openIn.length ? `${x.openIn.map(nameOf).join(" / ")} paketinde` : "Kapalı"}</span>}
                  </div>
                  <ul>
                    {x.topics.map((t) => (
                      <li key={t.id}>{x.locked ? <span>{t.title}</span> : <a href={`/uygulama?konu=${t.id}`}>{t.title}</a>}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        ))}
      </section>
    </div></div>
  );
}
