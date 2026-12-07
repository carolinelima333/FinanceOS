import { MENU } from "../constants.js";
import { BrandLogo } from "./shared/BrandLogo.jsx";
import { Icon } from "./ui/Icon.jsx";

export function Sidebar({ screen, setScreen, t, collapsed, logout, userEmail = "", mobile = false, mobileOpen = false }) {
  const initials = userEmail ? userEmail.slice(0, 2).toUpperCase() : "??";

  const w = mobile ? 232 : (collapsed ? 64 : 232);
  const translateX = mobile ? (mobileOpen ? "translateX(0)" : "translateX(-100%)") : "translateX(0)";

  return (
    <div style={{
      width: w,
      height:"100dvh",
      paddingTop: mobile ? "env(safe-area-inset-top)" : 0,
      paddingBottom: mobile ? "env(safe-area-inset-bottom)" : 0,
      background: t.surface,
      borderRight:`1px solid ${t.border}`,
      display:"flex",
      flexDirection:"column",
      position:"fixed",
      left:0,
      top:0,
      zIndex:100,
      transition:"width 0.25s ease, transform 0.25s ease",
      transform: translateX,
    }}>
      <div style={{ padding: (!mobile && collapsed) ? "14px 0" : "18px 20px", borderBottom:`1px solid ${t.border}`, display:"flex", alignItems:"center", justifyContent:(!mobile && collapsed) ? "center" : "flex-start", overflow:"hidden" }}>
        {(!mobile && collapsed) ? (
          <BrandLogo size={36} showText={false} />
        ) : (
          <BrandLogo size={38} showText layout="row" tagline
            textColor={t.text}
            accentColor={t.primary}
            mutedColor={t.muted}
          />
        )}
      </div>

      <nav style={{ flex:1, padding:"10px 0", overflowY:"auto" }}>
        {MENU.map(m => (
          <button key={m.id} onClick={() => setScreen(m.id)} className="fos-nav" aria-current={screen===m.id ? "page" : undefined} title={(!mobile && collapsed) ? m.label : undefined} style={{
            display:"flex", alignItems:"center", gap:10,
            width:"100%", padding: (!mobile && collapsed) ? "12px 0" : "11px 18px",
            border:"none", cursor:"pointer", textAlign:"left",
            background: screen===m.id ? t.primaryDim : "transparent",
            color: screen===m.id ? t.primary : t.muted,
            borderRight: screen===m.id ? `3px solid ${t.primary}` : "3px solid transparent",
            fontSize:14, fontWeight: screen===m.id ? 600 : 400,
            transition:"all 0.15s",
            justifyContent: (!mobile && collapsed) ? "center" : "flex-start",
            fontFamily:"inherit",
          }}>
            <Icon name={m.icon} size={19} stroke={screen===m.id ? 2.2 : 1.8}/>
            {(mobile || !collapsed) && <span>{m.label}</span>}
          </button>
        ))}
      </nav>

      <div style={{
        padding: (!mobile && collapsed) ? "14px 0" : "14px 18px",
        borderTop:`1px solid ${t.border}`,
        display:"flex", alignItems:"center", gap:10,
        justifyContent: (!mobile && collapsed) ? "center" : "flex-start",
        overflow:"hidden",
      }}>
        <div style={{
          width:34, height:34, borderRadius:"50%",
          background:"linear-gradient(135deg,#6366F1,#818CF8)",
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:12, fontWeight:700, color:"white", flexShrink:0,
        }}>{initials}</div>
        {(mobile || !collapsed) && (
          <div style={{ minWidth:0, flex:1 }}>
            <div style={{ fontSize:12, fontWeight:600, color:t.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{userEmail || "Usuário"}</div>
            <div style={{ fontSize:10, color:t.muted }}>Conectado nesta aba</div>
          </div>
        )}
        {(mobile || !collapsed) && (
          <button onClick={logout} title="Sair desta aba" aria-label="Sair desta aba" className="fos-btn" style={{
            background:"transparent", border:`1px solid ${t.border}`, borderRadius:8, padding:6,
            color:t.muted, cursor:"pointer", display:"flex", flexShrink:0,
          }}>
            <Icon name="logout" size={16}/>
          </button>
        )}
      </div>
    </div>
  );
}
