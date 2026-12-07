import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { isChunkError, recoverFromStaleBuild } from "./lib/update.js";
import { TH, MENU, fmt } from "./constants.js";
import { api } from "./lib/api.js";
import { getToken, getEmail, saveSession, clearSession } from "./lib/session.js";
import { AuthScreen }   from "./components/AuthScreen.jsx";
import { Sidebar }      from "./components/Sidebar.jsx";
import { BrandLogo }    from "./components/shared/BrandLogo.jsx";
import { Toast }        from "./components/Toast.jsx";
// Telas carregadas sob demanda: só baixa o código da tela quando ela é aberta
// Se o arquivo da tela sumiu (versão nova publicada), recarrega o app em vez de deixar a tela em branco
const named = (load, name) => lazy(() => load()
  .then(m => ({ default: m[name] }))
  .catch(err => {
    if (isChunkError(err) && recoverFromStaleBuild()) return new Promise(() => {}); // segura até recarregar
    throw err;
  }));
const Dashboard    = named(() => import("./components/Dashboard.jsx"),    "Dashboard");
const Dividas      = named(() => import("./components/Dividas.jsx"),      "Dividas");
const Planejamento = named(() => import("./components/Planejamento.jsx"), "Planejamento");
const Inteligencia = named(() => import("./components/Inteligencia.jsx"), "Inteligencia");
const Relatorios   = named(() => import("./components/Relatorios.jsx"),   "Relatorios");
const Arquivo      = named(() => import("./components/Arquivo.jsx"),      "Arquivo");
const Auditoria    = named(() => import("./components/Auditoria.jsx"),    "Auditoria");
const AssistantChat = named(() => import("./components/AssistantChat.jsx"), "AssistantChat");
import { SalaryModal }    from "./components/modals/SalaryModal.jsx";
import { BottomNav }    from "./components/BottomNav.jsx";
import { InstallButton, InstallBanner } from "./components/InstallApp.jsx";
import { NotificationBell } from "./components/Notifications.jsx";
import { Icon }           from "./components/ui/Icon.jsx";
import { Button, IconButton } from "./components/ui/Button.jsx";
import { ConfirmProvider } from "./components/ui/Confirm.jsx";

