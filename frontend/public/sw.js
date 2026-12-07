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

  // Páginas: rede primeiro (versão mais nova), mas se a rede demorar mais de 2,5 s
  // abre a cópia guardada — o app nunca fica esperando a rede para aparecer.
  // A versão nova chega pela atualização automática (src/lib/update.js).
  if (req.mode === "navigate") {
    const net = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); }
      return res;
    });
    const cached = () => caches.match("/");
    const slow = new Promise((ok) => setTimeout(ok, 2500)).then(cached).then((hit) => hit || net);
    e.respondWith(Promise.race([net.catch(cached), slow]).then((r) => r || net).catch(cached));
    return;
  }

  // Arquivos do build (/assets/* têm hash no nome) e ícones: cache primeiro
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        // Só guarda arquivo de verdade: nunca uma página HTML devolvida no lugar de um arquivo que sumiu
        const type = res.headers.get("content-type") || "";
        if (res.ok && !type.includes("text/html")) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});

// ─── Notificações push (aparecem mesmo com o app fechado) ───
self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: "FinanceOS", body: e.data?.text() }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(data.title || "FinanceOS", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "financeos",
      renotify: true,
      data: { url: data.url || "/" },
    }),
    // Bolinha com número no ícone do app (quando o aparelho suporta)
    self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => {}) : null,
  ]));
});

// Tocar no aviso: abre o app (ou traz o que já está aberto) na tela de Dívidas
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) {
        open.postMessage({ type: "fos-open", url });
        return open.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
