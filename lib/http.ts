import { NextResponse } from "next/server";

/** Formdan gelen POST'un kendi sitemizden geldiğini doğrular (CSRF'e karşı). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // eski tarayıcılar; SameSite=Lax çerez ayrıca korur
  try {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    return new URL(origin).host === host;
  } catch { return false; }
}

export function back(req: Request, path: string, params: Record<string, string> = {}) {
  const url = new URL(path, baseUrl(req));
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url, 303);
}

export function baseUrl(req: Request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return `${proto}://${host}`;
}

export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "127.0.0.1";

/** Girişten sonra dönülecek adres yalnızca kendi sitemizde bir yol olabilir (açık yönlendirmeye karşı). */
export function safeNext(n: string) {
  return /^\/(?!\/)[\w\-/?=&]*$/.test(n) ? n : "";
}
