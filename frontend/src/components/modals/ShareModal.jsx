import { useState, useEffect } from "react";
import { api } from "../../lib/api.js";
import { EmailAutocomplete } from "../shared/EmailAutocomplete.jsx";

/*
  Dois modos:
  - debt:   compartilha uma dívida única
  - person: compartilha todas as dívidas (atuais e futuras) de um "Para quem"
*/
export function ShareModal({ debt, person, personCount, t, onClose, onChanged, onLeft, showToast }) {
  const mode = person ? "person" : "debt";
  const [email,   setEmail]   = useState("");
  const [info,    setInfo]    = useState(null);   // { is_owner, me, shares, person_shares }
  const [loading, setLoading] = useState(true);
  const [busy,    setBusy]    = useState(false);
  const [error,   setError]   = useState(null);

  const load = () => {
    const req = mode === "person"
      ? api.getPersonShares(person).then(r => ({ ...r, is_owner: true, person_shares: [] }))
      : api.getDebtShares(debt.id);
    return req.then(setInfo).catch(e => setError(e.message)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [debt?.id, person]);

  const share = async (e) => {
    e?.preventDefault();
    if (!email.trim()) return;
    setBusy(true); setError(null);
    try {
      const added = mode === "person"
        ? await api.sharePerson(person, email.trim())
        : await api.shareDebt(debt.id, email.trim());
      setEmail("");
      await load();
      onChanged?.();
      showToast(mode === "person"
        ? `✓ Dívidas de ${person} compartilhadas com ${added.shared_with_email}`
        : `✓ Compartilhada com ${added.shared_with_email}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // kind: "debt" (compartilhamento da dívida) ou "person" (compartilhamento pela pessoa)
  const remove = async (s, kind) => {
    const self = s.shared_with_id === info?.me;
    const label = kind === "person" ? `as dívidas de ${s.person_name ?? person}` : `"${debt.creditor}"`;
    const msg = self
      ? `Deixar de acompanhar ${label}? Elas sumirão da sua lista.`
      : `Remover o acesso de ${s.shared_with_email} a ${label}?`;
    if (!confirm(msg)) return;
    setBusy(true); setError(null);
    try {
      if (kind === "person") {
        const name  = s.person_name ?? person;
        const owner = self && debt ? debt.user_id : undefined;
        await api.unsharePerson(name, s.shared_with_id, owner);
      } else {
        await api.unshareDebt(debt.id, s.shared_with_id);
      }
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
  const people  = info?.person_shares ?? [];
  const title   = mode === "person" ? `Compartilhar dívidas de ${person}` : "Compartilhar dívida";
  const sub     = mode === "person"
    ? `${personCount ?? ""} dívida${personCount === 1 ? "" : "s"} · inclui as que forem criadas depois`
    : debt.creditor;

  const Row = ({ s, kind, note }) => {
    const self = s.shared_with_id === info.me;
    return (
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, padding:"8px 12px", borderRadius:9, background:t.surface, border:`1px solid ${t.border}` }}>
        <div style={{ minWidth:0 }}>
          <div style={{ fontSize:13, color:t.text, overflow:"hidden", textOverflow:"ellipsis" }}>
            {s.shared_with_email}{self ? " (você)" : ""}
          </div>
          {note && <div style={{ fontSize:10, color:t.muted }}>{note}</div>}
        </div>
        {(isOwner || self) && (
          <button onClick={() => remove(s, kind)} disabled={busy} style={{ padding:"4px 10px", borderRadius:7, border:"none", cursor:"pointer", fontSize:11, background:"rgba(239,68,68,0.1)", color:"#EF4444", fontFamily:"inherit", whiteSpace:"nowrap" }}>
            {self ? "Sair" : "Remover"}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="modal-overlay" style={{ position:"fixed", inset:0, zIndex:1000, background:"rgba(0,0,0,0.65)", backdropFilter:"blur(6px)", display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:20, padding:"28px 32px", width:"100%", maxWidth:460 }}>
        <div style={{ textAlign:"center", marginBottom:18 }}>
          <div style={{ fontSize:40, marginBottom:8 }}>👥</div>
          <div style={{ fontSize:17, fontWeight:700, color:t.text, marginBottom:4 }}>{title}</div>
          <div style={{ fontSize:13, color:t.muted }}>{sub}</div>
        </div>

        {loading && <div style={{ fontSize:12, color:t.muted, textAlign:"center", marginBottom:14 }}>Carregando...</div>}

        {!loading && isOwner && (
          <form onSubmit={share} style={{ marginBottom:16 }}>
            <label style={{ fontSize:12, color:t.muted, fontWeight:500, display:"block", marginBottom:6 }}>
              E-mail de um usuário cadastrado no sistema
            </label>
            <div className="share-row" style={{ display:"flex", gap:8, alignItems:"flex-start" }}>
              <EmailAutocomplete value={email} onChange={setEmail} t={t} disabled={busy}/>
              <button type="submit" disabled={busy || !email.trim()} style={{
                padding:"10px 16px", borderRadius:10, border:"none", cursor: busy ? "default" : "pointer",
                background:"linear-gradient(135deg,#6366F1,#4F46E5)", color:"white",
                fontSize:13, fontWeight:700, fontFamily:"inherit", opacity: busy || !email.trim() ? 0.6 : 1,
              }}>Compartilhar</button>
            </div>
            <div style={{ fontSize:11, color:t.muted, marginTop:6 }}>
              A pessoa poderá ver, editar e registrar pagamentos. Só você pode excluir dívidas.
            </div>
          </form>
        )}

        {!loading && info && !isOwner && (
          <div style={{ fontSize:12, color:t.muted, background:t.surface, border:`1px solid ${t.border}`, borderRadius:10, padding:"10px 14px", marginBottom:16 }}>
            Compartilhada por <b style={{ color:t.text }}>{debt.owner_email}</b>.
            Só quem criou a dívida pode adicionar pessoas.
          </div>
        )}

        {error && <div style={{ fontSize:12, color:"#EF4444", marginBottom:12 }}>{error}</div>}

        {!loading && info && (
          <div style={{ marginBottom:18 }}>
            <div style={{ fontSize:11, color:t.muted, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.4px", marginBottom:8 }}>
              Pessoas com acesso
            </div>
            {info.shares.length === 0 && people.length === 0 && (
              <div style={{ fontSize:12, color:t.muted }}>Ainda não compartilhada com ninguém.</div>
            )}
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {people.map(s => (
                <Row key={`p-${s.shared_with_id}`} s={s} kind="person" note={`Todas as dívidas de ${s.person_name}`}/>
              ))}
              {info.shares.map(s => (
                <Row key={`d-${s.shared_with_id}`} s={s} kind={mode === "person" ? "person" : "debt"}
                  note={mode === "person" ? "Atuais e futuras" : "Somente esta dívida"}/>
              ))}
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
