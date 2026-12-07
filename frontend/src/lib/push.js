// Notificações push (aviso no celular mesmo com o app fechado).
// iPhone: só funciona com o app instalado na Tela de Início (iOS 16.4+);
// a permissão precisa ser pedida num toque do usuário (botão "Ativar").
import { api } from "./api.js";
import { isIOS, isStandalone } from "./install.js";

const supported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/*
  Estado do push neste aparelho:
  - "on":          ativado
  - "off":         dá para ativar (botão "Ativar")
  - "denied":      bloqueado nas configurações do aparelho/navegador
  - "ios-install": iPhone fora do app instalado — precisa instalar na Tela de Início
  - "unsupported": aparelho/navegador sem push
*/
export async function pushStatus() {
  if (!supported()) return isIOS() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function keyToBytes(base64) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Pede permissão e inscreve este aparelho. Chamar a partir de um toque do usuário.
export async function enablePush() {
  if (!supported()) throw new Error("Este aparelho não suporta notificações push");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Permissão de notificações não concedida");
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) throw new Error("Os avisos só funcionam no app publicado (não no modo de teste)");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await api.getPushKey();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) });
  }
  await api.pushSubscribe(sub.toJSON());
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api.pushUnsubscribe(sub.endpoint).catch(() => {});
  await sub.unsubscribe();
}

// Ao entrar: se o aparelho já tem push ativo, garante que ele aponta para o usuário logado
// (ex.: trocou de conta no mesmo celular)
export async function syncPush() {
  try {
    if (!supported() || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await api.pushSubscribe(sub.toJSON());
  } catch { /* sem rede ou push não configurado: tenta na próxima vez */ }
}
