import { randomBytes, randomUUID, scrypt as _scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { q } from "./db";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const SESSION_COOKIE = "aio_oturum";
const SESSION_DAYS = 30;

export type User = { id: string; email: string; name: string; trial_used: number; created_at: string; role: string; isAdmin: boolean };

// İlk yönetici: .env.local'daki ADMIN_EMAILS listesindeki e-postalar (virgülle ayrılmış) yönetici sayılır.
const adminEmails = () => (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [alg, saltHex, keyHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const key = await scrypt(pw, Buffer.from(saltHex, "hex"), 64);
  const want = Buffer.from(keyHex, "hex");
  return key.length === want.length && timingSafeEqual(key, want);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await q("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [sha(token), userId, expires]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await q("DELETE FROM sessions WHERE token_hash = $1", [sha(token)]);
  jar.delete(SESSION_COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const { rows } = await q(
    `SELECT u.id, u.email, u.name, u.trial_used, u.created_at, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`, [sha(token)]);
  const u = rows[0] as User | undefined;
  if (!u) return null;
  u.isAdmin = u.role === "admin" || adminEmails().includes(u.email.toLowerCase());
  return u;
}

/** Yönetici değilse null döner (API'lerde ve yönetim sayfalarında kullanılır). */
export async function currentAdmin(): Promise<User | null> {
  const u = await currentUser();
  return u?.isAdmin ? u : null;
}

export async function createUser(email: string, name: string, password: string, parentConsent: boolean) {
  const id = randomUUID();
  await q("INSERT INTO users (id, email, name, password_hash, parent_consent) VALUES ($1, $2, $3, $4, $5)",
    [id, email, name, await hashPassword(password), parentConsent]);
  return id;
}

export async function findUserByEmail(email: string) {
  const { rows } = await q("SELECT id, password_hash FROM users WHERE email = $1", [email]);
  return rows[0] as { id: string; password_hash: string } | undefined;
}
