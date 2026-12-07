// Atualização automática: quando sai uma versão nova (deploy), o app recarrega sozinho.
// Cada build grava /version.json com seu id; o app compara com o id embutido nele.
// Verifica ao abrir, ao voltar para o app (celular tirando do segundo plano) e a cada 5 minutos.
// Só recarrega em momento seguro: nunca com um modal aberto ou alguém digitando num campo.

const CURRENT = typeof __BUILD_ID__ !== "undefined" ? __BUILD_ID__ : "dev";
const EVERY_MS = 5 * 60 * 1000;
let pending = null;

function busy() {
  const el = document.activeElement;
  return !!document.querySelector(".modal-overlay") ||
    (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

function reloadWhenSafe() {
  if (document.visibilityState === "hidden" || !busy()) {
    // Evita laço caso o servidor ainda entregue a página antiga logo após o deploy:
    // a mesma versão só é tentada de novo depois de 2 minutos
    const [last, at] = (sessionStorage.getItem("fos-updated-to") || "").split("|");
    const build = pending;
    pending = null;
    if (last === build && Date.now() - Number(at) < 2 * 60 * 1000) return;
    sessionStorage.setItem("fos-updated-to", `${build}|${Date.now()}`);
    location.reload();
  } else {
    setTimeout(reloadWhenSafe, 3000);
  }
}

async function check() {
  if (pending || !navigator.onLine) return;
  try {
    navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const { build } = await res.json();
    if (build && build !== CURRENT) {
      pending = build;
      reloadWhenSafe();
    }
  } catch { /* offline ou falha momentânea: tenta na próxima */ }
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
  setTimeout(check, 5000);
  setInterval(() => { if (document.visibilityState === "visible") check(); }, EVERY_MS);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  window.addEventListener("online", check);
}
