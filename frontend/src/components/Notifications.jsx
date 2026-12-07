import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "../lib/api.js";
import { Icon } from "./ui/Icon.jsx";
import { Modal } from "./ui/Modal.jsx";
import { Button } from "./ui/Button.jsx";
import { pushStatus, enablePush, disablePush, syncPush } from "../lib/push.js";

const EVERY_MS = 60 * 1000;

function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 1)  return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24)   return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 7)    return `há ${d} ${d === 1 ? "dia" : "dias"}`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

// Cartão "Avisos no celular": ativa/desativa o push neste aparelho
function PushCard({ t, showToast }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushStatus().then(setStatus).catch(() => setStatus("unsupported")); }, []);
  if (!status || status === "unsupported") return null;

  const toggle = async () => {
    setBusy(true);
    try {
      if (status === "on") { await disablePush(); showToast("Avisos desativados neste aparelho"); }
      else { await enablePush(); showToast("🔔 Avisos ativados! Você será avisado mesmo com o app fechado"); }
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setStatus(await pushStatus().catch(() => "unsupported"));
      setBusy(false);
    }
  };

  const text = {
    on:            "Ativados neste aparelho — você recebe o aviso mesmo com o app fechado.",
    off:           "Receba um aviso no celular, mesmo com o app fechado, quando alguém compartilhar dívidas com você.",
    denied:        "Bloqueados neste aparelho. Libere em Ajustes → Notificações → FinanceOS.",
    "ios-install": "No iPhone, os avisos funcionam com o app instalado: toque em Compartilhar → \"Adicionar à Tela de Início\" e abra o FinanceOS por lá.",
  }[status];

  return (
    <div style={{ display:"flex", gap:12, alignItems:"center", padding:"12px 14px", borderRadius:12, marginBottom:12,
      background: status === "on" ? "rgba(16,185,129,0.08)" : t.surface,
      border:`1px solid ${status === "on" ? "rgba(16,185,129,0.3)" : t.border}` }}>
      <span style={{ color: status === "on" ? "#10B981" : t.primary, flexShrink:0, display:"flex" }}><Icon name="smartphone" size={20}/></span>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:13, fontWeight:600, color:t.text }}>Avisos no celular</div>
        <div style={{ fontSize:12, color:t.muted, marginTop:2, lineHeight:1.45 }}>{text}</div>
      </div>
      {(status === "on" || status === "off") && (
        <Button t={t} size="sm" variant={status === "on" ? "secondary" : "primary"} loading={busy} onClick={toggle} style={{ flexShrink:0 }}>
          {status === "on" ? "Desativar" : "Ativar"}
        </Button>
      )}
    </div>
  );
}

