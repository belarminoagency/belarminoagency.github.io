const C = "venc-v1";
const LIVE = /(firestore|identitytoolkit|securetoken|firebaseinstallations)\.googleapis\.com$/;
const F = ["./", "index.html", "manifest.json", "icone-192.png", "icone-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("venc-v") && x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (LIVE.test(u.hostname) || u.pathname.endsWith("/dados.json")) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && u.origin === location.origin) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});
// Avisos com o app fechado (Android, com o app instalado na tela inicial)
const pd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
async function avisa() {
  const c = await caches.open("venc-dados"); const r = await c.match("/vencimentos/dados.json"); if (!r) return;
  const l = await r.json(); const h = new Date(); h.setHours(0, 0, 0, 0);
  const dia = h.toISOString().slice(0, 10); const kr = await c.match("/vencimentos/avisados.json");
  let ja = kr ? await kr.json() : {}; if (ja.dia !== dia) ja = { dia, ids: {} };
  for (const o of l) {
    const d = Math.round((pd(o.data) - h) / 864e5);
    if (d <= o.aviso && !ja.ids[o.id]) {
      ja.ids[o.id] = 1;
      await self.registration.showNotification(d < 0 ? `⚠️ ${o.nome} venceu` : d === 0 ? `⏰ ${o.nome} vence hoje` : `⏰ ${o.nome} vence em ${d} dia${d > 1 ? "s" : ""}`,
        { body: pd(o.data).toLocaleDateString("pt-BR"), tag: "venc-" + o.id, icon: "icone-192.png", badge: "icone-192.png" });
    }
  }
  await c.put("/vencimentos/avisados.json", new Response(JSON.stringify(ja)));
}
self.addEventListener("periodicsync", e => { if (e.tag === "vencimentos") e.waitUntil(avisa()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then(w => { for (const x of w) if (x.url.includes("/vencimentos/")) return x.focus(); return clients.openWindow("./"); }));
});
