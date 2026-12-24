import { readFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { back } from "@/lib/http";

export const dynamic = "force-dynamic";

// Öğretmen sayfası yalnızca üyelere açılır.
export async function GET(req: Request) {
  if (!(await currentUser())) return back(req, "/giris", { next: "/uygulama" });
  const html = await readFile(path.join(process.cwd(), "tutor", "index.html"), "utf8");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
