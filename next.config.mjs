/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Öğretmen sayfası sunucuda dosyadan okunur; yayında da pakete dahil olsun
  outputFileTracingIncludes: { "/uygulama": ["./tutor/**"] },
};
export default nextConfig;
