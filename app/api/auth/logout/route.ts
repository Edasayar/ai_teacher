import { destroySession } from "@/lib/auth";
import { back, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Geçersiz istek.", { status: 403 });
  await destroySession();
  return back(req, "/");
}
