import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon.jsx";

// Modal padrão: fecha com Esc ou clique fora, trava a rolagem da página e foca o conteúdo.
// No celular vira folha presa embaixo (classes modal-overlay / modal-card no CSS global).
// Abre direto no <body> (portal): nada do lugar onde foi usado (ex.: cabeçalho com desfoque) a corta.
export function Modal({ t, title, subtitle, icon, tone, onClose, maxWidth = 440, children, footer, closeOnBackdrop = true }) {
  const card = useRef(null);

  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose?.(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // foca o primeiro campo (ou o próprio modal) para teclado e leitores de tela
    const first = card.current?.querySelector("input, select, textarea");
    (first ?? card.current)?.focus({ preventScroll:true });
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, []);

  return createPortal(
    <div className="modal-overlay"
      style={{ position:"fixed", inset:0, zIndex:1100, background:"rgba(2,6,16,0.7)", backdropFilter:"blur(6px)", display:"flex", alignItems:"center", justifyContent:"center", padding:20, animation:"fadeIn 0.15s ease" }}
      onMouseDown={e => closeOnBackdrop && e.target === e.currentTarget && onClose?.()}>
      <div ref={card} className="modal-card" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:20, padding:"24px 26px", width:"100%", maxWidth, maxHeight:"92vh", overflowY:"auto", boxShadow:"0 24px 64px rgba(0,0,0,0.45)", outline:"none", animation:"slideUp 0.2s ease" }}>
        {(title || onClose) && (
          <div style={{ display:"flex", alignItems:"flex-start", gap:12, marginBottom:18 }}>
            {icon && (
              <div style={{ width:40, height:40, borderRadius:12, background: tone ? `${tone}1F` : t.primaryDim, color: tone ?? t.primary, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <Icon name={icon} size={20}/>
              </div>
            )}
            <div style={{ flex:1, minWidth:0 }}>
              {title && <div style={{ fontSize:17, fontWeight:700, color:t.text, lineHeight:1.3 }}>{title}</div>}
              {subtitle && <div style={{ fontSize:13, color:t.muted, marginTop:2 }}>{subtitle}</div>}
            </div>
            {onClose && (
              <button type="button" onClick={onClose} aria-label="Fechar" className="fos-btn"
                style={{ background:"transparent", border:"none", color:t.muted, cursor:"pointer", padding:6, borderRadius:8, margin:"-4px -6px 0 0" }}>
                <Icon name="x" size={20}/>
              </button>
            )}
          </div>
        )}
        {children}
        {footer && <div style={{ display:"flex", gap:10, marginTop:20, justifyContent:"flex-end", flexWrap:"wrap" }}>{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
