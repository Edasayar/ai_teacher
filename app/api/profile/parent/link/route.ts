import { NextResponse } from "next/server";
import { student } from "@/lib/guard";
import { setParentLink } from "@/lib/notify";

export async function POST(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  const b = await req.json().catch(() => ({}));
  return NextResponse.json({ token: await setParentLink(g.u.id, b?.on !== false) });
}
