import { useState } from "react";
import { api } from "../lib/api.js";
import { saveSession } from "../lib/session.js";
import { BrandLogo } from "./shared/BrandLogo.jsx";
import { Icon } from "./ui/Icon.jsx";

const C = {
  text:    "#EDF2FF",
  muted:   "#7B8FA6",
  accent:  "#818CF8",
  primary: "#6366F1",
  border:  "rgba(99,102,241,0.18)",
};

const FEATURES = [
  { icon: "debts",   color: "#6366F1", title: "Gestão de Dívidas",       desc: "Controle todas as suas dívidas em um só lugar" },
  { icon: "plan",    color: "#10B981", title: "Planejamento Inteligente", desc: "Estratégias personalizadas de quitação" },
  { icon: "reports", color: "#0EA5E9", title: "Relatórios e Análises",    desc: "Visualize seu progresso financeiro" },
  { icon: "users",   color: "#F59E0B", title: "Compartilhamento",         desc: "Divida o controle com quem você confia" },
];

const MIN_PASS = 8; // mesmo mínimo do backend (routes/auth.js)

const CSS = `
  @keyframes auth-in   { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
  @keyframes auth-spin { to { transform:rotate(360deg); } }
  .auth-card  { animation: auth-in .45s ease both; }
  .auth-feat  { animation: auth-in .5s ease both; }
  .auth-input::placeholder { color: rgba(123,143,166,0.55); }
  /* Preenchimento automático do navegador: mantém fundo escuro e texto claro (o estilo inline do campo
     venceria sem !important, deixando texto branco sobre o fundo azul-claro do Chrome) */
  .auth-input:-webkit-autofill,
  .auth-input:-webkit-autofill:hover,
  .auth-input:-webkit-autofill:focus,
  .auth-input:autofill {
    -webkit-text-fill-color: #EDF2FF !important;
    caret-color: #EDF2FF;
    -webkit-box-shadow: 0 0 0 1000px #111B2E inset !important;
    box-shadow: 0 0 0 1000px #111B2E inset !important;
    transition: background-color 9999s ease-out 0s;
  }
  .auth-submit:not(:disabled):hover { transform: translateY(-1px); box-shadow: 0 8px 30px rgba(99,102,241,0.55) !important; }
  .auth-link { background:none; border:none; padding:0; cursor:pointer; font-family:inherit; color:#818CF8; font-weight:600; }
  .auth-link:hover { color:#A5B4FC; text-decoration:underline; }
  .auth-tab:focus-visible, .auth-link:focus-visible, .auth-eye:focus-visible, .auth-submit:focus-visible { outline:2px solid #818CF8; outline-offset:2px; }
  @media (max-width: 900px) {
    .auth-left        { display: none !important; }
    .auth-right       { padding: 28px 18px !important; }
    .auth-logo-mobile { display: flex !important; }
    .auth-card        { padding: 26px 22px !important; }
    .auth-input       { font-size: 16px !important; } /* evita o zoom automático do iPhone */
  }
`;

function Field({ id, label, icon, type = "text", value, onChange, placeholder, autoComplete, right, onKeyUp, hint }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ marginBottom: 16 }}>
      <label htmlFor={id} style={{ display: "block", fontSize: 13, color: C.muted, marginBottom: 7, fontWeight: 500 }}>
        {label}
      </label>
      <div style={{ position: "relative" }}>
        <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: focused ? C.accent : C.muted, transition: "color .2s", pointerEvents: "none" }}>
          <Icon name={icon} size={17} />
        </span>
        <input
          id={id}
          className="auth-input"
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyUp={onKeyUp}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            width: "100%", padding: `12px ${right ? 46 : 16}px 12px 42px`, borderRadius: 11, boxSizing: "border-box",
            border: `1px solid ${focused ? "rgba(99,102,241,0.65)" : C.border}`,
            background: focused ? "rgba(99,102,241,0.07)" : "rgba(255,255,255,0.03)",
            boxShadow: focused ? "0 0 0 4px rgba(99,102,241,0.12)" : "none",
            color: C.text, fontSize: 14, outline: "none", fontFamily: "inherit",
            transition: "border-color .2s, background .2s, box-shadow .2s",
          }}
        />
        {right}
      </div>
      {hint}
    </div>
  );
}

