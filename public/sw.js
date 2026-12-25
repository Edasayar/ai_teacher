// AI Öğretmen bildirim çalışanı: ders hatırlatmalarını gösterir, tıklanınca uygulamayı açar.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "AI Öğretmen", body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "AI Öğretmen", {
    body: d.body || "", tag: d.tag || "aio", renotify: true, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/uygulama" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/uygulama";
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if (new URL(c.url).origin === self.location.origin && "focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  })());
});
