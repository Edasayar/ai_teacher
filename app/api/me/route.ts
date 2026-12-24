import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";

export const dynamic = "force-dynamic";

// Uygulama sayfası: kullanıcının paketi ve kalan hakkı
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ loggedIn: false }, { status: 401 });
  return NextResponse.json({ loggedIn: true, name: u.name, ...(await getAccess(u)) });
}
