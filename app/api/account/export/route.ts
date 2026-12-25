import { student } from "@/lib/guard";
import { exportData } from "@/lib/account";
import { limited } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const g = await student(req, false); if (g.res) return g.res;
  if (limited(req, "export:" + g.u.id, 10, 60 * 60_000)) return new Response("Çok fazla istek.", { status: 429 });
  const data = await exportData(g.u.id);
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": `attachment; filename="verilerim-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" } });
}
