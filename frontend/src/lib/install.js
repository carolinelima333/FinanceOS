// Instalação do app no celular (PWA).
// O evento "beforeinstallprompt" pode disparar antes do React montar, por isso é guardado aqui.
import { useState, useEffect } from "react";

let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    localStorage.setItem("fos-installed", "1");
    notify();
  });
}

export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function registerServiceWorker() {
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => { /* sem SW o app continua funcionando */ });
    });
  }
}

/*
  mode:
  - "prompt": Android/Chrome/Edge — dá para abrir o instalador nativo
  - "ios":    iPhone/iPad — precisa das instruções (Compartilhar → Adicionar à Tela de Início)
  - "manual": outro celular sem instalador automático — instruções pelo menu do navegador
  - null:     já instalado ou computador sem suporte
*/
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  let mode = null;
  if (!isStandalone()) {
    if (deferred) mode = "prompt";
    else if (isIOS()) mode = "ios";
    else if (window.matchMedia?.("(pointer: coarse)").matches) mode = "manual";
  }

  const install = async () => {
    if (!deferred) return false;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    notify();
    return outcome === "accepted";
  };

  return { mode, install };
}
