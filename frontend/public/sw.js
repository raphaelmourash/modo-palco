// Service worker do Modo Palco: o app abre e os roteiros já visitados funcionam sem internet.
const V = "modo-palco-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
// A página manda a lista de arquivos que ela carregou (JS/CSS com hash) para ficarem disponíveis offline
self.addEventListener("message", (e) => {
  if (e.data?.type === "CACHE_URLS") e.waitUntil(caches.open(V).then((c) => Promise.all(e.data.urls.map((u) => c.add(u).catch(() => {})))));
});

const put = async (req, res) => { if (res && res.ok) (await caches.open(V)).put(req, res.clone()); return res; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.includes("/api/import")) return; // nunca cachear a busca de letras

  if (url.pathname.includes("/api/")) {
    // dados: rede primeiro, cache se estiver offline
    e.respondWith(fetch(req).then((r) => put(req, r)).catch(() => caches.match(req)));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => put("/index.html", r)).catch(() => caches.match("/index.html")));
    return;
  }
  // arquivos estáticos: cache primeiro, atualiza em segundo plano
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => put(req, r)).catch(() => hit);
      return hit || net;
    })
  );
});
