import { currentUser } from "@/lib/auth";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return new Response("Giriş yapmalısın.", { status: 401 });
  const { rows } = await q("SELECT image, image_type FROM history WHERE id = $1 AND user_id = $2", [(await ctx.params).id, u.id]);
  if (!rows[0]?.image) return new Response("Yok", { status: 404 });
  const type = /^image\/(jpeg|png|webp|gif)$/.test(rows[0].image_type) ? rows[0].image_type : "image/jpeg";
  return new Response(Buffer.from(rows[0].image, "base64"), { headers: { "Content-Type": type, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
