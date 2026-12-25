import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/http";
import { saveProfile, validateProfile } from "@/lib/profile";

export async function PUT(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  const v = validateProfile(await req.json().catch(() => null));
  if (!v.ok) return NextResponse.json({ message: v.message }, { status: 400 });
  await saveProfile(u.id, v);
  return NextResponse.json({ ok: true });
}