function Notice({ kind = "error", children }) {
  const err = kind === "error";
  return (
    <div role={err ? "alert" : "status"} style={{
      marginBottom: 16, padding: "11px 14px", borderRadius: 10, fontSize: 13, lineHeight: 1.45,
      background: err ? "rgba(239,68,68,0.08)" : "rgba(99,102,241,0.08)",
      border: `1px solid ${err ? "rgba(239,68,68,0.22)" : "rgba(99,102,241,0.25)"}`,
      color: err ? "#F87171" : "#A5B4FC",
      display: "flex", gap: 10, alignItems: "flex-start",
    }}>
      <Icon name={err ? "alert" : "info"} size={16} style={{ marginTop: 1 }} />
      <span>{children}</span>
    </div>
  );
}

export function AuthScreen({ onLogin }) {
  const [email,    setEmail]    = useState("");
  const [pass,     setPass]     = useState("");
  const [name,     setName]     = useState("");
  const [mode,     setMode]     = useState("login");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [info,     setInfo]     = useState("");
  const [showPass, setShowPass] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const isLogin = mode === "login";

  const switchMode = (m) => { setMode(m); setError(""); setInfo(""); setPass(""); setShowPass(false); };

  const submit = async (e) => {
    e?.preventDefault();
    setError(""); setInfo("");
    if (!email.trim() || !pass) { setError("Preencha e-mail e senha."); return; }
    if (!isLogin && !name.trim()) { setError("Informe seu nome completo."); return; }
    if (!isLogin && pass.length < MIN_PASS) { setError(`A senha precisa ter pelo menos ${MIN_PASS} caracteres.`); return; }
    setLoading(true);
    try {
      const data = isLogin
        ? await api.login(email.trim(), pass)
        : await api.register(email.trim(), pass, name);
      if (data.token) {
        saveSession(data.token, data.user?.email || email.trim());
        onLogin(data.user?.email || email.trim());
      } else {
        setInfo(data.message || "Confirme seu e-mail antes de entrar.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const eyeButton = (
    <button type="button" className="auth-eye" onClick={() => setShowPass(p => !p)}
      aria-label={showPass ? "Ocultar senha" : "Mostrar senha"} title={showPass ? "Ocultar senha" : "Mostrar senha"}
      style={{
        position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
        background: "none", border: "none", cursor: "pointer", color: C.muted,
        padding: 7, borderRadius: 8, display: "flex",
      }}>
      <Icon name={showPass ? "eyeOff" : "eye"} size={18} />
    </button>
  );

  return (
    <div style={{
      minHeight: "100vh", display: "flex", background: "#060C18",
      fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
    }}>
      <style>{CSS}</style>

      {/* ── Painel Esquerdo ─────────────────────────────────────── */}
      <div className="auth-left" style={{
        flex: "0 0 52%", position: "relative", overflow: "hidden",
        background: "linear-gradient(150deg,#0B1422 0%,#111E33 55%,#090f1c 100%)",
        display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
        padding: "60px 64px",
      }}>
        {/* Grade decorativa */}
        <div style={{ position:"absolute", inset:0, backgroundImage:"radial-gradient(circle at 1px 1px, rgba(99,102,241,0.1) 1px, transparent 0)", backgroundSize:"44px 44px", pointerEvents:"none", maskImage:"radial-gradient(ellipse at center, black 40%, transparent 85%)", WebkitMaskImage:"radial-gradient(ellipse at center, black 40%, transparent 85%)" }}/>
        {/* Orbs */}
        <div style={{ position:"absolute", top:"-15%", left:"-15%", width:560, height:560, borderRadius:"50%", background:"rgba(99,102,241,0.09)", filter:"blur(110px)", pointerEvents:"none" }}/>
        <div style={{ position:"absolute", bottom:"-20%", right:"-10%", width:420, height:420, borderRadius:"50%", background:"rgba(55,48,163,0.14)", filter:"blur(100px)", pointerEvents:"none" }}/>
        <div style={{ position:"absolute", top:"45%", right:"8%", width:220, height:220, borderRadius:"50%", background:"rgba(16,185,129,0.06)", filter:"blur(70px)", pointerEvents:"none" }}/>
        {/* Linha decorativa lateral direita */}
        <div style={{ position:"absolute", top:0, right:0, width:1, height:"100%", background:"linear-gradient(180deg,transparent,rgba(99,102,241,0.2) 30%,rgba(99,102,241,0.2) 70%,transparent)" }}/>

        <div style={{ position:"relative", zIndex:1, maxWidth:460, width:"100%" }}>
          <div style={{ marginBottom: 48 }}>
            <BrandLogo size={64} showText layout="row" tagline />
          </div>

          <div style={{ marginBottom: 40 }}>
            <h1 style={{ fontSize: 36, fontWeight: 800, color: C.text, margin: "0 0 14px", lineHeight: 1.18, letterSpacing: "-0.8px" }}>
              Controle total sobre<br />
              <span style={{ background: "linear-gradient(90deg,#818CF8,#34D399)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
                suas finanças
              </span>
            </h1>
            <p style={{ fontSize: 15, color: C.muted, margin: 0, lineHeight: 1.7, maxWidth: 390 }}>
              Gerencie suas dívidas com inteligência, planeje sua liberdade financeira e tome decisões com dados reais.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {FEATURES.map((f, i) => (
              <div key={f.title} className="auth-feat" style={{
                display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", borderRadius: 14,
                background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.05)",
                animationDelay: `${0.08 * i + 0.1}s`,
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 11, flexShrink: 0, color: f.color,
                  background: `${f.color}1A`, border: `1px solid ${f.color}33`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <Icon name={f.icon} size={19} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 650, color: C.text, marginBottom: 2 }}>{f.title}</div>
                  <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.4 }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 40, paddingTop: 24, borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 12, color: "#34D399" }}>
            <Icon name="shield" size={22} />
            <div style={{ fontSize: 12, color: "rgba(123,143,166,0.85)", lineHeight: 1.45 }}>
              Seus dados ficam protegidos e só você<br />(e quem você escolher) tem acesso.
            </div>
          </div>
        </div>
      </div>

      {/* ── Painel Direito (Formulário) ──────────────────────────── */}
      <div className="auth-right" style={{
        flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
        padding: "48px 56px", background: "radial-gradient(ellipse at 50% 30%, rgba(99,102,241,0.08), transparent 60%), #060C18",
        position: "relative",
      }}>
        <div style={{ width: "100%", maxWidth: 420, position: "relative", zIndex: 1 }}>

          {/* Logo — só no mobile (painel esquerdo oculto) */}
          <div className="auth-logo-mobile" style={{ display:"none", justifyContent:"center", marginBottom:28 }}>
            <BrandLogo size={52} showText layout="col" tagline />
          </div>

          <form className="auth-card" onSubmit={submit} noValidate style={{
            padding: "34px 32px", borderRadius: 20,
            background: "linear-gradient(180deg, rgba(17,30,51,0.75), rgba(11,20,34,0.75))",
            border: "1px solid rgba(255,255,255,0.07)",
            boxShadow: "0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)",
            backdropFilter: "blur(8px)",
          }}>
            <div style={{ marginBottom: 26 }}>
              <h2 style={{ fontSize: 25, fontWeight: 800, color: C.text, margin: "0 0 6px", letterSpacing: "-0.4px" }}>
                {isLogin ? "Bem-vindo de volta" : "Crie sua conta"}
              </h2>
              <p style={{ fontSize: 14, color: C.muted, margin: 0, lineHeight: 1.5 }}>
                {isLogin ? "Entre para acessar seu painel financeiro" : "Comece a organizar sua vida financeira hoje"}
              </p>
            </div>

            {/* Abas */}
            <div role="tablist" style={{
              display: "flex", borderRadius: 12, padding: 4, marginBottom: 24,
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)",
            }}>
              {[["login","Entrar"],["register","Criar conta"]].map(([m, l]) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} className="auth-tab" onClick={() => switchMode(m)} style={{
                  flex: 1, padding: "10px 0", borderRadius: 9, border: "none", cursor: "pointer",
                  background: mode === m ? C.primary : "transparent",
                  color: mode === m ? "#fff" : C.muted,
                  fontSize: 13, fontWeight: mode === m ? 600 : 500,
                  transition: "all 0.2s", fontFamily: "inherit",
                  boxShadow: mode === m ? "0 2px 14px rgba(99,102,241,0.35)" : "none",
                }}>{l}</button>
              ))}
            </div>

            {!isLogin && (
              <Field id="auth-name" label="Nome completo" icon="user" value={name} onChange={setName}
                placeholder="Seu nome completo" autoComplete="name" />
            )}
            <Field id="auth-email" label="E-mail" icon="mail" type="email" value={email} onChange={setEmail}
              placeholder="seu@email.com" autoComplete="email" />
            <Field id="auth-pass" label="Senha" icon="lock" type={showPass ? "text" : "password"} value={pass} onChange={setPass}
              placeholder={isLogin ? "Sua senha" : `Mínimo de ${MIN_PASS} caracteres`}
              autoComplete={isLogin ? "current-password" : "new-password"}
              onKeyUp={e => setCapsLock(e.getModifierState?.("CapsLock") ?? false)}
              right={eyeButton}
              hint={capsLock && (
                <div style={{ marginTop: 7, fontSize: 12, color: "#FBBF24", display: "flex", alignItems: "center", gap: 6 }}>
                  <Icon name="alert" size={13} /> Caps Lock está ativado
                </div>
              )}
            />

            {isLogin && (
              <div style={{ textAlign: "right", marginTop: -4, marginBottom: 18 }}>
                <button type="button" className="auth-link" style={{ fontSize: 12, fontWeight: 500 }}
                  onClick={() => { setError(""); setInfo("A recuperação de senha pelo app ainda não está disponível. Fale com o administrador do sistema para redefinir sua senha."); }}>
                  Esqueci minha senha
                </button>
              </div>
            )}

            {error && <Notice>{error}</Notice>}
            {info  && <Notice kind="info">{info}</Notice>}

            <button type="submit" className="auth-submit" disabled={loading} style={{
              width: "100%", padding: "14px 0", borderRadius: 12, border: "none", marginTop: isLogin ? 0 : 6,
              cursor: loading ? "wait" : "pointer",
              background: "linear-gradient(135deg,#6366F1,#4F46E5)",
              color: "#fff", fontSize: 15, fontWeight: 600, fontFamily: "inherit",
              transition: "transform .15s, box-shadow .2s, opacity .2s", opacity: loading ? 0.75 : 1,
              boxShadow: "0 4px 24px rgba(99,102,241,0.45)",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}>
              {loading ? (
                <>
                  <span style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.35)", borderTopColor: "#fff", animation: "auth-spin .7s linear infinite" }}/>
                  {isLogin ? "Entrando..." : "Criando conta..."}
                </>
              ) : (
                <>
                  {isLogin ? "Entrar no sistema" : "Criar minha conta"}
                  <Icon name="arrowRight" size={17} />
                </>
              )}
            </button>

            <div style={{ textAlign: "center", marginTop: 20, fontSize: 13, color: C.muted }}>
              {isLogin ? "Não tem uma conta?" : "Já tem uma conta?"}{" "}
              <button type="button" className="auth-link" style={{ fontSize: 13 }}
                onClick={() => switchMode(isLogin ? "register" : "login")}>
                {isLogin ? "Criar conta grátis" : "Fazer login"}
              </button>
            </div>
          </form>

          <div style={{ marginTop: 22, textAlign: "center", fontSize: 11, color: "rgba(123,143,166,0.55)", lineHeight: 1.6 }}>
            Ao entrar, você concorda com os termos de uso.<br />
            FinanceOS · Todos os direitos reservados.
          </div>
        </div>
      </div>
    </div>
  );
}
