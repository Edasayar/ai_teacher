// Yasal metin şablonları. [Köşeli parantez] içindeki alanlar doldurulmalı; yayından önce bir hukukçuya inceletilmelidir.
export default function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="page"><div className="wrap legal">
      <h1>{title}</h1>
      <div className="alert err">Taslak metin: <span className="ph">[sarı alanlar]</span> doldurulmalı ve yayından önce bir hukukçu tarafından gözden geçirilmelidir.</div>
      {children}
    </div></div>
  );
}
export const P = ({ children }: { children: React.ReactNode }) => <span className="ph">{children}</span>;
