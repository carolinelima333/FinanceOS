import { useState, useEffect, useRef } from "react";
import { api } from "../../lib/api.js";

// Campo de e-mail que sugere usuários cadastrados enquanto se digita (a partir de 3 caracteres)
export function EmailAutocomplete({ value, onChange, onPick, t, disabled }) {
  const [options, setOptions] = useState([]);
  const [open,    setOpen]    = useState(false);
  const [active,  setActive]  = useState(-1);
  const [loading, setLoading] = useState(false);
  const lastQuery = useRef("");

  useEffect(() => {
    const q = value.trim();
    if (q.length < 3) { setOptions([]); setLoading(false); return; }
    setLoading(true);
    const timer = setTimeout(async () => {
      lastQuery.current = q;
      try {
        const found = await api.searchUsers(q);
        if (lastQuery.current === q) { setOptions(found); setActive(-1); }
      } catch {
        setOptions([]);
      } finally {
        if (lastQuery.current === q) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [value]);

  const pick = (email) => {
    onChange(email);
    setOpen(false);
    onPick?.(email);
  };

  const onKeyDown = (e) => {
    if (!open || options.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => (i + 1) % options.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => (i <= 0 ? options.length - 1 : i - 1)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(options[active]); }
    else if (e.key === "Escape") setOpen(false);
  };

  const q = value.trim().toLowerCase();
  const exact = options.some(o => o.toLowerCase() === q);
  const showList = open && q.length >= 3 && !exact;

  return (
    <div style={{ position:"relative", flex:1, minWidth:0 }}>
      <input type="email" value={value} disabled={disabled} autoFocus autoComplete="off"
        placeholder="Digite o e-mail da pessoa"
        onChange={e => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        style={{ width:"100%", padding:"10px 14px", borderRadius:10, border:`1px solid ${exact ? "#10B981" : t.border}`, background:t.surface, color:t.text, fontSize:13, outline:"none", fontFamily:"inherit" }}
      />
      {exact && <div style={{ fontSize:11, color:"#10B981", marginTop:4 }}>✓ Usuário cadastrado</div>}
      {showList && (
        <div style={{ position:"absolute", top:"calc(100% + 4px)", left:0, right:0, zIndex:10, background:t.card, border:`1px solid ${t.border}`, borderRadius:10, boxShadow:"0 8px 24px rgba(0,0,0,0.18)", overflow:"hidden" }}>
          {loading && options.length === 0 && <div style={{ padding:"9px 14px", fontSize:12, color:t.muted }}>Buscando...</div>}
          {!loading && options.length === 0 && <div style={{ padding:"9px 14px", fontSize:12, color:t.muted }}>Nenhum usuário cadastrado com esse e-mail</div>}
          {options.map((email, i) => (
            <div key={email} onMouseDown={e => { e.preventDefault(); pick(email); }} onMouseEnter={() => setActive(i)}
              style={{ padding:"9px 14px", fontSize:13, cursor:"pointer", color:t.text, background: i === active ? t.primaryDim : "transparent", display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ width:22, height:22, borderRadius:"50%", background:t.primaryDim, color:t.primary, fontSize:11, fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                {email.charAt(0).toUpperCase()}
              </span>
              <span style={{ overflow:"hidden", textOverflow:"ellipsis" }}>{email}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
