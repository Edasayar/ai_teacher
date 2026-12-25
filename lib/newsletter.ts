// E-posta bülteni: abone ol (çift onay), onayla, abonelikten çık, kampanya gönder.
import { randomBytes, randomUUID } from "node:crypto";
import { q } from "./db";
import { sendMail, layout, escHtml as esc } from "./mail";
import { SITE_NAME } from "./config";

export const CONSENT_TEXT = "Kampanya, duyuru ve haberlerden e-posta ile haberdar olmak istiyorum.";
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
export const validEmail = (e: string) => e.length <= 254 && EMAIL_RE.test(e);
const tok = () => randomBytes(24).toString("base64url");

export type Sub = { email: string; status: "pending" | "active" | "unsub"; createdAt: string; confirmedAt: string | null; unsubAt: string | null };
const toSub = (r: any): Sub => ({ email: r.email, status: r.status, createdAt: new Date(r.created_at).toISOString(),
  confirmedAt: r.confirmed_at ? new Date(r.confirmed_at).toISOString() : null, unsubAt: r.unsub_at ? new Date(r.unsub_at).toISOString() : null });

function footer(base: string, token: string) {
  return `Bu e-postayı ${esc(SITE_NAME)} bültenine abone olduğunuz için aldınız. <a href="${base}/abone/${token}" style="color:#5b6660">Abonelikten çıkmak için tıklayın</a>.`;
}
function unsubHeaders(base: string, token: string) {
  return { "List-Unsubscribe": `<${base}/abone/${token}>` };
}

/** Abone olma isteği. Zaten aktifse e-posta göndermez; beklemedeyse 10 dakikada bir onay e-postası yeniler. */
export async function subscribe(emailRaw: string, ip: string, base: string): Promise<"sent" | "active" | "wait"> {
  const email = emailRaw.trim().toLowerCase();
  const { rows } = await q("SELECT * FROM subscribers WHERE email = $1", [email]);
  const cur = rows[0];
  if (cur?.status === "active") return "active";
  if (cur?.status === "pending" && cur.mailed_at && Date.now() - new Date(cur.mailed_at).getTime() < 10 * 60_000) return "wait";
  const token = cur?.token || tok();
  if (cur) await q("UPDATE subscribers SET status = 'pending', ip = $2, mailed_at = NOW(), unsub_at = NULL WHERE email = $1", [email, ip]);
  else await q("INSERT INTO subscribers (email, token, ip, mailed_at) VALUES ($1, $2, $3, NOW())", [email, token, ip]);
  const link = `${base}/abone/${token}`;
  await sendMail({
    to: email, subject: `${SITE_NAME} · Aboneliğini onayla`,
    text: `Merhaba,\n\n${SITE_NAME} bültenine abone olmak için bu bağlantıyı açıp onayla:\n${link}\n\nBu isteği sen yapmadıysan bu e-postayı görmezden gelebilirsin; abone olmazsın.`,
    html: layout("Aboneliğini onayla", `<p style="margin:0 0 14px;line-height:1.55">Kampanya, yeni özellik ve haberlerimizi e-posta ile almak için aboneliğini onayla.</p>
<p style="margin:0 0 18px"><a href="${link}" style="display:inline-block;background:#d6452f;color:#fff;text-decoration:none;padding:11px 18px;border-radius:9px;font-weight:bold">Aboneliğimi onayla</a></p>
<p style="margin:0;color:#5b6660;font-size:13px;line-height:1.5">Bu isteği sen yapmadıysan bu e-postayı görmezden gelebilirsin; abone olmazsın.</p>`, `${esc(SITE_NAME)}`),
  });
  return "sent";
}

export async function byToken(token: string): Promise<(Sub & { token: string }) | null> {
  if (!/^[\w-]{20,64}$/.test(token)) return null;
  const { rows } = await q("SELECT * FROM subscribers WHERE token = $1", [token]);
  return rows[0] ? { ...toSub(rows[0]), token } : null;
}
export async function confirmSub(token: string) {
  await q("UPDATE subscribers SET status = 'active', confirmed_at = COALESCE(confirmed_at, NOW()), unsub_at = NULL WHERE token = $1 AND status <> 'active'", [token]);
}
export async function unsubscribe(token: string) {
  await q("UPDATE subscribers SET status = 'unsub', unsub_at = NOW() WHERE token = $1", [token]);
}

