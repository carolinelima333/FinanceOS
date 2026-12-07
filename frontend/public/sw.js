// Service worker do FinanceOS — permite instalar o app e abrir a casca offline.
// Dados financeiros (/api) NUNCA são guardados em cache.
// __BUILD_ID__ é trocado pelo id do build (vite.config.js): cada deploy gera um SW novo e limpa o cache antigo
const CACHE = "fos-__BUILD_ID__";
const SHELL = ["/", "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    // Apaga caches antigos, mas mantém o da versão anterior: quem ainda está com a
    // página antiga aberta continua achando os arquivos dela até recarregar
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).slice(0, -1).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Páginas: rede primeiro (sempre a versão mais nova), cache se estiver offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { caches.open(CACHE).then((c) => c.put("/", res.clone())); return res; })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // Arquivos do build (/assets/* têm hash no nome) e ícones: cache primeiro
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
