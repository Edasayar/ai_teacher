// KVKK: verilerimi indir ve hesabı sil.
import { q, tx } from "./db";
import { verifyPassword } from "./auth";

export async function exportData(userId: string) {
  const one = async (sql: string) => (await q(sql, [userId])).rows;
  const [user] = await one("SELECT id, email, name, grade, goal, weekly_goal, parent_email, parent_weekly, notify, created_at FROM users WHERE id = $1");
  return {
    aciklama: "AI Öğretmen hesabındaki kişisel verilerin (KVKK md. 11). Fotoğraflı soruların görselleri bu dosyaya eklenmez; Geçmişim sayfasından görüntüleyebilirsin.",
    olusturma: new Date().toISOString(),
    hesap: user,
    abonelikler: await one("SELECT plan, starts_at, ends_at FROM subscriptions WHERE user_id = $1 ORDER BY starts_at"),
    odemeler: await one("SELECT plan, amount, status, created_at, paid_at FROM payments WHERE user_id = $1 ORDER BY created_at"),
    ders_programi: await one("SELECT slots, locked, created_at, updated_at FROM schedules WHERE user_id = $1"),
    kullanim: await one("SELECT day::text AS gun, kind AS tur, count AS adet FROM usage WHERE user_id = $1 ORDER BY day"),
    soru_gecmisi: await one("SELECT kind AS tur, subject AS ders, topic AS konu, question AS soru, answer AS cevap, image IS NOT NULL AS fotografli, quiz_right, quiz_wrong, asks, created_at FROM history WHERE user_id = $1 ORDER BY created_at"),
    yoklamalar: await one("SELECT subject AS ders, topic AS konu, first_try AS ilk_denemede_dogru, created_at FROM quiz_log WHERE user_id = $1 ORDER BY created_at"),
    rozetler: await one("SELECT code, earned_at FROM user_badges WHERE user_id = $1"),
    bildirim_cihazlari: (await one("SELECT created_at FROM push_subs WHERE user_id = $1")).length,
  };
}

/** Şifreyi doğrular; ödeme kayıtlarında alıcı bilgisini bırakıp (yasal saklama) kullanıcıyı ve bütün verilerini siler. */
export async function deleteAccount(userId: string, password: string): Promise<string | null> {
  const { rows } = await q("SELECT name, email, password_hash FROM users WHERE id = $1", [userId]);
  if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) return "Şifren yanlış.";
  await tx(async (t) => {
    await t("UPDATE payments SET buyer_name = $2, buyer_email = $3 WHERE user_id = $1", [userId, rows[0].name, rows[0].email]);
    await t("DELETE FROM users WHERE id = $1", [userId]);
  });
  return null;
}
