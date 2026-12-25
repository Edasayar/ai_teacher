import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";
import { getPlans, CAPABILITIES } from "@/lib/plans";
import { q } from "@/lib/db";
import { weekReport } from "@/lib/schedule";
import { getProfile, getStats, gradeLabel, goalLabel } from "@/lib/profile";
import { todayTR, weekStart, addDays, DAY_SHORT } from "@/lib/week";
import ProfileSettings from "./ProfileSettings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profilim · AI Öğretmen" };

const long = (d: string | Date) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(d));
const dm = (d: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const tl = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
const STATUS: Record<string, string> = { paid: "Ödendi", pending: "Bekliyor", failed: "Başarısız" };
const ICON = { done: "✓", missed: "✕", today: "●", upcoming: "○" } as const;

export default async function Profil() {
  const u = await currentUser();
  if (!u) redirect("/giris?next=/profil");
  const [p, a, plans, st, r] = await Promise.all([getProfile(u.id), getAccess(u), getPlans(), getStats(u.id), weekReport(u.id)]);
  const { rows: pays } = await q("SELECT plan, amount, status, created_at FROM payments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", [u.id]);
  const nameOf = (id: string) => plans.find((x) => x.id === id)?.name || id;
  const pro = plans.find((x) => x.id === "pro");
  const paid = a.plan === "standard" || a.plan === "pro";
  const daysLeft = a.endsAt ? Math.max(0, Math.ceil((new Date(a.endsAt).getTime() - Date.now()) / 864e5)) : 0;
  const initials = (p?.name || u.name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("tr-TR")).join("");
  const meta = [gradeLabel(p?.grade || null), goalLabel(p?.goal || null)].filter(Boolean).join(" · ");
  const pct = a.weeklyLimit ? Math.round((a.remaining / a.weeklyLimit) * 100) : 0;
  const max = Math.max(1, ...st.weeks.map((w) => w.n));
  const thisWeek = weekStart(todayTR()), today = todayTR();
  const weekTotal = st.weeks.reduce((s, w) => s + w.n, 0);

  return (
    <div className="page pf"><div className="wrap">
      {/* Üst kart */}
      <section className="pf-head" aria-label="Profil">
        <div className="pf-av" aria-hidden="true">{initials}</div>
        <div className="pf-id">
          <h1>{p?.name || u.name}</h1>
          <p>{meta || <Link href="#ayarlar">Sınıfını ve hedefini ekle</Link>}</p>
          <span className="pf-since">{long(p?.createdAt || u.created_at)} tarihinden beri üye</span>
        </div>
        <div className="pf-head-act">
          <span className={`pf-plan ${a.plan}`}>{a.planName}</span>
          <a className="btn red sm" href="/uygulama">Uygulamayı aç</a>
        </div>
      </section>

      {/* Özet kutuları */}
      <section className="pf-tiles" aria-label="Özet">
        <div className="pf-tile">
          <span className="k">{a.plan === "trial" ? "Deneme hakkı" : "Bu hafta kalan"}</span>
          <b>{a.remaining}<small>{paid ? ` / ${a.weeklyLimit}` : " soru"}</small></b>
          {paid && <div className="bar" role="progressbar" aria-label="Bu hafta kalan soru hakkı" aria-valuemin={0} aria-valuemax={a.weeklyLimit} aria-valuenow={a.remaining}><i style={{ width: `${pct}%` }} /></div>}
          {a.bonus > 0 && <span className="s gift">🎁 +{a.bonus} ödül dahil</span>}
          {paid && !a.bonus && <span className="s">Pazartesi yenilenir</span>}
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
        <div className="pf-tile">
          <span className="k">Toplam</span>
          <b>{st.totalQuestions}<small> soru</small></b>
          <span className="s">{st.lessons} hazır ders · {st.studyDays} çalışma günü</span>
        </div>
      </section>

      <div className="pf-grid">
        <div className="pf-col">
          {/* Son 8 hafta */}
          <section className="card pf-card" aria-labelledby="pf-act">
            <div className="pf-ch"><h2 id="pf-act">Son 8 hafta</h2><span>{weekTotal} soru</span></div>
            <div className="pf-chart" role="img" aria-label={`Haftalık çözülen soru: ${st.weeks.map((w) => `${dm(w.start)} haftası ${w.n}`).join(", ")}`}>
              {st.weeks.map((w) => (
                <div key={w.start} className={`c${w.start === thisWeek ? " now" : ""}`} title={`${dm(w.start)} – ${dm(addDays(w.start, 6))}: ${w.n} soru`}>
                  <span className="v">{w.n || ""}</span>
                  <i style={{ height: `${w.n ? Math.max(4, (w.n / max) * 100) : 0}%` }} />
                  <span className="l">{w.start === thisWeek ? "Bu hafta" : dm(w.start)}</span>
                </div>
              ))}
            </div>
            {weekTotal === 0 && <p className="pf-empty">Henüz soru çözmedin. İlk sorunu sorduğunda ilerlemen burada görünür.</p>}
          </section>

          {/* Bu hafta */}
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
            ) : <p className="pf-empty">Ders günlerini ve saatini seç; takvimine hatırlatma ekle{a.streakBonus ? `, programına uyduğun her hafta +${a.streakBonus} soru kazan` : ""}.</p>}
            {r && a.streakBonus > 0 && <p className="pf-note">🎁 Bu haftaki derslerinin hepsini yaparsan gelecek hafta +{a.streakBonus} soru hakkı.</p>}
          </section>
        </div>

        <div className="pf-col">
          {/* Paket */}
          <section className="card pf-card" aria-labelledby="pf-pk">
            <div className="pf-ch"><h2 id="pf-pk">Paketim</h2>{a.plan !== "pro" && <Link className="lnk" href="/paketler">{paid ? "Yükselt" : "Paket seç"} →</Link>}</div>
            <dl className="pf-kv">
              <dt>Paket</dt><dd>{a.planName}</dd>
              {a.endsAt && <><dt>Bitiş</dt><dd>{long(a.endsAt)} <span className="mute">({daysLeft} gün)</span></dd></>}
              {paid && <><dt>Haftalık hak</dt><dd>{a.baseWeekly} soru{a.streakBonus ? ` + ${a.streakBonus} ödül` : ""}</dd></>}
            </dl>
            {a.plan === "pro" && <Link className="btn ghost sm" href="/odeme/pro">Süreyi uzat</Link>}
            {a.plan === "standard" && pro && <Link className="btn ghost sm" href="/odeme/pro">{pro.name}'ya geç · {tl(pro.price)}</Link>}
          </section>

          {/* Yetkiler */}
          <section className="card pf-card" aria-labelledby="pf-yt">
            <div className="pf-ch"><h2 id="pf-yt">Yetkilerim</h2><Link className="lnk" href="/yetkilerim">Ayrıntılar →</Link></div>
            <ul className="pf-caps">
              {CAPABILITIES.map((c) => <li key={c.key} className={a.caps[c.key] ? "on" : "off"}><span aria-hidden="true">{a.caps[c.key] ? "✓" : "🔒"}</span>{c.label}<span className="sr">{a.caps[c.key] ? " (açık)" : " (kapalı)"}</span></li>)}
            </ul>
          </section>
        </div>
      </div>

      {/* Hesap ayarları */}
      <section id="ayarlar" className="card pf-card pf-set" aria-labelledby="pf-st">
        <h2 id="pf-st">Hesap ayarları</h2>
        <ProfileSettings initial={{ name: p?.name || u.name, grade: p?.grade || "", goal: p?.goal || "" }} email={u.email} />
        <details className="pf-pay">
          <summary>Ödeme geçmişi <span className="mute">({pays.length})</span></summary>
          {pays.length === 0 ? <p className="pf-empty">Henüz ödeme yok.</p> : (
            <table className="pay">
              <thead><tr><th>Tarih</th><th>Paket</th><th>Tutar</th><th>Durum</th></tr></thead>
              <tbody>{pays.map((x: any, i: number) => <tr key={i}><td>{long(x.created_at)}</td><td>{nameOf(x.plan)}</td><td>{tl(Number(x.amount))}</td><td>{STATUS[x.status] || x.status}</td></tr>)}</tbody>
            </table>
          )}
        </details>
        <form method="post" action="/api/auth/logout" className="pf-out"><button className="btn ghost sm" type="submit">Çıkış yap</button></form>
      </section>
    </div></div>
  );
}
