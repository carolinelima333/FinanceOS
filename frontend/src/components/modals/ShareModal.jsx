import { useState, useEffect } from "react";
import { api } from "../../lib/api.js";

export function ShareModal({ debt, t, onClose, onChanged, onLeft, showToast }) {
  const [email,   setEmail]   = useState("");
  const [info,    setInfo]    = useState(null);   // { is_owner, me, shares }
  const [loading, setLoading] = useState(true);
  const [busy,    setBusy]    = useState(false);
  const [error,   setError]   = useState(null);

  const load = () => api.getDebtShares(debt.id)
    .then(setInfo)
    .catch(e => setError(e.message))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, [debt.id]);

  const share = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true); setError(null);
    try {
      const added = await api.shareDebt(debt.id, email.trim());
      setEmail("");
      await load();
      onChanged?.();
      showToast(`✓ Compartilhada com ${added.shared_with_email}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s) => {
    const self = s.shared_with_id === info?.me;
    const msg  = self
      ? `Deixar de acompanhar "${debt.creditor}"? Ela sumirá da sua lista.`
      : `Remover o acesso de ${s.shared_with_email}?`;
    if (!confirm(msg)) return;
    setBusy(true); setError(null);
    try {
      await api.unshareDebt(debt.id, s.shared_with_id);
      if (self) { showToast("Você saiu do compartilhamento", "info"); onLeft?.(); return; }
      await load();
      onChanged?.();
      showToast("Acesso removido", "info");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const isOwner = info?.is_owner;

  return (
    <div style={{ position:"fixed", inset:0, zIndex:1000, background:"rgba(0,0,0,0.65)", backdropFilter:"blur(6px)", display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:20, padding:"28px 32px", width:"100%", maxWidth:440 }}>
        <div style={{ textAlign:"center", marginBottom:18 }}>
          <div style={{ fontSize:40, marginBottom:8 }}>👥</div>
          <div style={{ fontSize:17, fontWeight:700, color:t.text, marginBottom:4 }}>Compartilhar dívida</div>
          <div style={{ fontSize:13, color:t.muted }}>{debt.creditor}</div>
        </div>

        {loading && <div style={{ fontSize:12, color:t.muted, textAlign:"center", marginBottom:14 }}>Carregando...</div>}

        {!loading && isOwner && (
          <form onSubmit={share} style={{ marginBottom:16 }}>
            <label style={{ fontSize:12, color:t.muted, fontWeight:500, display:"block", marginBottom:6 }}>
              E-mail de um usuário cadastrado no sistema
            </label>
            <div style={{ display:"flex", gap:8 }}>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="pessoa@email.com" autoFocus disabled={busy}
                style={{ flex:1, padding:"10px 14px", borderRadius:10, border:`1px solid ${t.border}`, background:t.surface, color:t.text, fontSize:13, outline:"none", fontFamily:"inherit", minWidth:0 }}
              />
              <button type="submit" disabled={busy || !email.trim()} style={{
                padding:"10px 16px", borderRadius:10, border:"none", cursor: busy ? "default" : "pointer",
                background:"linear-gradient(135deg,#6366F1,#4F46E5)", color:"white",
                fontSize:13, fontWeight:700, fontFamily:"inherit", opacity: busy || !email.trim() ? 0.6 : 1,
              }}>Compartilhar</button>
            </div>
            <div style={{ fontSize:11, color:t.muted, marginTop:6 }}>
              A pessoa poderá ver, editar e registrar pagamentos. Só você pode excluir a dívida.
            </div>
          </form>
        )}

        {!loading && info && !isOwner && (
          <div style={{ fontSize:12, color:t.muted, background:t.surface, border:`1px solid ${t.border}`, borderRadius:10, padding:"10px 14px", marginBottom:16 }}>
            Compartilhada por <b style={{ color:t.text }}>{info.shares[0]?.owner_email ?? debt.owner_email}</b>.
            Só quem criou a dívida pode adicionar pessoas.
          </div>
        )}

        {error && <div style={{ fontSize:12, color:"#EF4444", marginBottom:12 }}>{error}</div>}

        {!loading && info && (
          <div style={{ marginBottom:18 }}>
            <div style={{ fontSize:11, color:t.muted, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.4px", marginBottom:8 }}>
              Pessoas com acesso
            </div>
            {info.shares.length === 0 && (
              <div style={{ fontSize:12, color:t.muted }}>Ainda não compartilhada com ninguém.</div>
            )}
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {info.shares.map(s => {
                const self = s.shared_with_id === info.me;
                return (
                  <div key={s.shared_with_id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, padding:"8px 12px", borderRadius:9, background:t.surface, border:`1px solid ${t.border}` }}>
                    <span style={{ fontSize:13, color:t.text, overflow:"hidden", textOverflow:"ellipsis" }}>
                      {s.shared_with_email}{self ? " (você)" : ""}
                    </span>
                    {(isOwner || self) && (
                      <button onClick={() => remove(s)} disabled={busy} style={{ padding:"4px 10px", borderRadius:7, border:"none", cursor:"pointer", fontSize:11, background:"rgba(239,68,68,0.1)", color:"#EF4444", fontFamily:"inherit", whiteSpace:"nowrap" }}>
                        {self ? "Sair" : "Remover"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button onClick={onClose} style={{ width:"100%", padding:"11px", borderRadius:10, border:`1px solid ${t.border}`, cursor:"pointer", fontSize:13, fontWeight:600, background:"transparent", color:t.muted, fontFamily:"inherit" }}>
          Fechar
        </button>
      </div>
    </div>
  );
}
