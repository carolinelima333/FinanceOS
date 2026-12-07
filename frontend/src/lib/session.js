// Sessão por aba: cada aba guarda o próprio login (sessionStorage), então dá para
// ter abas com usuários diferentes ao mesmo tempo.
// O localStorage guarda só o "último login", usado para abrir uma aba nova já logada.
const TOKEN = "fos-token";
const EMAIL = "fos-email";

// Aba nova (ou app reaberto): adota o último login e passa a ficar presa a ele
if (!sessionStorage.getItem(TOKEN) && localStorage.getItem(TOKEN)) {
  sessionStorage.setItem(TOKEN, localStorage.getItem(TOKEN));
  const email = localStorage.getItem(EMAIL);
  if (email) sessionStorage.setItem(EMAIL, email);
}

export const getToken = () => sessionStorage.getItem(TOKEN);
export const getEmail = () => sessionStorage.getItem(EMAIL) || "";

export function saveSession(token, email) {
  if (token) {
    sessionStorage.setItem(TOKEN, token);
    localStorage.setItem(TOKEN, token);
  }
  if (email) {
    sessionStorage.setItem(EMAIL, email);
    localStorage.setItem(EMAIL, email);
  }
}

// Sai só desta aba; o "último login" só é apagado se for o mesmo usuário desta aba
export function clearSession() {
  const mine = sessionStorage.getItem(TOKEN);
  if (mine && localStorage.getItem(TOKEN) === mine) {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(EMAIL);
  }
  sessionStorage.removeItem(TOKEN);
  sessionStorage.removeItem(EMAIL);
}
