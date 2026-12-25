import { NextResponse } from "next/server";
import { student, bad } from "@/lib/guard";
import { saveSubscription, removeSubscription, vapidKeys } from "@/lib/push";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const g = await student(req, false); if (g.res) return g.res;
  return NextResponse.json({ publicKey: (await vapidKeys()).publicKey });
}
export async function POST(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  const err = await saveSubscription(g.u.id, await req.json().catch(() => null));
  return err ? bad(err) : NextResponse.json({ ok: true });
}
export async function DELETE(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  const b = await req.json().catch(() => ({}));
  await removeSubscription(g.u.id, typeof b?.endpoint === "string" ? b.endpoint : undefined);
  return NextResponse.json({ ok: true });
}