// Sininho do cabeçalho: avisa quando alguém compartilha dívidas com você.
// Busca ao abrir o app, ao voltar para ele e a cada minuto. Notificação nova →
// aviso na tela + recarrega as dívidas (as compartilhadas já aparecem na lista).
export function NotificationBell({ t, showToast, onShared, onOpen }) {
  const [items,  setItems]  = useState([]);
  const [unread, setUnread] = useState(0);
  const [open,   setOpen]   = useState(false);
  const [freshIds, setFreshIds] = useState(new Set()); // não lidas no momento em que a lista abriu
  const seen = useRef(null); // ids já conhecidos (para só avisar o que é novo)

  const load = useCallback(async () => {
    try {
      const { items, unread } = await api.getNotifications();
      setItems(items);
      setUnread(unread);
      const unreadItems = items.filter(n => !n.read_at);
      const isFirst = seen.current === null;
      const known = seen.current ?? new Set();
      const novas = unreadItems.filter(n => !known.has(n.id));
      seen.current = new Set(items.map(n => n.id));
      if (!novas.length) return;
      // Ao abrir o app: um aviso resumindo; depois: um aviso por novidade
      if (isFirst && novas.length > 1) showToast(`🔔 Você tem ${novas.length} notificações novas`);
      else showToast(`🔔 ${novas[0].title}`);
      if (novas.some(n => /shared$/.test(n.type))) onShared?.();
    } catch { /* sem a tabela ainda ou sem rede: o sininho só fica sem novidades */ }
  }, [showToast, onShared]);

  useEffect(() => { syncPush(); }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, EVERY_MS);
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  const [clearing, setClearing] = useState(false);
  const clearAll = async () => {
    setClearing(true);
    try {
      await api.clearNotifications();
      setItems([]); setUnread(0); setFreshIds(new Set());
      showToast("Notificações limpas");
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setClearing(false);
    }
  };

  const openList = () => {
    setFreshIds(new Set(items.filter(n => !n.read_at).map(n => n.id)));
    setOpen(true);
    navigator.clearAppBadge?.().catch(() => {});
    if (unread > 0) {
      setUnread(0);
      setItems(p => p.map(n => n.read_at ? n : { ...n, read_at: new Date().toISOString() }));
      api.readNotifications().catch(() => {});
    }
  };

  return (
    <>
      <button onClick={openList} className="fos-btn"
        aria-label={unread ? `Notificações: ${unread} não lidas` : "Notificações"} title="Notificações"
        style={{
          position:"relative", width:36, height:36, borderRadius:10, cursor:"pointer",
          background:t.surface, border:`1px solid ${t.border}`, color: unread ? t.primary : t.muted,
          display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0,
        }}>
        <Icon name="bell" size={18}/>
        {unread > 0 && (
          <span style={{
            position:"absolute", top:-5, right:-5, minWidth:18, height:18, padding:"0 5px", borderRadius:9,
            background:"#EF4444", color:"white", fontSize:10, fontWeight:700, lineHeight:"18px", textAlign:"center",
            border:`2px solid ${t.surface}`, boxSizing:"content-box",
          }}>{unread > 9 ? "9+" : unread}</span>
        )}
      </button>

      {open && (
        <Modal t={t} title="Notificações" icon="bell" onClose={() => setOpen(false)}
          footer={<>
            {items.length > 0 && (
              <Button t={t} variant="softDanger" icon="trash" loading={clearing} onClick={clearAll} style={{ marginRight:"auto" }}>Limpar</Button>
            )}
            <Button t={t} variant="secondary" onClick={() => setOpen(false)}>Fechar</Button>
          </>}>
          <PushCard t={t} showToast={showToast}/>
          {items.length === 0 ? (
            <div style={{ padding:"24px 0", textAlign:"center", color:t.muted, fontSize:13 }}>
              Nenhuma notificação por enquanto.<br/>Quando alguém compartilhar dívidas com você, aparece aqui.
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {items.map(n => {
                const fresh = freshIds.has(n.id);
                return (
                  <button key={n.id} onClick={() => { setOpen(false); onOpen?.(n.data); }} className="fos-btn"
                    style={{
                      display:"flex", gap:12, alignItems:"flex-start", textAlign:"left", width:"100%",
                      padding:"12px 14px", borderRadius:12, cursor:"pointer", fontFamily:"inherit",
                      background: fresh ? t.primaryDim : t.surface,
                      border:`1px solid ${fresh ? t.primary + "55" : t.border}`,
                    }}>
                    <span style={{ width:32, height:32, borderRadius:"50%", background:"rgba(14,165,233,0.12)", color:"#0EA5E9", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                      <Icon name="users" size={16}/>
                    </span>
                    <span style={{ minWidth:0, flex:1 }}>
                      <span style={{ display:"block", fontSize:13, fontWeight:600, color:t.text, lineHeight:1.4, overflowWrap:"anywhere" }}>{n.title}</span>
                      {n.body && <span style={{ display:"block", fontSize:12, color:t.muted, marginTop:3, lineHeight:1.45 }}>{n.body}</span>}
                      <span style={{ display:"flex", alignItems:"center", gap:6, fontSize:11, color:t.muted, marginTop:5 }}>
                        {ago(n.created_at)}{fresh && <b style={{ color:t.primary }}>· nova</b>}
                        <span style={{ marginLeft:"auto", color:t.primary, fontWeight:600, display:"flex", alignItems:"center", gap:2 }}>
                          {n.data?.debt_id ? "Abrir dívida" : "Ver dívidas"}<Icon name="chevronRight" size={13}/>
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
