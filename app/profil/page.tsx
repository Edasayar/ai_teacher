import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";
import { getPlans, CAPABILITIES } from "@/lib/plans";
import { q } from "@/lib/db";
import { weekReport } from "@/lib/schedule";
import { getProfile, getStats, gradeLabel, goalLabel } from "@/lib/profile";
import { analysis, listHistory } from "@/lib/history";
import { getBadges } from "@/lib/badges";
import { getExamDates, daysUntil } from "@/lib/settings";
import { getPrefs } from "@/lib/notify";
import { pushCount } from "@/lib/push";
import { mailConfigured } from "@/lib/mail";
import { plainMath } from "@/lib/plain";
import { todayTR, weekStart, addDays, DAY_SHORT } from "@/lib/week";
import ProfileSettings from "./ProfileSettings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profilim · AI Öğretmen" };

const long = (d: string | Date) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(d));
const dm = (d: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const tl = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
const STATUS: Record<string, string> = { paid: "Ödendi", pending: "Bekliyor", failed: "Başarısız" };
const ICON = { done: "✓", missed: "✕", today: "●", upcoming: "○" } as const;
const KIND: Record<string, string> = { solve: "Soru", practice: "Benzer soru", topic: "Konu" };
const rateCls = (r: number | null) => (r == null ? "" : r >= 70 ? "ok" : r >= 50 ? "mid" : "low");

export default async function Profil() {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/profil");
  const [p, a, plans, st, r, an, dates, recent, prefs, devices] = await Promise.all([getProfile(u.id), getAccess(u), getPlans(), getStats(u.id), weekReport(u.id),
    analysis(u.id), getExamDates(), listHistory(u.id, { limit: 3 }), getPrefs(u.id), pushCount(u.id)]);
  const badges = await getBadges(u.id, r?.streak || 0);
  const { rows: pays } = await q("SELECT plan, amount, status, created_at FROM payments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", [u.id]);
  const nameOf = (id: string) => plans.find((x) => x.id === id)?.name || id;
  const pro = plans.find((x) => x.id === "pro");
  const paid = a.plan === "standard" || a.plan === "pro";
  const today = todayTR(), thisWeek = weekStart(today);
  const daysLeft = a.endsAt ? Math.max(0, Math.ceil((new Date(a.endsAt).getTime() - Date.now()) / 864e5)) : 0;
  const initials = (p?.name || u.name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("tr-TR")).join("");
  const meta = [gradeLabel(p?.grade || null), goalLabel(p?.goal || null)].filter(Boolean).join(" · ");
  const exam = p?.goal && p.goal !== "okul" ? { name: p.goal, days: daysUntil((dates as Record<string, string>)[p.goal], today) } : null;
  const pct = a.weeklyLimit ? Math.round((a.remaining / a.weeklyLimit) * 100) : 0;
  const max = Math.max(1, ...st.weeks.map((w) => w.n));
  const weekQ = st.weeks.find((w) => w.start === thisWeek)?.n || 0;
  const goal = p?.weeklyGoal || null;
  const earned = badges.filter((b) => b.earned), next = badges.filter((b) => !b.earned).sort((x, y) => y.have / y.need - x.have / x.need)[0];

  return (
    <div className="page pf"><div className="wrap">
      <section className="pf-head" aria-label="Profil">
        <div className="pf-av" aria-hidden="true">{initials}</div>
        <div className="pf-id">
          <h1>{p?.name || u.name}</h1>
          <p>{meta || <a href="#ayarlar">Sınıfını ve hedefini ekle</a>}</p>
          <span className="pf-since">{long(p?.createdAt || u.created_at)} tarihinden beri üye · {earned.length} rozet</span>
        </div>
        {exam?.days != null && <div className="pf-count" title={`${exam.name}: ${long((dates as Record<string, string>)[exam.name] + "T12:00:00Z")}`}><b>{exam.days}</b><span>gün kaldı<br />{exam.name}</span></div>}
        <div className="pf-head-act">
          <span className={`pf-plan ${a.plan}`}>{a.planName}</span>
          <a className="btn red sm" href="/uygulama">Uygulamayı aç</a>
        </div>
      </section>

      <section className="pf-tiles" aria-label="Özet">
        <div className="pf-tile">
          <span className="k">{a.plan === "trial" ? "Deneme hakkı" : "Bu hafta kalan"}</span>
          <b>{a.remaining}<small>{paid ? ` / ${a.weeklyLimit}` : " soru"}</small></b>
          {paid && <div className="bar" role="progressbar" aria-label="Bu hafta kalan soru hakkı" aria-valuemin={0} aria-valuemax={a.weeklyLimit} aria-valuenow={a.remaining}><i style={{ width: `${pct}%` }} /></div>}
          {a.bonus > 0 ? <span className="s gift">🎁 +{a.bonus} ödül dahil</span> : paid ? <span className="s">Pazartesi yenilenir</span> : null}
        </div>
        <div className="pf-tile">
          <span className="k">Haftalık hedefin</span>
          {goal ? <>
            <b>{weekQ}<small> / {goal} soru</small></b>
            <div className="bar goal" role="progressbar" aria-label="Haftalık hedef" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, weekQ)}><i style={{ width: `${Math.min(100, Math.round((weekQ / goal) * 100))}%` }} /></div>
            <span className="s">{weekQ >= goal ? "🎉 Hedefe ulaştın!" : `${goal - weekQ} soru kaldı`}</span>
          </> : <><b>—</b><span className="s"><a href="#ayarlar">Hedef koy</a> ve ilerlemeni izle</span></>}
        </div>
        <div className="pf-tile">
          <span className="k">Bu haftaki dersler</span>
          <b>{r ? <>{r.done}<small> / {r.total}</small></> : "—"}</b>
          <span className="s">{r ? (r.missed ? `${r.missed} ders kaçırıldı` : "Programına uyuyorsun") : <Link href="/programim">Program oluştur</Link>}</span>
        </div>
        <div className="pf-tile">
          <span className="k">Seri</span>
          <b>{r?.streak ? <>🔥 {r.streak}<small> hafta</small></> : <>0<small> hafta</small></>}</b>
          <span className="s">Eksiksiz geçen ardışık haftalar</span>
        </div>
      </section>

      <div className="pf-grid">
        <div className="pf-col">
          <section className="card pf-card" aria-labelledby="pf-act">
            <div className="pf-ch"><h2 id="pf-act">Son 8 hafta</h2><span>{st.totalQuestions} soru · {st.lessons} hazır ders · {st.studyDays} gün</span></div>
            <div className="pf-chart" role="img" aria-label={`Haftalık çözülen soru: ${st.weeks.map((w) => `${dm(w.start)} haftası ${w.n}`).join(", ")}`}>
              {st.weeks.map((w) => (
                <div key={w.start} className={`c${w.start === thisWeek ? " now" : ""}`} title={`${dm(w.start)} – ${dm(addDays(w.start, 6))}: ${w.n} soru`}>
                  <span className="v">{w.n || ""}</span>
                  <i style={{ height: `${w.n ? Math.max(4, (w.n / max) * 100) : 0}%` }} />
                  <span className="l">{w.start === thisWeek ? "Bu hafta" : dm(w.start)}</span>
                </div>
              ))}
            </div>
            {st.totalQuestions === 0 && <p className="pf-empty">Henüz soru çözmedin. İlk sorunu sorduğunda ilerlemen burada görünür.</p>}
          </section>

          <section className="card pf-card" aria-labelledby="pf-an">
            <div className="pf-ch"><h2 id="pf-an">Derslere göre</h2><span>son 90 gün · yoklama başarısı{an.rate != null ? ` %${an.rate}` : ""}</span></div>
            {an.subjects.length ? (
              <ul className="an-list">
                {an.subjects.slice(0, 8).map((x) => (
                  <li key={x.subject}>
                    <span className="n">{x.subject}</span>
                    <span className="q">{x.questions} soru{x.quizzes ? ` · ${x.quizzes} yoklama` : ""}</span>
                    <span className="meter" aria-hidden="true"><i className={rateCls(x.rate)} style={{ width: `${x.rate ?? 0}%` }} /></span>
                    <span className={`r ${rateCls(x.rate)}`} title="Yoklama sorularında ilk denemede doğru oranı">{x.rate == null ? "—" : `%${x.rate}`}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="pf-empty">Soru çözdükçe hangi derste ne kadar çalıştığın ve yoklama sorularındaki başarın burada görünür.</p>}
          </section>

          <section className="card pf-card" aria-labelledby="pf-weak">
            <div className="pf-ch"><h2 id="pf-weak">Zorlandığın konular</h2><Link className="lnk" href="/gecmis?filtre=zor">Hepsi →</Link></div>
            {an.weak.length ? (
              <ul className="an-weak">
                {an.weak.map((w) => (
                  <li key={w.subject + w.topic}>
                    <div><b>{w.topic}</b><span>{w.subject}{w.wrong ? ` · ${w.wrong} yanlış yoklama` : ""}{w.asks ? ` · ${w.asks} kez araya girdin` : ""}</span></div>
                    <Link className="btn ghost sm" href={`/gecmis?ara=${encodeURIComponent(w.topic)}`}>Tekrar et</Link>
                  </li>
                ))}
              </ul>
            ) : <p className="pf-empty">Yoklama sorularında yanıldığın ya da sık soru sorduğun konular burada listelenir. Şimdilik zorlandığın bir konu yok 👏</p>}
          </section>
        </div>

        <div className="pf-col">
          <section className="card pf-card" aria-labelledby="pf-bd">
            <div className="pf-ch"><h2 id="pf-bd">Rozetlerim</h2><span>{earned.length} / {badges.length}</span></div>
            <ul className="bd-grid">
              {badges.map((b) => (
                <li key={b.code} className={b.earned ? "on" : ""} title={`${b.name}: ${b.desc}${b.earned ? "" : ` (${b.have}/${b.need})`}`}>
                  <span aria-hidden="true">{b.icon}</span><span className="sr">{b.name}{b.earned ? " (kazanıldı)" : ` (${b.have}/${b.need})`}</span>
                </li>
              ))}
            </ul>
            {next && <p className="bd-next">Sıradaki: <b>{next.icon} {next.name}</b> · {next.desc} <span className="mute">({next.have}/{next.need})</span></p>}
          </section>

          <section className="card pf-card" aria-labelledby="pf-rc">
            <div className="pf-ch"><h2 id="pf-rc">Son çözdüklerin</h2><Link className="lnk" href="/gecmis">Geçmişim →</Link></div>
            {recent.items.length ? (
              <ul className="rc-list">
                {recent.items.map((x) => (
                  <li key={x.id}>
                    <a href={`/uygulama?gecmis=${x.id}`} title="Tahtada yeniden izle">
                      <span className="k">{KIND[x.kind]}{x.subject ? ` · ${x.subject}` : ""}</span>
                      <span className="t">{plainMath(x.question) || "—"}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="pf-empty">Çözdüğün sorular burada birikir; istediğini tahtada yeniden izleyebilirsin.</p>}
          </section>

          <section className="card pf-card" aria-labelledby="pf-wk">
            <div className="pf-ch"><h2 id="pf-wk">Ders programı</h2><Link className="lnk" href="/programim">{r ? "Düzenle" : "Oluştur"} →</Link></div>
            {r ? (
              <ol className="pf-week">
                {DAY_SHORT.map((d, i) => {
                  const x = r.days.find((y) => y.d === i + 1), date = addDays(thisWeek, i);
                  return <li key={i} className={`${x ? x.status : "off"}${date === today ? " now" : ""}`} title={x ? `${d} ${x.t}` : `${d}: ders yok`}>
                    <span>{d}</span><b aria-hidden="true">{x ? ICON[x.status] : ""}</b><small>{x?.t || ""}</small></li>;
                })}
              </ol>
            ) : <p className="pf-empty">Ders günlerini ve saatini seç; hatırlatma al{a.streakBonus ? `, programına uyduğun her hafta +${a.streakBonus} soru kazan` : ""}.</p>}
            {r && a.streakBonus > 0 && <p className="pf-note">🎁 Bu haftaki derslerinin hepsini yaparsan gelecek hafta +{a.streakBonus} soru hakkı.</p>}
          </section>

          <section className="card pf-card" aria-labelledby="pf-pk">
            <div className="pf-ch"><h2 id="pf-pk">Paketim</h2>{a.plan !== "pro" && <Link className="lnk" href="/paketler">{paid ? "Yükselt" : "Paket seç"} →</Link>}</div>
            <dl className="pf-kv">
              <dt>Paket</dt><dd>{a.planName}</dd>
              {a.endsAt && <><dt>Bitiş</dt><dd>{long(a.endsAt)} <span className="mute">({daysLeft} gün)</span></dd></>}
              {paid && <><dt>Haftalık hak</dt><dd>{a.baseWeekly} soru{a.streakBonus ? ` + ${a.streakBonus} ödül` : ""}</dd></>}
            </dl>
            <ul className="pf-caps">
              {CAPABILITIES.map((c) => <li key={c.key} className={a.caps[c.key] ? "on" : "off"}><span aria-hidden="true">{a.caps[c.key] ? "✓" : "🔒"}</span>{c.label}<span className="sr">{a.caps[c.key] ? " (açık)" : " (kapalı)"}</span></li>)}
            </ul>
            <div className="pf-pk-act">
              {a.plan === "pro" && <Link className="btn ghost sm" href="/odeme/pro">Süreyi uzat</Link>}
              {a.plan === "standard" && pro && <Link className="btn ghost sm" href="/odeme/pro">{pro.name}'ya geç · {tl(pro.price)}</Link>}
              <Link className="lnk" href="/yetkilerim">Yetkilerim →</Link>
            </div>
            {pays.length > 0 && (
              <details className="pf-pay">
                <summary>Ödeme geçmişi <span className="mute">({pays.length})</span></summary>
                <table className="pay">
                  <thead><tr><th>Tarih</th><th>Paket</th><th>Tutar</th><th>Durum</th></tr></thead>
                  <tbody>{pays.map((x: any, i: number) => <tr key={i}><td>{long(x.created_at)}</td><td>{nameOf(x.plan)}</td><td>{tl(Number(x.amount))}</td><td>{STATUS[x.status] || x.status}</td></tr>)}</tbody>
                </table>
              </details>
            )}
          </section>
        </div>
      </div>

      <section id="ayarlar" className="card pf-card pf-set" aria-labelledby="pf-st">
        <h2 id="pf-st">Hesap ayarları</h2>
        <ProfileSettings
          initial={{ name: p?.name || u.name, grade: p?.grade || "", goal: p?.goal || "", weeklyGoal: p?.weeklyGoal ? String(p.weeklyGoal) : "" }} email={u.email}
          prefs={{ lesson: prefs.lesson, late: prefs.late, email: prefs.email }} devices={devices} mail={mailConfigured()}
          parent={{ email: prefs.parentEmail || "", weekly: prefs.parentWeekly, token: prefs.parentToken }} hasSchedule={!!r} />
        <form method="post" action="/api/auth/logout" className="pf-out"><button className="btn ghost sm" type="submit">Çıkış yap</button></form>
      </section>
    </div></div>
  );
}
