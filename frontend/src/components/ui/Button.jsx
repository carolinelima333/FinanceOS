import { Icon } from "./Icon.jsx";

const VARIANTS = {
  primary:   t => ({ background:"linear-gradient(135deg,#6366F1,#4F46E5)", color:"white", border:"none", boxShadow:"0 4px 14px rgba(99,102,241,0.35)" }),
  success:   t => ({ background:"linear-gradient(135deg,#10B981,#059669)", color:"white", border:"none", boxShadow:"0 4px 14px rgba(16,185,129,0.3)" }),
  danger:    t => ({ background:"#EF4444", color:"white", border:"none" }),
  secondary: t => ({ background:"transparent", color:t.text, border:`1px solid ${t.border}` }),
  ghost:     t => ({ background:"transparent", color:t.muted, border:"1px solid transparent" }),
  // tons suaves para ações secundárias coloridas
  softDanger:  t => ({ background:"rgba(239,68,68,0.1)",  color:"#EF4444", border:"none" }),
  softSuccess: t => ({ background:"rgba(16,185,129,0.1)", color:"#10B981", border:"none" }),
  softWarning: t => ({ background:"rgba(245,158,11,0.1)", color:"#F59E0B", border:"none" }),
  softInfo:    t => ({ background:"rgba(14,165,233,0.1)", color:"#0EA5E9", border:"none" }),
};

const SIZES = {
  sm: { padding:"6px 10px",  fontSize:12, gap:5, radius:8,  icon:14 },
  md: { padding:"10px 16px", fontSize:13, gap:7, radius:10, icon:16 },
  lg: { padding:"12px 22px", fontSize:14, gap:8, radius:12, icon:18 },
};

export function Button({
  t, variant = "secondary", size = "md", icon, loading = false, disabled = false,
  full = false, children, style, type = "button", title, ...rest
}) {
  const v = VARIANTS[variant](t);
  const s = SIZES[size];
  const off = disabled || loading;
  return (
    <button type={type} disabled={off} title={title} aria-busy={loading || undefined} {...rest}
      className={`fos-btn ${rest.className ?? ""}`}
      style={{
        display:"inline-flex", alignItems:"center", justifyContent:"center", gap:s.gap,
        padding:s.padding, fontSize:s.fontSize, fontWeight:600, borderRadius:s.radius,
        fontFamily:"inherit", cursor: off ? "not-allowed" : "pointer", whiteSpace:"nowrap",
        opacity: disabled && !loading ? 0.5 : 1, width: full ? "100%" : undefined,
        transition:"transform 0.1s ease, filter 0.15s ease, background 0.15s ease",
        ...v, ...style,
      }}>
      {loading ? <span className="fos-spinner" style={{ width:s.icon, height:s.icon }}/> : icon && <Icon name={icon} size={s.icon}/>}
      {children}
    </button>
  );
}

// Botão só com ícone (precisa de label para leitores de tela)
export function IconButton({ t, icon, label, size = 36, variant = "ghost", style, ...rest }) {
  const v = VARIANTS[variant](t);
  return (
    <button type="button" aria-label={label} title={label} {...rest} className="fos-btn"
      style={{ width:size, height:size, display:"inline-flex", alignItems:"center", justifyContent:"center",
        borderRadius:10, cursor:"pointer", padding:0, ...v, ...style }}>
      <Icon name={icon} size={Math.round(size * 0.5)}/>
    </button>
  );
}
