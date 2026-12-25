// Giriş ve kayıt sayfalarının ortak düzeni: solda tahta paneli, sağda form.
export default function AuthShell({ title, lead, side, children }: { title: string; lead: string; side: { h: string; items: string[] }; children: React.ReactNode }) {
  return (
    <div className="au">
      <aside className="au-board" aria-hidden="true">
        <div className="au-sym"><span>∑</span><span>π</span><span>H₂O</span><span>△</span><span>Aa</span><span>√x</span></div>
        <div className="au-side">
          <span className="au-logo"><i>a²</i>AI Öğretmen</span>
          <h2>{side.h}</h2>
          <ul>{side.items.map((t) => <li key={t}>{t}</li>)}</ul>
          <div className="au-mini">
            <span className="ln">3x + 7 = 25</span>
            <span className="ln y">3x = 18</span>
            <span className="q">Sence x kaç? <b>6</b></span>
          </div>
        </div>
      </aside>
      <section className="au-form">
        <div className="au-in">
          <h1>{title}</h1>
          <p className="lead">{lead}</p>
          {children}
        </div>
      </section>
    </div>
  );
}
