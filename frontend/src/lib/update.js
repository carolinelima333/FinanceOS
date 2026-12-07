// Atualização automática, sem tela de carregamento:
// 1. Cada build grava /version.json com seu id; o app compara com o id embutido nele.
// 2. Achou versão nova → baixa em silêncio a página nova e os arquivos dela (ficam no cache do service worker).
// 3. Só troca quando o app volta para a frente (reabrir / voltar de outro app): com tudo já baixado,
//    a troca é praticamente instantânea. Nunca recarrega em segundo plano (o iPhone congela o
//    carregamento de apps em segundo plano e a tela ficava travada).
// 4. Nunca troca com modal aberto ou alguém digitando.

const CURRENT = typeof __BUILD_ID__ !== "undefined" ? __BUILD_ID__ : "dev";
const EVERY_MS = 5 * 60 * 1000;
let ready = null;      // id da versão nova já baixada
let checking = false;

function busy() {
  const el = document.activeElement;
  return !!document.querySelector(".modal-overlay") ||
    (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

// Baixa a página nova e os arquivos que ela usa, para a troca não depender da rede
async function prefetch() {
  const html = await fetch(`/?v=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.text() : Promise.reject(new Error("html"))));
  const urls = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all(urls.map((u) => fetch(u).catch(() => {})));
  // Guarda a página nova no cache que o service worker usa para abrir o app
  if (window.caches) {
    const keys = await caches.keys();
    if (keys.length) await (await caches.open(keys[keys.length - 1])).put("/", new Response(html, { headers: { "Content-Type": "text/html" } }));
  }
}

function applyIfReady() {
  if (!ready || document.visibilityState !== "visible" || busy()) return;
  // Evita laço caso o servidor ainda entregue a página antiga logo após o deploy
  const [last, at] = (sessionStorage.getItem("fos-updated-to") || "").split("|");
  if (last === ready && Date.now() - Number(at) < 2 * 60 * 1000) { ready = null; return; }
  sessionStorage.setItem("fos-updated-to", `${ready}|${Date.now()}`);
  location.reload();
}

async function check() {
  if (ready || checking || !navigator.onLine) return;
  checking = true;
  try {
    navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const { build } = await res.json();
    if (build && build !== CURRENT) {
      await prefetch();
      ready = build;
    }
  } catch { /* offline ou falha momentânea: tenta na próxima */ }
  finally { checking = false; }
}

// Arquivo de uma tela não carregou (o deploy novo apagou os arquivos da versão antiga):
// recarrega para pegar a versão nova. No máximo uma vez a cada 30 s, para nunca entrar em laço.
export function isChunkError(err) {
  return /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|ChunkLoadError|Unable to preload/i
    .test(String(err?.message || err));
}

export function recoverFromStaleBuild() {
  const last = Number(sessionStorage.getItem("fos-chunk-reload") || 0);
  if (Date.now() - last < 30 * 1000) return false;
  sessionStorage.setItem("fos-chunk-reload", String(Date.now()));
  location.reload();
  return true;
}

export function startAutoUpdate() {
  if (!import.meta.env.PROD) return;
  window.addEventListener("vite:preloadError", (e) => { if (recoverFromStaleBuild()) e.preventDefault(); });
  setTimeout(check, 3000);
  setInterval(() => { if (document.visibilityState === "visible") check(); }, EVERY_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { applyIfReady(); check(); }
  });
  window.addEventListener("online", check);
}
