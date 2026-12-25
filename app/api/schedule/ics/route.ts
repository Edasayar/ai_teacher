import { currentUser } from "@/lib/auth";
import { getSchedule, icsFor } from "@/lib/schedule";
import { baseUrl } from "@/lib/http";
import { SITE_NAME } from "@/lib/config";

export const dynamic = "force-dynamic";

// Öğrenci: ders programını telefon/bilgisayar takvimine eklemek için .ics dosyası (10 dk önce hatırlatma).
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return new Response("Giriş yapmalısın.", { status: 401 });
  const s = await getSchedule(u.id);
  if (!s || !s.slots.length) return new Response("Önce ders programını oluştur.", { status: 404 });
  return new Response(icsFor(s, SITE_NAME, `${baseUrl(req)}/uygulama`), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="ders-programim.ics"', "Cache-Control": "no-store" },
  });
}