export default function App() {
  const [authed,      setAuthed]      = useState(false);
  const [screen,      setScreen]      = useState("dashboard");
  const [dark,        setDark]        = useState(true);
  const [collapsed,   setCollapsed]   = useState(false);
  const [mobileOpen,  setMobileOpen]  = useState(false);
  const [mobile,      setMobile]      = useState(() => window.innerWidth < 768);
  const [debts,       setDebts]       = useState([]);
  const [toast,       setToast]       = useState(null);
  const [loaded,      setLoaded]      = useState(false);
  const [salary,        setSalary]        = useState(0);
  const [cashBalance,   setCashBalance]   = useState(0);
  const [effectiveDate, setEffectiveDate] = useState(null);
  const [showSalary,    setShowSalary]    = useState(false);
  const [userEmail,     setUserEmail]     = useState("");
  const [loadError,     setLoadError]     = useState(null);

  useEffect(() => {
    const h = () => setMobile(window.innerWidth < 768);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);

  const t     = dark ? TH.dark : TH.light;
  const sideW = mobile ? 0 : (collapsed ? 64 : 232);

  const showToast = useCallback((msg, type = "success") => {
    const id = Date.now();
    setToast({ msg, type, id });
    setTimeout(() => setToast(cur => (cur?.id === id ? null : cur)), type === "error" ? 6000 : 3200);
  }, []);

  const loadSettings = useCallback((s) => {
    setSalary(Number(s.salary) || 0);
    setCashBalance(Number(s.cash_balance) || 0);
    setEffectiveDate(s.effective_date || null);
  }, []);

  useEffect(() => {
    const savedDark = localStorage.getItem("fos-dark");
    if (savedDark !== null) setDark(savedDark === "1");

    const token = getToken();
    const email = getEmail();
    if (email) setUserEmail(email);
    if (!token) { setLoaded(true); return; }

    loadData().finally(() => setLoaded(true));
  }, []);

  // Busca dívidas e configurações. Sessão expirada é tratada no api.js (401);
  // outros erros (servidor fora, sem internet) mostram a tela de "Tentar novamente".
  const loadData = useCallback(() => {
    setLoadError(null);
    return Promise.all([api.getDebts(), api.getSettings()])
      .then(([debtsData, settings]) => {
        setDebts(debtsData);
        loadSettings(settings);
        setAuthed(true);
      })
      .catch(e => setLoadError(e.message || "Não foi possível carregar seus dados."));
  }, [loadSettings]);

  // Recarrega só as dívidas, em silêncio (ex.: alguém acabou de compartilhar com você)
  const refreshDebts = useCallback(() => { api.getDebts().then(setDebts).catch(() => {}); }, []);

  const handleLogin = useCallback((email) => {
    setAuthed(true);
    if (email) { setUserEmail(email); saveSession(null, email); }
    loadData();
  }, [showToast]);

  const handleLogout = useCallback(() => {
    clearSession();
    setAuthed(false);
    setDebts([]);
    setSalary(0);
    setCashBalance(0);
    setUserEmail("");
    setScreen("dashboard");
  }, []);

  // Mantém o fundo da página (index.html) no mesmo tema: sem faixa branca ao rolar ou recarregar
  useEffect(() => { document.documentElement.classList.toggle("light", !dark); }, [dark]);

  const toggleDark = () => {
    const nd = !dark;
    setDark(nd);
    localStorage.setItem("fos-dark", nd ? "1" : "0");
  };

  const handleSalarySave = async (newSalary, newCash, newDate) => {
    try {
      const saved = await api.saveSettings(newSalary, newCash, newDate);
      loadSettings(saved);
      setShowSalary(false);
      showToast("Configurações salvas!");
    } catch {
      showToast("Erro ao salvar. Tente novamente.", "error");
    }
  };

  const handleSetScreen = useCallback((id) => {
    setScreen(id);
    if (mobile) setMobileOpen(false);
  }, [mobile]);

  // Abrir a dívida (ou as dívidas da pessoa) de uma notificação: vai para Dívidas e destaca
  const [focus, setFocus] = useState(null); // { debtId?, person?, key }
  const openShared = useCallback(({ debt_id, person_name } = {}) => {
    handleSetScreen("dividas");
    setFocus({ debtId: debt_id || null, person: debt_id ? null : (person_name || null), key: Date.now() });
    refreshDebts();
  }, [handleSetScreen, refreshDebts]);

  // Tocar num aviso push: ?tela=dividas&divida=<id> (ou &pessoa=<nome>), ou mensagem do service worker
  useEffect(() => {
    const fromUrl = (url) => {
      const q = new URL(url, location.origin).searchParams;
      if (q.get("divida") || q.get("pessoa")) openShared({ debt_id: q.get("divida"), person_name: q.get("pessoa") });
      else if (MENU.some(m => m.id === q.get("tela"))) setScreen(q.get("tela"));
    };
    if (new URLSearchParams(location.search).get("tela")) {
      fromUrl(location.href);
      history.replaceState(null, "", location.pathname);
    }
    const onMsg = (e) => {
      if (e.data?.type !== "fos-open") return;
      fromUrl(e.data.url);
      refreshDebts();
    };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => navigator.serviceWorker?.removeEventListener("message", onMsg);
  }, [refreshDebts, openShared]);

  const handleHamburger = () => {
    if (mobile) setMobileOpen(o => !o);
    else setCollapsed(c => !c);
  };

  if (!loaded) return (
    <div style={{ minHeight:"100vh", background:t.bg, display:"flex", flexDirection:"column", gap:16, alignItems:"center", justifyContent:"center" }}>
      <BrandLogo size={48} showText={false}/>
      <span className="fos-spinner" style={{ width:22, height:22, color:"#6366F1" }}/>
    </div>
  );

  if (loadError && getToken()) return (
    <div style={{ minHeight:"100vh", background:t.bg, color:t.text, display:"flex", alignItems:"center", justifyContent:"center", padding:24, fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif' }}>
      <div style={{ maxWidth:380, textAlign:"center" }}>
        <div style={{ width:56, height:56, margin:"0 auto 16px", borderRadius:16, background:"rgba(239,68,68,0.12)", color:"#EF4444", display:"flex", alignItems:"center", justifyContent:"center" }}>
          <Icon name="alert" size={28}/>
        </div>
        <div style={{ fontSize:18, fontWeight:700, marginBottom:6 }}>Não conseguimos carregar seus dados</div>
        <div style={{ fontSize:14, color:t.muted, marginBottom:20 }}>{loadError}</div>
        <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
          <Button t={t} variant="secondary" onClick={handleLogout}>Sair</Button>
          <Button t={t} variant="primary" icon="refresh" onClick={() => loadData()}>Tentar novamente</Button>
        </div>
      </div>
    </div>
  );

  if (!authed) return <AuthScreen onLogin={handleLogin} />;

  const screens = {
    dashboard:    <Dashboard    debts={debts} t={t} salary={salary} cashBalance={cashBalance} />,
    dividas:      <Dividas      debts={debts} setDebts={setDebts} t={t} showToast={showToast} focus={focus} />,
    planejamento: <Planejamento debts={debts} t={t} salary={salary} />,
    inteligencia: <Inteligencia debts={debts} t={t} salary={salary} onNavigate={handleSetScreen} onOpenSalary={() => setShowSalary(true)} />,
    relatorios:   <Relatorios   debts={debts} t={t} showToast={showToast} salary={salary} />,
    arquivo:      <Arquivo      debts={debts} setDebts={setDebts} t={t} showToast={showToast} />,
    auditoria:    <Auditoria    t={t} />,
  };

  return (
    <ConfirmProvider t={t}>
    <div style={{ minHeight:"100vh", background:t.bg, color:t.text, fontFamily:'-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif' }}>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; }
        @keyframes fadeIn  { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes slideUp { from { opacity:0; transform:translateY(20px) scale(0.97); } to { opacity:1; transform:translateY(0) scale(1); } }
        @keyframes bounce  { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-4px); } }
        @keyframes spin    { to { transform: rotate(360deg); } }
        @keyframes shimmer { 0% { opacity:.55 } 50% { opacity:1 } 100% { opacity:.55 } }
        .fos-spinner { display:inline-block; border-radius:50%; border:2px solid currentColor; border-right-color:transparent; animation: spin .7s linear infinite; }
        .skeleton { animation: shimmer 1.4s ease-in-out infinite; }
        .fos-btn:not(:disabled):hover  { filter: brightness(1.08); }
        .fos-btn:not(:disabled):active { transform: scale(0.97); }
        .fos-nav:hover { background: ${t.primaryDim} !important; color: ${t.primary} !important; }
        button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, [tabindex]:focus-visible {
          outline: 2px solid ${t.primary}; outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
        /* Modais acima do botão flutuante do assistente */
        .modal-overlay { z-index:1100 !important; }
        ::-webkit-scrollbar { width:4px; height:4px }
        ::-webkit-scrollbar-track { background:transparent }
        ::-webkit-scrollbar-thumb { background:rgba(99,102,241,0.3); border-radius:99px }
        .lbl-short { display:none; }
        @media (max-width: 768px) {
          .grid-2col  { grid-template-columns: 1fr !important; }
          .grid-stat  { grid-template-columns: repeat(2, 1fr) !important; }
          .debt-actions { flex-direction: row !important; flex-wrap: wrap !important; align-items: flex-start !important; justify-content: flex-start !important; }
          .filter-bar { overflow-x: auto; padding-bottom: 4px; flex-wrap: nowrap !important; }
          .row-card-grid { grid-template-columns: 1fr !important; }
          .row-card-grid .debt-actions { justify-content: flex-start !important; margin-top: 10px; }
          .extrato-table { min-width: 620px; }
        }
        @media (max-width: 768px) {
          /* Campos com 16px evitam o zoom automático do iPhone ao tocar */
          input, select, textarea { font-size:16px !important; }
          /* Modais viram "folha" presa embaixo, com a largura toda */
          .modal-overlay { align-items:flex-end !important; padding:0 !important; }
          .modal-card {
            max-width:100% !important; border-radius:20px 20px 0 0 !important;
            padding:22px 18px calc(22px + env(safe-area-inset-bottom)) !important;
            max-height:92dvh !important; overflow-y:auto !important;
            animation: slideUp 0.22s ease;
          }
          /* Botões das dívidas maiores para o dedo */
          .debt-actions { gap:8px !important; }
          .debt-actions button { min-height:40px; font-size:13px !important; padding:8px 12px !important; border-radius:10px !important; }
          .debt-actions > button:first-child { flex:1 1 100%; }
          /* Editar, Compartilhar, Negociar, Quitar: grade alinhada abaixo de "Pagar" */
          .debt-actions > div { width:100%; justify-content:flex-start !important; gap:8px !important; }
          .debt-actions > div > button { flex:1 1 0; justify-content:center; }
          .debt-actions > div > button:nth-child(-n+2) { flex:1 1 calc(50% - 4px); }
          .debt-actions > div > button[aria-label] { flex:0 0 44px; }
          /* Cabeçalho da tela empilhado e "Para quem" com rolagem lateral */
          .page-head { flex-direction:column; align-items:stretch !important; }
          /* Alternador de visão + botão de adicionar sempre na mesma linha */
          .page-head > div:last-child { justify-content:space-between; flex-wrap:nowrap !important; gap:8px !important; }
          .page-head > div:last-child > button:last-child { flex:1 1 auto; justify-content:center; min-width:0; }
          .lbl-full { display:none; }
          .lbl-short { display:inline !important; }
          .chips-scroll { flex-wrap:nowrap !important; overflow-x:auto; scrollbar-width:none; margin-right:-16px; padding-right:16px; padding-bottom:2px; }
          .chips-scroll::-webkit-scrollbar { display:none; }
          .chips-scroll > * { flex-shrink:0; }
          .filter-bar button, .page-head button { white-space:nowrap; }
          .filter-bar { margin-right:-16px; padding-right:16px; scrollbar-width:none; }
          .filter-bar::-webkit-scrollbar { display:none; }
          .filter-bar > * { flex-shrink:0; }
          .filter-bar input { min-width:220px !important; }
          .share-row { flex-wrap:wrap; }
          .share-row > button { width:100%; padding:12px !important; }
        }
        @media (max-width: 480px) {
          /* Cards de números lado a lado: mais informação sem rolar */
          .grid-stat  { grid-template-columns: repeat(2, 1fr) !important; gap:10px !important; }
          .grid-stat > div { padding:14px !important; min-width:0; }
          .grid-2col  { grid-template-columns: 1fr !important; }
          .filter-bar { flex-wrap: nowrap !important; }
        }
      `}</style>

      <Toast toast={toast} />

      {/* Overlay escuro quando sidebar mobile está aberta */}
      {mobile && mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{ position:"fixed", inset:0, zIndex:99, background:"rgba(0,0,0,0.55)", backdropFilter:"blur(2px)" }}
        />
      )}

      {showSalary && <SalaryModal t={t} salary={salary} cashBalance={cashBalance} effectiveDate={effectiveDate} onSave={handleSalarySave} onClose={() => setShowSalary(false)} />}

      <Sidebar
        screen={screen}
        setScreen={handleSetScreen}
        t={t}
        collapsed={collapsed}
        logout={handleLogout}
        userEmail={userEmail}
        mobile={mobile}
        mobileOpen={mobileOpen}
      />

      <div style={{ marginLeft:sideW, transition:"margin 0.25s ease", minHeight:"100vh" }}>
        {/* Header */}
        <div style={{
          position:"sticky", top:0, zIndex:50,
          height: mobile ? "calc(58px + env(safe-area-inset-top))" : 58,
          paddingTop: mobile ? "env(safe-area-inset-top)" : 0,
          background: dark ? "rgba(6,12,24,0.92)" : t.surface,
          borderBottom:`1px solid ${t.border}`,
          display:"flex", alignItems:"center", justifyContent:"space-between",
          paddingLeft: mobile ? 12 : 20, paddingRight: mobile ? 12 : 20, backdropFilter:"blur(12px)",
        }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <IconButton t={t} icon="menu" label={mobile ? "Abrir menu" : (collapsed ? "Expandir menu" : "Recolher menu")} onClick={handleHamburger}/>
            {mobile ? (
              <BrandLogo size={28} showText layout="row"
                textColor={t.text}
                accentColor={t.primary}
                mutedColor={t.muted}
              />
            ) : (
              <div style={{ fontSize:14, fontWeight:600, color:t.text, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                {MENU.find(m => m.id === screen)?.label}
              </div>
            )}
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
            <InstallButton t={t} compact={mobile}/>
            <button onClick={() => setShowSalary(true)} style={{
              background: salary > 0 ? t.primaryDim : "rgba(239,68,68,0.08)",
              border:`1px solid ${salary > 0 ? t.border : "rgba(239,68,68,0.25)"}`,
              borderRadius:20, padding:"4px 12px", cursor:"pointer",
              color: salary > 0 ? t.muted : "#EF4444",
              fontSize:11, fontWeight:500, fontFamily:"inherit", whiteSpace:"nowrap",
            }}>
              {salary > 0
                ? (mobile
                    ? fmt(salary)
                    : `Salário: ${fmt(salary)}${cashBalance > 0 ? ` · Caixa: ${fmt(cashBalance)}` : ""}${effectiveDate ? ` · desde ${effectiveDate.split("-").reverse().join("/")}` : ""}`)
                : "⚠ Configurar salário"}
            </button>
            <NotificationBell t={t} showToast={showToast} onShared={refreshDebts} onOpen={openShared}/>
            <IconButton t={t} icon={dark ? "sun" : "moon"} label={dark ? "Usar tema claro" : "Usar tema escuro"} onClick={toggleDark} variant="secondary"/>
          </div>
        </div>

        {/* Content */}
        <div style={{
          padding: mobile ? "16px 16px calc(88px + env(safe-area-inset-bottom))" : "28px",
          maxWidth:1280, margin:"0 auto",
        }}>
          {mobile && screen === "dashboard" && <InstallBanner t={t}/>}
          <Suspense fallback={<ScreenLoading t={t}/>}>
            {screens[screen]}
          </Suspense>
        </div>
      </div>

      {mobile && <BottomNav screen={screen} setScreen={handleSetScreen} onMore={() => setMobileOpen(true)} t={t}/>}

      <Suspense fallback={null}>
        <AssistantChat debts={debts} salary={salary} t={t} mobile={mobile} />
      </Suspense>
    </div>
    </ConfirmProvider>
  );
}

function ScreenLoading({ t }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }} aria-busy="true" aria-label="Carregando">
      {[38, 120, 120, 220].map((h, i) => (
        <div key={i} className="skeleton" style={{ height:h, borderRadius:14, background:t.card, border:`1px solid ${t.border}`, width: i === 0 ? "40%" : "100%" }}/>
      ))}
    </div>
  );
}
