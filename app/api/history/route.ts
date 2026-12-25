import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { listHistory } from "@/lib/history";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  return NextResponse.json(await listHistory(u.id, { subject: sp.get("ders") || undefined, search: sp.get("ara") || undefined,
    filter: sp.get("filtre") || undefined, before: sp.get("once") || undefined }));
}
