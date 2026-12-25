import { notFound } from "next/navigation";
import { userByParentToken, parentSummary, getPrefs } from "@/lib/notify";
import { getBadges } from "@/lib/badges";
import { addDays, DAY_SHORT } from "@/lib/week";
import Unsubscribe from "./Unsubscribe";

export const dynamic = "force-dynamic";
export const metadata = { title: "Veli raporu · AI Öğretmen", robots: { index: false, follow: false } };

const dm = (d: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const ICON = { done: "✓", missed: "✕", today: "●", upcoming: "○" } as const;

export default async function Veli({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ abonelik?: string }> }) {
  const { token } = await params;
  const u = await userByParentToken(token);
  if (!u) notFound();
  const [s, prefs] = await Promise.all([parentSummary(u), getPrefs(u.id)]);
  const badges = (await getBadges(u.id, s.report?.streak || 0)).filter((b) => b.earned);
  const max = Math.max(1, ...s.stats.weeks.map((w) => w.n));
  const wantStop = (await searchParams).abonelik === "iptal";
  const first = s.name.split(" ")[0];

  return (
    <div className="page pf vl"><div className="wrap">
      <section className="pf-head" aria-label="Öğrenci">
        <div className="pf-id">
          <span className="pf-since">Veli raporu · salt okunur</span>
          <h1>{s.name}</h1>
          <p>{s.meta || "—"} · {s.planName}</p>
        </div>
        {s.exam?.days != null && <div className="pf-count"><b>{s.exam.days}</b><span>gün kaldı<br />{s.exam.name}</span></div>}
      </section>

      {wantStop && prefs.parentWeekly && <Unsubscribe token={token} />}

      <section className="pf-tiles" aria-label="Özet">
        <div className="pf-tile"><span className="k">Bu hafta çözülen</span><b>{s.thisWeekQ}<small> soru</small></b><span className="s">Geçen hafta {s.lastWeekQ}</span></div>
        <div className="pf-tile"><span className="k">Bu haftaki dersler</span><b>{s.report ? <>{s.report.done}<small> / {s.report.total}</small></> : "—"}</b><span className="s">{s.report ? (s.report.missed ? `${s.report.missed} ders kaçırıldı` : "Programına uyuyor") : "Ders programı yok"}</span></div>
        <div className="pf-tile"><span className="k">Seri</span><b>{s.report?.streak ? <>🔥 {s.report.streak}<small> hafta</small></> : <>0<small> hafta</small></>}</b><span className="s">Programa eksiksiz uyulan haftalar</span></div>
        <div className="pf-tile"><span className="k">Yoklama başarısı</span><b>{s.analysis.rate == null ? "—" : <>%{s.analysis.rate}</>}</b><span className="s">Son 90 günde ilk denemede doğru</span></div>
      </section>

      <div className="pf-grid">
        <div className="pf-col">
          <section className="card pf-card" aria-labelledby="v-act">
            <div className="pf-ch"><h2 id="v-act">Son 8 hafta</h2><span>{s.stats.totalQuestions} soru · {s.stats.studyDays} çalışma günü</span></div>
            <div className="pf-chart" role="img" aria-label={`Haftalık çözülen soru: ${s.stats.weeks.map((w) => `${dm(w.start)} haftası ${w.n}`).join(", ")}`}>
              {s.stats.weeks.map((w) => (
                <div key={w.start} className={`c${w.start === s.ws ? " now" : ""}`} title={`${dm(w.start)} – ${dm(addDays(w.start, 6))}: ${w.n} soru`}>
                  <span className="v">{w.n || ""}</span><i style={{ height: `${w.n ? Math.max(4, (w.n / max) * 100) : 0}%` }} /><span className="l">{w.start === s.ws ? "Bu hafta" : dm(w.start)}</span>
                </div>
              ))}
            </div>
          </section>
          {s.report && (
            <section className="card pf-card" aria-labelledby="v-wk">
              <div className="pf-ch"><h2 id="v-wk">Bu haftaki program</h2></div>
              <ol className="pf-week">
                {DAY_SHORT.map((d, i) => { const x = s.report!.days.find((y) => y.d === i + 1);
                  return <li key={i} className={x ? x.status : "off"}><span>{d}</span><b aria-hidden="true">{x ? ICON[x.status] : ""}</b><small>{x?.t || ""}</small></li>; })}
              </ol>
            </section>
          )}
        </div>
        <div className="pf-col">
          <section className="card pf-card" aria-labelledby="v-sub">
            <div className="pf-ch"><h2 id="v-sub">Derslere göre</h2><span>son 90 gün</span></div>
            {s.analysis.subjects.length ? (
              <ul className="an-list">{s.analysis.subjects.slice(0, 8).map((x) => (
                <li key={x.subject}><span className="n">{x.subject}</span><span className="q">{x.questions} soru</span>
                  <span className={`r ${x.rate == null ? "" : x.rate >= 70 ? "ok" : x.rate >= 50 ? "mid" : "low"}`}>{x.rate == null ? "—" : `%${x.rate}`}</span></li>))}</ul>
            ) : <p className="pf-empty">Henüz yeterli çalışma yok.</p>}
          </section>
          {s.analysis.weak.length > 0 && (
            <section className="card pf-card" aria-labelledby="v-weak">
              <div className="pf-ch"><h2 id="v-weak">Üzerinde durulabilecek konular</h2></div>
              <ul className="an-weak">{s.analysis.weak.map((w) => <li key={w.subject + w.topic}><b>{w.topic}</b><span>{w.subject}{w.wrong ? ` · ${w.wrong} yanlış yoklama` : ""}{w.asks ? ` · ${w.asks} soru sordu` : ""}</span></li>)}</ul>
            </section>
          )}
          {badges.length > 0 && (
            <section className="card pf-card" aria-labelledby="v-bd">
              <div className="pf-ch"><h2 id="v-bd">Rozetleri</h2><span>{badges.length}</span></div>
              <ul className="bd-mini">{badges.map((b) => <li key={b.code} title={b.desc}><span aria-hidden="true">{b.icon}</span>{b.name}</li>)}</ul>
            </section>
          )}
        </div>
      </div>
      <p className="vl-note">Bu sayfayı {first} paylaştı; soru içerikleri gösterilmez. Bağlantıyı yalnızca {first} kapatabilir ya da yenileyebilir.</p>
    </div></div>
  );
}
