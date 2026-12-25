// E-posta: .env.local'da SMTP ayarları varsa gönderilir; yoksa .data/outbox klasörüne HTML dosyası olarak yazılır (geliştirme için).
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { SITE_NAME } from "./config";

export const mailConfigured = () => !!process.env.SMTP_HOST;

export async function sendMail(m: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }): Promise<{ sent: boolean; mode: "smtp" | "outbox" }> {
  if (mailConfigured()) {
    const mod: any = await import("nodemailer");
    const nodemailer = (mod.default || mod) as typeof import("nodemailer");
    const port = Number(process.env.SMTP_PORT || 587);
    const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined });
    await t.sendMail({ from: process.env.MAIL_FROM || `${SITE_NAME} <${process.env.SMTP_USER}>`, to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers });
    return { sent: true, mode: "smtp" };
  }
  const dir = path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${m.to.replace(/[^\w.@-]/g, "_")}.html`);
  await writeFile(file, `<!-- Kime: ${m.to} | Konu: ${m.subject} -->\n${m.html}`, "utf8");
  console.log(`[e-posta] SMTP ayarlı değil; ${m.to} adresine gidecek "${m.subject}" e-postası ${file} dosyasına yazıldı.`);
  return { sent: false, mode: "outbox" };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export { esc as escHtml };

/** Sade, e-posta istemcilerinde düzgün görünen şablon. */
export function layout(title: string, bodyHtml: string, footer: string) {
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#17201b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #dcd7cd">
<tr><td style="background:#1f3d31;color:#f4f2ea;padding:18px 22px;font-size:18px;font-weight:bold">${esc(SITE_NAME)}</td></tr>
<tr><td style="padding:22px"><h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:14px 22px;background:#f6f4ef;color:#5b6660;font-size:12px">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
