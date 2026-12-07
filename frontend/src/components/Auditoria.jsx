import { useState, useEffect } from "react";
import { api } from "../lib/api.js";
import { SectionTitle } from "./shared/SectionTitle.jsx";
import { Icon } from "./ui/Icon.jsx";
import { Button } from "./ui/Button.jsx";

const ACTION_CFG = {
  CRIAR:        { icon:"plusCircle", color:"#10B981", bg:"rgba(16,185,129,0.12)",  label:"Criado"        },
  EDITAR:       { icon:"edit",       color:"#6366F1", bg:"rgba(99,102,241,0.12)",  label:"Editado"       },
  PAGAR:        { icon:"money",      color:"#10B981", bg:"rgba(16,185,129,0.12)",  label:"Pagamento"     },
  EXCLUIR:      { icon:"trash",      color:"#EF4444", bg:"rgba(239,68,68,0.12)",   label:"Excluído"      },
  COMPARTILHAR: { icon:"users",      color:"#0EA5E9", bg:"rgba(14,165,233,0.12)",  label:"Compartilhado" },
  SALARIO:      { icon:"wallet",     color:"#F59E0B", bg:"rgba(245,158,11,0.12)",  label:"Salário"       },
  RESERVA:      { icon:"bank",       color:"#8B5CF6", bg:"rgba(139,92,246,0.12)",  label:"Reserva"       },
};

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit" });
}

const PAGE_SIZE = 15;

export function Auditoria({ t }) {
  const [logs,    setLogs]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [filter,  setFilter]  = useState("TODOS");
  const [page,    setPage]    = useState(1);

  const load = () => {
    setLoading(true); setError(null);
    api.getAudit(200)
      .then(setLogs)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  useEffect(() => { setPage(1); }, [filter]);

  const filters = ["TODOS",...Object.keys(ACTION_CFG)];
  const visible = filter === "TODOS" ? logs : logs.filter(l => l.action === filter);
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageItems  = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const counts = {};
  logs.forEach(l => { counts[l.action] = (counts[l.action] || 0) + 1; });

  return (
    <div>
      <SectionTitle title="Auditoria" sub="Histórico completo de todas as alterações" t={t} />

      {/* Filtros por tipo, com contagem */}
      <div className="chips-scroll" role="tablist" aria-label="Filtrar por tipo de ação" style={{ display:"flex", gap:8, marginBottom:18, flexWrap:"wrap" }}>
        {filters.map(f => {
          const cfg = ACTION_CFG[f];
          const on  = filter === f;
          const c   = cfg?.color ?? t.primary;
          return (
            <button key={f} role="tab" aria-selected={on} onClick={() => setFilter(f)} className="fos-btn" style={{
              display:"inline-flex", alignItems:"center", gap:7,
              padding:"8px 14px", borderRadius:20, border:`1px solid ${on ? c : t.border}`,
              background: on ? `${c}1F` : t.card, color: on ? c : t.muted,
              fontSize:12, fontWeight: on ? 700 : 500, cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap",
            }}>
              {cfg ? <Icon name={cfg.icon} size={15}/> : <Icon name="list" size={15}/>}
              {cfg ? cfg.label : "Todos"}
              <span style={{ fontSize:11, fontWeight:700, padding:"1px 7px", borderRadius:10, background: on ? `${c}26` : t.surface, color: on ? c : t.muted }}>
                {cfg ? (counts[f] || 0) : logs.length}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:16, overflow:"hidden" }}>
        {loading && (
          <div style={{ padding:"8px 20px" }} aria-busy="true">
            {[0,1,2,3].map(i => (
              <div key={i} className="skeleton" style={{ display:"flex", gap:14, padding:"12px 0", alignItems:"center" }}>
                <div style={{ width:36, height:36, borderRadius:"50%", background:t.surface }}/>
                <div style={{ flex:1 }}>
                  <div style={{ height:12, width:"70%", borderRadius:6, background:t.surface, marginBottom:8 }}/>
                  <div style={{ height:10, width:"35%", borderRadius:6, background:t.surface }}/>
                </div>
              </div>
            ))}
          </div>
        )}
        {error && (
          <div style={{ padding:"36px 20px", textAlign:"center" }}>
            <div style={{ color:"#EF4444", display:"flex", justifyContent:"center", marginBottom:10 }}><Icon name="alert" size={26}/></div>
            <div style={{ fontSize:14, fontWeight:600, color:t.text, marginBottom:4 }}>Não foi possível carregar o histórico</div>
            <div style={{ fontSize:12, color:t.muted, marginBottom:14 }}>{error}</div>
            <Button t={t} variant="secondary" icon="refresh" onClick={load}>Tentar novamente</Button>
          </div>
        )}
        {!loading && !error && visible.length === 0 && (
          <div style={{ padding:"40px 20px", textAlign:"center", color:t.muted, fontSize:13 }}>
            <div style={{ display:"flex", justifyContent:"center", marginBottom:10 }}><Icon name="audit" size={26}/></div>
            {filter === "TODOS" ? "Nenhuma atividade registrada ainda." : "Nenhuma atividade deste tipo."}
          </div>
        )}
        {!loading && !error && pageItems.map((log, i) => {
          const cfg = ACTION_CFG[log.action] || { icon:"info", color:t.muted, bg:t.surface, label:log.action };
          return (
            <div key={log.id} style={{
              display:"flex", gap:14, padding:"14px 20px",
              borderBottom: i < pageItems.length - 1 ? `1px solid ${t.border}` : "none",
              alignItems:"flex-start",
            }}>
              <div style={{
                width:36, height:36, borderRadius:"50%", background:cfg.bg, color:cfg.color,
                display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0,
              }}>
                <Icon name={cfg.icon} size={17}/>
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:8 }}>
                  <div style={{ fontSize:13, color:t.text, fontWeight:500, lineHeight:1.4, minWidth:0, overflowWrap:"anywhere" }}>{log.description}</div>
                  <span style={{
                    fontSize:10, padding:"2px 8px", borderRadius:20,
                    background:cfg.bg, color:cfg.color, fontWeight:600,
                    whiteSpace:"nowrap", flexShrink:0,
                  }}>{cfg.label}</span>
                </div>
                <div style={{ fontSize:11, color:t.muted, marginTop:3, overflowWrap:"anywhere" }}>
                  {fmtDate(log.created_at)}
                  {log.actor_email && (
                    <> · por <span style={{ color: log.by_me ? t.muted : "#0EA5E9", fontWeight: log.by_me ? 400 : 600 }}>
                      {log.by_me ? "você" : log.actor_email}
                    </span></>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!loading && !error && visible.length > 0 && (
        <div style={{ display:"flex", justifyContent:"center", alignItems:"center", gap:10, marginTop:16 }}>
          <Button t={t} size="sm" variant="secondary" icon="chevronLeft" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Anterior</Button>
          <span style={{ fontSize:12, color:t.muted }}>Página {page} de {totalPages}</span>
          <Button t={t} size="sm" variant="secondary" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
            Próxima <Icon name="chevronRight" size={14}/>
          </Button>
        </div>
      )}
    </div>
  );
}