export async function listSubs(status?: string) {
  const { rows } = await q(`SELECT * FROM subscribers ${status ? "WHERE status = $1" : ""} ORDER BY created_at DESC LIMIT 5000`, status ? [status] : []);
  return rows.map(toSub);
}
export async function subCounts() {
  const { rows } = await q("SELECT status, COUNT(*) AS n FROM subscribers GROUP BY status");
  const c = { active: 0, pending: 0, unsub: 0 };
  for (const r of rows) (c as any)[r.status] = Number(r.n);
  return c;
}
export async function deleteSub(email: string) {
  await q("DELETE FROM subscribers WHERE email = $1", [email.toLowerCase()]);
}

// ---- Kampanyalar ----
export type CampaignInput = { subject: string; body: string; linkUrl?: string; linkText?: string };
export type Campaign = CampaignInput & { id: string; status: string; total: number; sent: number; failed: number; createdAt: string; doneAt: string | null };

/** Düz metni e-posta HTML'ine çevirir: boş satır paragraf, tek satır <br>. */
function bodyHtml(c: CampaignInput) {
  const paras = c.body.trim().split(/\n\s*\n/).map((p) => `<p style="margin:0 0 14px;line-height:1.6">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const btn = c.linkUrl ? `<p style="margin:6px 0 4px"><a href="${esc(c.linkUrl)}" style="display:inline-block;background:#d6452f;color:#fff;text-decoration:none;padding:11px 18px;border-radius:9px;font-weight:bold">${esc(c.linkText || "Hemen incele")}</a></p>` : "";
  return paras + btn;
}
export function checkCampaign(c: CampaignInput): string | null {
  if (!c.subject?.trim() || c.subject.length > 150) return "Konu 1–150 karakter olmalı.";
  if (!c.body?.trim() || c.body.length > 10000) return "Metin boş olamaz (en fazla 10.000 karakter).";
  if (c.linkUrl && !/^https?:\/\/[^\s"<>]+$/.test(c.linkUrl)) return "Bağlantı http:// veya https:// ile başlamalı.";
  if ((c.linkText || "").length > 40) return "Buton yazısı en fazla 40 karakter olabilir.";
  return null;
}
async function mailOne(to: string, token: string, c: CampaignInput, base: string) {
  const text = `${c.body.trim()}${c.linkUrl ? `\n\n${c.linkText || "Hemen incele"}: ${c.linkUrl}` : ""}\n\n—\nAbonelikten çıkmak için: ${base}/abone/${token}`;
  return sendMail({ to, subject: c.subject.trim(), text, html: layout(c.subject.trim(), bodyHtml(c), footer(base, token)), headers: unsubHeaders(base, token) });
}
export async function sendTest(to: string, c: CampaignInput, base: string) {
  return mailOne(to, "ornek-baglanti-deneme-epostasi", { ...c, subject: `[Deneme] ${c.subject}` }, base);
}

/** Kampanyayı kaydeder ve arka planda tüm aktif abonelere sırayla gönderir. */
export async function startCampaign(c: CampaignInput, adminId: string, base: string): Promise<string> {
  const { rows: subs } = await q("SELECT email, token FROM subscribers WHERE status = 'active' ORDER BY confirmed_at");
  const id = randomUUID();
  await q("INSERT INTO campaigns (id, subject, body, link_url, link_text, total, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [id, c.subject.trim(), c.body.trim(), c.linkUrl || null, c.linkText || null, subs.length, adminId]);
  void (async () => {
    let sent = 0, failed = 0;
    for (const s of subs) {
      try { await mailOne(s.email, s.token, c, base); sent++; }
      catch (e) { failed++; console.error("[bülten] gönderilemedi:", s.email, (e as Error).message); }
      if ((sent + failed) % 10 === 0) await q("UPDATE campaigns SET sent = $2, failed = $3 WHERE id = $1", [id, sent, failed]).catch(() => {});
      await new Promise((r) => setTimeout(r, 150)); // SMTP sağlayıcısını boğmamak için
    }
    await q("UPDATE campaigns SET sent = $2, failed = $3, status = 'done', done_at = NOW() WHERE id = $1", [id, sent, failed]).catch(() => {});
  })();
  return id;
}
export async function listCampaigns(): Promise<Campaign[]> {
  const { rows } = await q("SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 50");
  return rows.map((r) => ({ id: r.id, subject: r.subject, body: r.body, linkUrl: r.link_url || undefined, linkText: r.link_text || undefined,
    status: r.status, total: r.total, sent: r.sent, failed: r.failed, createdAt: new Date(r.created_at).toISOString(), doneAt: r.done_at ? new Date(r.done_at).toISOString() : null }));
}
