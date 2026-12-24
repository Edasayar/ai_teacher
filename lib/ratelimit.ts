// Basit, bellek içi istek sınırı: aynı IP'den kısa sürede çok fazla istek gelirse durdurur.
// Uygulama internete açıldığında API anahtarının kötüye kullanılmasını zorlaştırır.
const hits = new Map<string, number[]>();

export function limited(req: Request, key: string, max: number, windowMs: number): boolean {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  const k = `${key}:${ip}`;
  const now = Date.now();
  const list = (hits.get(k) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(k, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}
