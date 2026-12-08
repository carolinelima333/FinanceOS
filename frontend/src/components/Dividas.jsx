import { useState, useEffect, useRef } from "react";
import { api } from "../lib/api.js";
import { STATUS_CFG, fmt, fmtK, PIE_COLORS } from "../constants.js";
import { Badge }        from "./shared/Badge.jsx";
import { PaymentHistory } from "./shared/PaymentHistory.jsx";
import { AddDebtModal } from "./modals/AddDebtModal.jsx";
import { PayModal }     from "./modals/PayModal.jsx";
import { ShareModal }   from "./modals/ShareModal.jsx";
import { Button, IconButton } from "./ui/Button.jsx";
import { Icon }         from "./ui/Icon.jsx";
import { useConfirm }   from "./ui/Confirm.jsx";

const PAGE_SIZE = 5;

export function Dividas({ debts, setDebts, t, showToast, focus }) {
  const [filter,      setFilter]      = useState("all");
  const [filterFor,   setFilterFor]   = useState("all");
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterYear,  setFilterYear]  = useState("all");
  const [search,      setSearch]      = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [paying,  setPaying]  = useState(null);
  const [sharing, setSharing] = useState(null);
  const [sharingPerson, setSharingPerson] = useState(null);
  const confirm = useConfirm();
  const [viewMode, setViewMode] = useState("list");

  // Paginação: a página vale só para a combinação de filtros em que foi escolhida;
  // mudou um filtro, a busca ou a visualização → volta para a página 1
  const pageKeyOf = (f, ff, fm, fy, s, vm) => [f, ff, fm, fy, s, vm].join("|");
  const pageKey = pageKeyOf(filter, filterFor, filterMonth, filterYear, search, viewMode);
  const [pageState, setPageState] = useState({ key: pageKey, n: 1 });
  const page = pageState.key === pageKey ? pageState.n : 1;
  const goToPage = (n) => {
    setPageState({ key: pageKey, n });
    window.scrollTo({ top:0, behavior:"smooth" });
  };

  // Veio de uma notificação: mostra a dívida compartilhada (rola até ela e destaca)
  // ou filtra pelas dívidas da pessoa compartilhada
  const [highlight, setHighlight] = useState(null);
  const handled = useRef(null);
  useEffect(() => {
    if (!focus || handled.current === focus.key) return;
    const clearFilters = () => { setFilter("all"); setFilterMonth("all"); setFilterYear("all"); setSearch(""); setViewMode("list"); };
    if (focus.person) {
      if (!debts.some(d => d.for_ === focus.person)) return; // espera as dívidas chegarem
      handled.current = focus.key;
      clearFilters();
      setFilterFor(focus.person);
      window.scrollTo({ top:0, behavior:"smooth" });
      return;
    }
    const d = debts.find(x => x.id === focus.debtId);
    if (!d) return; // espera as dívidas recarregarem (a compartilhada pode ser nova)
    handled.current = focus.key;
    if (d.status === "paid") { showToast(`"${d.creditor}" já foi quitada — está no Arquivo.`); return; }
    clearFilters();
    setFilterFor("all");
    // Abre a página em que a dívida aparece com os filtros limpos
    const idx = debts.filter(x => x.status !== "paid").findIndex(x => x.id === d.id);
    setPageState({ key: pageKeyOf("all", "all", "all", "all", "", "list"), n: Math.floor(Math.max(idx, 0) / PAGE_SIZE) + 1 });
    setHighlight(d.id);
    setTimeout(() => document.getElementById(`debt-${d.id}`)?.scrollIntoView({ behavior:"smooth", block:"center" }), 80);
    setTimeout(() => setHighlight(h => (h === d.id ? null : h)), 6000);
  }, [focus, debts]);

  // Avisa se a dívida da notificação não existe mais (foi excluída ou o compartilhamento removido)
  useEffect(() => {
    if (!focus?.debtId) return;
    const timer = setTimeout(() => {
      if (handled.current !== focus.key) { handled.current = focus.key; showToast("Essa dívida não está mais disponível para você.", "error"); }
    }, 5000);
    return () => clearTimeout(timer);
  }, [focus]);

  const updateStatus = async (id, status) => {
    if (status === "paid") {
      const d = debts.find(x => x.id === id);
      const ok = await confirm({
        title: "Marcar como quitada?",
        message: `"${d?.creditor}" sai da lista e vai para o Arquivo. As ${d?.rem ?? 0} parcelas restantes não serão registradas como pagas. Para registrar uma parcela, use "Pagar parcela".`,
        confirmLabel: "Quitar dívida", icon: "checkCircle",
      });
      if (!ok) return;
    }
    try {
      const updated = await api.updateDebt(id, { status });
      setDebts(p => p.map(d => d.id === id ? { ...d, ...updated } : d));
      if (status === "paid") showToast("Dívida quitada e movida para o Arquivo.");
      else showToast(`Status: ${STATUS_CFG[status]?.label}`);
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  const payInstallment = async (debt) => {
    if (debt.rem <= 0) return;
    try {
      const { debt: updated, payment } = await api.payInstallment(debt.id);
      setDebts(p => p.map(d => d.id === debt.id ? { ...d, ...updated } : d));
      const when = new Date(payment.paid_at).toLocaleString("pt-BR", { day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit" });
      if (updated.status === "paid") showToast(`🎉 ${debt.creditor} QUITADA em ${when}! Movida para o Arquivo.`);
      else showToast(`✓ ${payment.installment_number}ª/${debt.ti || (debt.rem + debt.paid)} paga em ${when}! ${updated.rem} restantes`);
      setPaying(null);
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  // Depois de criar (ou mudar o "Para quem" de) uma dívida minha:
  // - pessoa já compartilhada → a dívida já foi compartilhada sozinha; só avisa
  // - outras dívidas da pessoa compartilhadas uma a uma → pergunta se compartilha esta (ou todas)
  const offerShare = async (debt, verb) => {
    const person = debt.for_;
    if (!person || debt.is_owner === false) return showToast(`✓ Dívida ${verb}!`);
    if (debt.shared_with?.length) {
      return showToast(`✓ Dívida ${verb} e compartilhada automaticamente com ${debt.shared_with.join(", ")}`);
    }
    const emails = [...new Set(debts
      .filter(d => d.id !== debt.id && d.is_owner !== false && d.for_ === person)
      .flatMap(d => d.shared_with ?? []))];
    showToast(`✓ Dívida ${verb}!`);
    if (!emails.length) return;

    const answer = await confirm({
      title: "Compartilhar esta dívida?",
      icon: "users",
      message: <>Você já compartilhou dívidas de <b>{person}</b> com <b style={{ color:"#0EA5E9", overflowWrap:"anywhere" }}>{emails.join(", ")}</b>.
        <br/><br/>Compartilhar <b>só esta</b> dívida, ou <b>todas as de {person}</b> — incluindo as que você adicionar no futuro, sem perguntar de novo?</>,
      cancelLabel: "Agora não", confirmLabel: "Só esta", extraLabel: `Todas de ${person}`, extraIcon: "users",
    });
    if (!answer) return;
    try {
      if (answer === "extra") {
        for (const email of emails) {
          try { await api.sharePerson(person, email); }
          catch (e) { if (!/já estão compartilhadas/.test(e.message)) throw e; }
        }
        setDebts(p => p.map(d => d.is_owner !== false && d.for_ === person
          ? { ...d, shared_with: [...new Set([...(d.shared_with ?? []), ...emails])] } : d));
        showToast(`✓ Todas as dívidas de ${person} compartilhadas com ${emails.join(", ")} — as próximas também`);
      } else {
        for (const email of emails) await api.shareDebt(debt.id, email);
        setDebts(p => p.map(d => d.id === debt.id ? { ...d, shared_with: emails } : d));
        showToast(`✓ Dívida compartilhada com ${emails.join(", ")}`);
      }
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  const addDebt = async (data) => {
    try {
      const created = await api.createDebt(data);
      setDebts(p => [...p, created]);
      setShowAdd(false);
      offerShare(created, "adicionada");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  const saveEdit = async (data) => {
    try {
      const before = editing;
      const updated = await api.updateDebt(editing.id, data);
      setDebts(p => p.map(d => d.id === editing.id ? { ...d, ...updated } : d));
      setEditing(null);
      // Mudou o "Para quem": a pessoa nova pode estar compartilhada
      if (updated.for_ !== before.for_) offerShare({ ...before, ...updated }, "atualizada");
      else showToast("✓ Atualizada!");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  const del = async (id, name) => {
    const ok = await confirm({
      title: "Excluir dívida?",
      message: `"${name}" e o histórico de pagamentos dela serão apagados. Essa ação não pode ser desfeita.`,
      confirmLabel: "Excluir", danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteDebt(id);
      setDebts(p => p.filter(d => d.id !== id));
      showToast("Excluída", "info");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  // Atualiza a lista com quem cada dívida está compartilhada
  const reloadDebts = async () => {
    try { setDebts(await api.getDebts()); } catch { /* mantém a lista atual */ }
  };

  // Só o dono pode compartilhar todas as dívidas de uma pessoa
  const ownsPerson = (name) => debts.some(d => d.is_owner !== false && d.for_ === name);

  const forOptions = ["all", ...Array.from(new Set(debts.map(d => d.for_).filter(Boolean)))];

  // Gera lista de anos disponíveis (do ano mais antigo até o ano mais futuro das dívidas)
  const now = new Date();
  const yearSet = new Set([now.getFullYear()]);
  debts.forEach(d => {
    if (d.created_at) yearSet.add(new Date(d.created_at).getFullYear());
    if (d.created_at && d.ti) {
      const end = new Date(d.created_at);
      end.setMonth(end.getMonth() + Number(d.ti));
      yearSet.add(end.getFullYear());
    }
  });
  const yearOptions = Array.from(yearSet).sort((a, b) => a - b);

  const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

  // Verifica se a dívida está ativa no mês/ano selecionado
  const activeInPeriod = (d, year, month) => {
    if (!d.created_at) return true;
    const created  = new Date(d.created_at);
    const start    = new Date(created.getFullYear(), created.getMonth(), 1);
    const ti       = Number(d.ti) || (Number(d.paid) + Number(d.rem));
    const end      = new Date(created.getFullYear(), created.getMonth() + (ti > 0 ? ti - 1 : 0), 1);
    const target   = new Date(year, month - 1, 1);
    return target >= start && target <= end;
  };

  const filtered = debts.filter(d => {
    if (d.status === "paid") return false;
    if (filter === "active"      && !["active","urgent"].includes(d.status)) return false;
    if (filter === "overdue"     && !["overdue","urgent"].includes(d.status)) return false;
    if (filter === "negotiating" && d.status !== "negotiating") return false;
    if (filterFor !== "all"      && d.for_ !== filterFor) return false;
    if (filterYear !== "all" && filterMonth !== "all" && !activeInPeriod(d, Number(filterYear), Number(filterMonth))) return false;
    if (filterYear !== "all" && filterMonth === "all") {
      const y = new Date(d.created_at || Date.now()).getFullYear();
      const endY = (() => { const e = new Date(d.created_at || Date.now()); e.setMonth(e.getMonth() + (Number(d.ti)||0)); return e.getFullYear(); })();
      if (y > Number(filterYear) || endY < Number(filterYear)) return false;
    }
    const q = search.toLowerCase();
    if (q && !d.creditor.toLowerCase().includes(q) && !d.cat.toLowerCase().includes(q)) return false;
    return true;
  });

  const totalVisible = filtered.reduce((s,d) => s + d.total, 0);

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages); // evita página vazia após quitar/excluir
  const pageItems   = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div>
      {(showAdd || editing) && (
        <AddDebtModal t={t}
          onSave={editing ? saveEdit : addDebt}
          onClose={() => { setShowAdd(false); setEditing(null); }}
          editing={editing}
        />
      )}
      {paying && (
        <PayModal debt={paying} t={t}
          onPay={() => payInstallment(paying)}
          onClose={() => setPaying(null)}
        />
      )}
      {sharing && (
        <ShareModal debt={sharing} t={t} showToast={showToast}
          onClose={() => setSharing(null)}
          onChanged={reloadDebts}
          onLeft={() => { setSharing(null); reloadDebts(); }}
        />
      )}
      {sharingPerson && (
        <ShareModal person={sharingPerson} t={t} showToast={showToast}
          personCount={debts.filter(d => d.is_owner !== false && d.for_ === sharingPerson).length}
          onClose={() => setSharingPerson(null)}
          onChanged={reloadDebts}
        />
      )}

      <div className="page-head" style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6, flexWrap:"wrap", gap:10 }}>
        <div>
          <h2 style={{ fontSize:22, fontWeight:700, color:t.text, margin:0 }}>Gestão de Dívidas</h2>
          <p style={{ fontSize:13, color:t.muted, margin:"4px 0 0" }}>{filtered.length} dívidas · Total em aberto: {fmt(totalVisible)}</p>
        </div>
        <div style={{ display:"flex", gap:10, alignItems:"center" }}>
          <div style={{ display:"flex", background:t.surface, borderRadius:10, padding:3, border:`1px solid ${t.border}` }}>
            <button onClick={() => setViewMode("list")} title="Visualização em lista" style={{
              padding:"7px 14px", borderRadius:8, border:"none", cursor:"pointer",
              fontSize:13, fontWeight: viewMode==="list" ? 700 : 400,
              background: viewMode==="list" ? t.primary : "transparent",
              color: viewMode==="list" ? "white" : t.muted,
              fontFamily:"inherit", display:"flex", alignItems:"center", gap:5,
            }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="0" y="1" width="14" height="2" rx="1"/><rect x="0" y="6" width="14" height="2" rx="1"/><rect x="0" y="11" width="14" height="2" rx="1"/></svg>
              Lista
            </button>
            <button onClick={() => setViewMode("group")} title="Visualização por pessoa" style={{
              padding:"7px 14px", borderRadius:8, border:"none", cursor:"pointer",
              fontSize:13, fontWeight: viewMode==="group" ? 700 : 400,
              background: viewMode==="group" ? t.primary : "transparent",
              color: viewMode==="group" ? "white" : t.muted,
              fontFamily:"inherit", display:"flex", alignItems:"center", gap:5,
            }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="0" y="0" width="6" height="6" rx="1.5"/><rect x="8" y="0" width="6" height="6" rx="1.5"/><rect x="0" y="8" width="6" height="6" rx="1.5"/><rect x="8" y="8" width="6" height="6" rx="1.5"/></svg>
              Por pessoa
            </button>
          </div>
          <Button t={t} variant="primary" icon="plus" onClick={() => setShowAdd(true)} aria-label="Adicionar dívida"><span className="lbl-full">Adicionar dívida</span><span className="lbl-short">Nova</span></Button>
        </div>
      </div>

      <div className="filter-bar" style={{ display:"flex", gap:10, alignItems:"center", margin:"18px 0 10px", flexWrap:"wrap" }}>
        <div style={{ display:"flex", background:t.surface, borderRadius:10, padding:3, border:`1px solid ${t.border}` }}>
          {[{id:"all",l:"Todas"},{id:"active",l:"Em aberto"},{id:"overdue",l:"Em atraso"},{id:"negotiating",l:"Negociando"}].map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)} style={{
              padding:"7px 14px", borderRadius:8, border:"none", cursor:"pointer",
              fontSize:12, fontWeight: filter===f.id ? 600 : 400,
              background: filter===f.id ? t.primary : "transparent",
              color: filter===f.id ? "white" : t.muted,
              fontFamily:"inherit",
            }}>{f.l}</button>
          ))}
        </div>

        <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={{
          padding:"9px 12px", borderRadius:10, border:`1px solid ${filterMonth !== "all" ? t.primary : t.border}`,
          background: filterMonth !== "all" ? t.primaryDim : t.surface,
          color: filterMonth !== "all" ? t.primary : t.muted,
          fontSize:12, outline:"none", fontFamily:"inherit", cursor:"pointer",
          fontWeight: filterMonth !== "all" ? 600 : 400,
        }}>
          <option value="all">Mês</option>
          {MONTHS.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
        </select>

        <select value={filterYear} onChange={e => setFilterYear(e.target.value)} style={{
          padding:"9px 12px", borderRadius:10, border:`1px solid ${filterYear !== "all" ? t.primary : t.border}`,
          background: filterYear !== "all" ? t.primaryDim : t.surface,
          color: filterYear !== "all" ? t.primary : t.muted,
          fontSize:12, outline:"none", fontFamily:"inherit", cursor:"pointer",
          fontWeight: filterYear !== "all" ? 600 : 400,
        }}>
          <option value="all">Ano</option>
          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select>

        {(filterMonth !== "all" || filterYear !== "all") && (
          <button onClick={() => { setFilterMonth("all"); setFilterYear("all"); }} style={{
            padding:"9px 12px", borderRadius:10, border:`1px solid ${t.border}`,
            background:"transparent", color:t.muted, fontSize:12, cursor:"pointer", fontFamily:"inherit",
          }}>✕ Limpar</button>
        )}

        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍  Buscar credor ou categoria..."
          style={{ flex:1, padding:"9px 16px", borderRadius:10, border:`1px solid ${t.border}`, background:t.surface, color:t.text, fontSize:13, outline:"none", minWidth:180, fontFamily:"inherit" }}
        />
      </div>

      {forOptions.length > 2 && (
        <div className="chips-scroll" style={{ display:"flex", gap:8, alignItems:"center", marginBottom:18, flexWrap:"wrap" }}>
          <span style={{ fontSize:11, color:t.muted, fontWeight:500, flexShrink:0 }}>Para quem:</span>
          {forOptions.map(f => {
            const active = f === "all"
              ? debts.filter(d => d.status !== "paid")
              : debts.filter(d => d.for_ === f && d.status !== "paid");
            const total = active.reduce((s, d) => s + (d.monthly || 0), 0);
            const isActive = filterFor === f;
            return (
              <button key={f} onClick={() => setFilterFor(f)} style={{
                padding:"6px 14px 7px", borderRadius:10,
                border:`1px solid ${isActive ? t.primary : t.border}`,
                background: isActive ? t.primaryDim : t.surface,
                color: isActive ? t.primary : t.muted,
                cursor:"pointer", fontFamily:"inherit",
                textAlign:"left", lineHeight:1.3,
              }}>
                <div style={{ fontSize:12, fontWeight: isActive ? 700 : 500 }}>
                  {f === "all" ? "Todos" : f}
                </div>
                <div style={{ fontSize:11, color: isActive ? t.primary : t.muted, fontWeight:600 }}>
                  {fmt(total)}<span style={{ fontSize:10, fontWeight:400 }}>/mês</span>
                </div>
              </button>
            );
          })}
          {filterFor !== "all" && ownsPerson(filterFor) && (
            <button onClick={() => setSharingPerson(filterFor)} style={{
              padding:"9px 14px", borderRadius:10, border:"none", cursor:"pointer",
              background:"rgba(14,165,233,0.12)", color:"#0EA5E9",
              fontSize:12, fontWeight:700, fontFamily:"inherit", whiteSpace:"nowrap",
            }}><span style={{ display:"inline-flex", alignItems:"center", gap:6 }}><Icon name="users" size={15}/>Compartilhar todas de {filterFor}</span></button>
          )}
        </div>
      )}

      {/* ── LISTA ── */}
      {viewMode === "list" && (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {pageItems.map(d => <DebtRow key={d.id} d={d} t={t} highlight={highlight === d.id} setEditing={setEditing} setPaying={setPaying} setSharing={setSharing} updateStatus={updateStatus} del={del}/>)}
          {filtered.length === 0 && <EmptyState t={t} onAdd={() => setShowAdd(true)}/>}
        </div>
      )}

      {/* ── CARDS POR PESSOA ── */}
      {viewMode === "group" && (
        <GroupedView filtered={filtered} pageItems={pageItems} t={t} setEditing={setEditing} setPaying={setPaying} setSharing={setSharing} updateStatus={updateStatus} del={del} onAdd={() => setShowAdd(true)} onSharePerson={setSharingPerson} ownsPerson={ownsPerson}/>
      )}

      {filtered.length > PAGE_SIZE && (
        <div style={{ display:"flex", justifyContent:"center", alignItems:"center", gap:10, marginTop:16 }}>
          <Button t={t} size="sm" variant="secondary" icon="chevronLeft" onClick={() => goToPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>Anterior</Button>
          <span style={{ fontSize:12, color:t.muted }}>Página {currentPage} de {totalPages}</span>
          <Button t={t} size="sm" variant="secondary" onClick={() => goToPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}>
            Próxima <Icon name="chevronRight" size={14}/>
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Sub-componente: linha da listagem tradicional
───────────────────────────────────────────────────────────────*/
function DebtRow({ d, t, highlight, setEditing, setPaying, setSharing, updateStatus, del }) {
  const instTotal = d.ti || (d.paid + d.rem);
  const pctPaid   = instTotal > 0 ? Math.round(d.paid / instTotal * 100) : 0;
  const canPay    = d.rem > 0 && d.monthly > 0;
  const bColor    = ["overdue","urgent"].includes(d.status) ? "#EF4444"
                  : d.status === "negotiating" ? "#F59E0B"
                  : "#6366F1";
  return (
    <div id={`debt-${d.id}`} style={{
      background:t.card, border:`1px solid ${highlight ? "#0EA5E9" : t.border}`, borderRadius:14, padding:"16px 20px", borderLeft:`3px solid ${bColor}`,
      boxShadow: highlight ? "0 0 0 3px rgba(14,165,233,0.35)" : "none", transition:"box-shadow .4s, border-color .4s",
      scrollMarginTop: 80, scrollMarginBottom: 90,
    }}>
      <div className="row-card-grid" style={{ display:"grid", gridTemplateColumns:"1fr auto", gap:16, alignItems:"start" }}>
        <div>
          <div style={{ display:"flex", alignItems:"center", gap:7, marginBottom:6, flexWrap:"wrap" }}>
            <span style={{ fontSize:14, fontWeight:700, color:t.text }}>{d.creditor}</span>
            <Badge status={d.status}/>
            <span style={{ fontSize:11, padding:"2px 8px", borderRadius:20, background:t.primaryDim, color:t.primary, fontWeight:600 }}>{d.for_}</span>
            {d.rem===1 && <span style={{ fontSize:11, padding:"2px 8px", borderRadius:20, background:"rgba(16,185,129,0.12)", color:"#10B981", fontWeight:700 }}>Última! 🎉</span>}
            <SharedTag d={d}/>
          </div>
          <div style={{ fontSize:11, color:t.muted, marginBottom:10 }}>
            {d.cat}{d.due?` · Vence dia ${d.due}`:""}{d.note?` · ${d.note}`:""}
          </div>
          <SharedInfo d={d} t={t}/>
          <div style={{ marginBottom:12 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:5 }}>
              <span style={{ fontSize:11, color:t.muted, fontWeight:500 }}>
                {d.paid} de {instTotal} parcelas pagas
                {d.rem > 0 && <span style={{ color:"#F59E0B", marginLeft:8 }}>· {d.rem} restantes</span>}
              </span>
              <span style={{ fontSize:12, fontWeight:700, color:pctPaid>70?"#10B981":pctPaid>30?"#F59E0B":t.muted }}>{pctPaid}%</span>
            </div>
            <div style={{ height:8, background:t.border, borderRadius:99, overflow:"hidden" }}>
              <div style={{ height:"100%", width:pctPaid+"%", background:pctPaid>70?"#10B981":pctPaid>30?"#F59E0B":"#6366F1", borderRadius:99, transition:"width 0.5s ease" }}/>
            </div>
          </div>
          <div style={{ display:"flex", gap:20, flexWrap:"wrap" }}>
            {d.monthly > 0 && <div><div style={{ fontSize:10, color:t.muted }}>Parcela mensal</div><div style={{ fontSize:16, fontWeight:700, color:t.text }}>{fmt(d.monthly)}</div></div>}
            <div><div style={{ fontSize:10, color:t.muted }}>Total restante</div><div style={{ fontSize:16, fontWeight:700, color:"#EF4444" }}>{fmt(d.total)}</div></div>
            {d.paid > 0 && d.monthly > 0 && <div><div style={{ fontSize:10, color:t.muted }}>Já quitado</div><div style={{ fontSize:16, fontWeight:700, color:"#10B981" }}>{fmt(d.paid * d.monthly)}</div></div>}
          </div>
        </div>
        <div className="debt-actions" style={{ display:"flex", flexDirection:"column", gap:7, alignItems:"flex-end", flexShrink:0 }}>
          {canPay && (
            <Button t={t} variant="success" icon="money" onClick={() => setPaying(d)}>Pagar parcela</Button>
          )}
          <div style={{ display:"flex", gap:6, flexWrap:"wrap", justifyContent:"flex-end" }}>
            <Button t={t} size="sm" variant="secondary" icon="edit" onClick={() => setEditing(d)}>Editar</Button>
            <Button t={t} size="sm" variant="softInfo" icon="users" onClick={() => setSharing(d)}>Compartilhar</Button>
            <Button t={t} size="sm" variant="softWarning" icon="handshake" onClick={() => updateStatus(d.id,"negotiating")}>Negociar</Button>
            <Button t={t} size="sm" variant="softSuccess" icon="check" onClick={() => updateStatus(d.id,"paid")}>Quitar</Button>
            {d.is_owner !== false && <IconButton t={t} size={30} variant="softDanger" icon="trash" label={`Excluir ${d.creditor}`} onClick={() => del(d.id, d.creditor)}/>}
          </div>
        </div>
      </div>
      {d.paid > 0 && (
        <div style={{ marginTop:12 }}>
          <PaymentHistory debtId={d.id} t={t} />
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Sub-componente: estado vazio
───────────────────────────────────────────────────────────────*/
function EmptyState({ t, onAdd }) {
  return (
    <div style={{ padding:"44px 24px", textAlign:"center", color:t.muted, fontSize:14, background:t.card, border:`1px dashed ${t.border}`, borderRadius:16 }}>
      <div style={{ width:52, height:52, margin:"0 auto 12px", borderRadius:14, background:t.primaryDim, color:t.primary, display:"flex", alignItems:"center", justifyContent:"center" }}>
        <Icon name="search" size={24}/>
      </div>
      <div style={{ fontSize:15, fontWeight:600, color:t.text, marginBottom:4 }}>Nenhuma dívida encontrada</div>
      <div style={{ marginBottom:16 }}>Ajuste os filtros ou cadastre uma nova dívida.</div>
      <Button t={t} variant="primary" icon="plus" onClick={onAdd}>Adicionar dívida</Button>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Sub-componente: visualização agrupada por pessoa
───────────────────────────────────────────────────────────────*/
const GROUP_COLORS = ["#6366F1","#10B981","#F59E0B","#0EA5E9","#EC4899","#8B5CF6","#EF4444"];

function GroupedView({ filtered, pageItems, t, setEditing, setPaying, setSharing, updateStatus, del, onAdd, onSharePerson, ownsPerson }) {
  if (filtered.length === 0) return <EmptyState t={t} onAdd={onAdd}/>;

  // Agrupa dívidas por titular (for_), mantendo a ordem de primeira aparição.
  // Totais e cor de cada pessoa usam o conjunto completo; só os cards da página atual aparecem.
  const onPage = new Set(pageItems.map(d => d.id));
  const order = [];
  const map = {};
  filtered.forEach(d => {
    const key = d.for_ || "Sem titular";
    if (!map[key]) { map[key] = []; order.push(key); }
    map[key].push(d);
  });

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:28 }}>
      {order.map((person, gi) => {
        const all        = map[person];
        const items      = all.filter(d => onPage.has(d.id));
        if (items.length === 0) return null;
        const accent     = GROUP_COLORS[gi % GROUP_COLORS.length];
        const monthlySum = all.reduce((s,d) => s + (d.monthly||0), 0);
        const totalSum   = all.reduce((s,d) => s + (d.total||0), 0);

        return (
          <div key={person}>
            {/* Cabeçalho do grupo */}
            <div style={{
              display:"flex", alignItems:"center", justifyContent:"space-between",
              flexWrap:"wrap", gap:10, marginBottom:14,
              padding:"14px 20px", borderRadius:14,
              background:`${accent}14`,
              border:`1px solid ${accent}30`,
            }}>
              <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                <div style={{
                  width:38, height:38, borderRadius:"50%",
                  background:`${accent}22`, border:`2px solid ${accent}`,
                  display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:16, fontWeight:800, color:accent,
                }}>
                  {person.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize:16, fontWeight:700, color:t.text }}>{person}</div>
                  <div style={{ fontSize:12, color:t.muted, marginTop:2 }}>
                    {all.length} dívida{all.length!==1?"s":""}
                  </div>
                </div>
              </div>
              <div style={{ display:"flex", gap:24, alignItems:"center", flexWrap:"wrap" }}>
                {ownsPerson(person) && (
                  <button onClick={() => onSharePerson(person)} title={`Compartilhar todas as dívidas de ${person}`} style={{
                    padding:"8px 12px", borderRadius:9, border:"none", cursor:"pointer",
                    background:"rgba(14,165,233,0.12)", color:"#0EA5E9",
                    fontSize:12, fontWeight:700, fontFamily:"inherit", whiteSpace:"nowrap",
                  }}><span style={{ display:"inline-flex", alignItems:"center", gap:6 }}><Icon name="users" size={15}/>Compartilhar todas</span></button>
                )}
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:10, color:t.muted, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Parcela mensal</div>
                  <div style={{ fontSize:18, fontWeight:800, color:accent }}>{fmt(monthlySum)}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:10, color:t.muted, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Total em aberto</div>
                  <div style={{ fontSize:18, fontWeight:800, color:"#EF4444" }}>{fmt(totalSum)}</div>
                </div>
              </div>
            </div>

            {/* Grid de cards de dívida */}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(min(300px, 100%), 1fr))", gap:12 }}>
              {items.map(d => (
                <PersonDebtCard key={d.id} d={d} t={t} accent={accent}
                  setEditing={setEditing} setPaying={setPaying} setSharing={setSharing}
                  updateStatus={updateStatus} del={del}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Sub-componente: card compact dentro do grupo
───────────────────────────────────────────────────────────────*/
function PersonDebtCard({ d, t, accent, setEditing, setPaying, setSharing, updateStatus, del }) {
  const instTotal = d.ti || (d.paid + d.rem);
  const pctPaid   = instTotal > 0 ? Math.round(d.paid / instTotal * 100) : 0;
  const canPay    = d.rem > 0 && d.monthly > 0;
  const barColor  = pctPaid > 70 ? "#10B981" : pctPaid > 30 ? "#F59E0B" : accent;

  return (
    <div style={{
      background:t.card, border:`1px solid ${t.border}`,
      borderRadius:14, padding:"16px", display:"flex", flexDirection:"column", gap:12,
      borderTop:`3px solid ${["overdue","urgent"].includes(d.status) ? "#EF4444" : accent}`,
    }}>
      {/* Topo: nome + badges */}
      <div>
        <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", marginBottom:4 }}>
          <span style={{ fontSize:14, fontWeight:700, color:t.text, flex:1, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
            {d.creditor}
          </span>
          <Badge status={d.status}/>
          {d.rem===1 && <span style={{ fontSize:10, padding:"2px 6px", borderRadius:20, background:"rgba(16,185,129,0.12)", color:"#10B981", fontWeight:700, flexShrink:0 }}>🎉 Última!</span>}
          <SharedTag d={d}/>
        </div>
        <div style={{ fontSize:11, color:t.muted }}>
          {d.cat}{d.due ? ` · Vence dia ${d.due}` : ""}{d.note ? ` · ${d.note}` : ""}
        </div>
        <div style={{ marginTop:6 }}><SharedInfo d={d} t={t}/></div>
      </div>

      {/* Barra de progresso */}
      <div>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
          <span style={{ fontSize:11, color:t.muted }}>
            {d.paid}/{instTotal} parcelas
            {d.rem > 0 && <span style={{ color:"#F59E0B", marginLeft:6 }}>· {d.rem} restantes</span>}
          </span>
          <span style={{ fontSize:11, fontWeight:700, color:barColor }}>{pctPaid}%</span>
        </div>
        <div style={{ height:7, background:t.border, borderRadius:99, overflow:"hidden" }}>
          <div style={{ height:"100%", width:pctPaid+"%", background:barColor, borderRadius:99, transition:"width 0.5s ease" }}/>
        </div>
      </div>

      {/* Valores */}
      <div style={{ display:"flex", gap:12 }}>
        {d.monthly > 0 && (
          <div style={{ flex:1, padding:"8px 10px", borderRadius:9, background:t.surface, border:`1px solid ${t.border}` }}>
            <div style={{ fontSize:9, color:t.muted, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.4px" }}>Parcela</div>
            <div style={{ fontSize:14, fontWeight:700, color:t.text, marginTop:2 }}>{fmt(d.monthly)}</div>
          </div>
        )}
        <div style={{ flex:1, padding:"8px 10px", borderRadius:9, background:"rgba(239,68,68,0.07)", border:"1px solid rgba(239,68,68,0.15)" }}>
          <div style={{ fontSize:9, color:t.muted, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.4px" }}>Restante</div>
          <div style={{ fontSize:14, fontWeight:700, color:"#EF4444", marginTop:2 }}>{fmt(d.total)}</div>
        </div>
      </div>

      {/* Ações */}
      <div className="debt-actions" style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
        {canPay && <Button t={t} size="sm" variant="success" icon="money" onClick={() => setPaying(d)} style={{ flex:1 }}>Pagar</Button>}
        <IconButton t={t} size={32} variant="secondary"   icon="edit"      label="Editar"        onClick={() => setEditing(d)}/>
        <IconButton t={t} size={32} variant="softInfo"    icon="users"     label="Compartilhar"  onClick={() => setSharing(d)}/>
        <IconButton t={t} size={32} variant="softWarning" icon="handshake" label="Negociar"      onClick={() => updateStatus(d.id,"negotiating")}/>
        <IconButton t={t} size={32} variant="softSuccess" icon="check"     label="Quitar"        onClick={() => updateStatus(d.id,"paid")}/>
        {d.is_owner !== false && <IconButton t={t} size={32} variant="softDanger" icon="trash" label={`Excluir ${d.creditor}`} onClick={() => del(d.id, d.creditor)}/>}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Sub-componentes: indicação de compartilhamento
───────────────────────────────────────────────────────────────*/
function SharedTag({ d }) {
  const received = d.is_owner === false;
  const given    = d.shared_with?.length > 0;
  if (!received && !given) return null;
  return (
    <span title={received ? `Compartilhada por ${d.owner_email}` : `Compartilhada com ${d.shared_with.join(", ")}`}
      style={{ fontSize:10, padding:"2px 8px", borderRadius:20, background:"rgba(14,165,233,0.12)", color:"#0EA5E9", fontWeight:700, flexShrink:0 }}>
      <span style={{ display:"inline-flex", alignItems:"center", gap:4 }}><Icon name="users" size={11} stroke={2.4}/>Compartilhada</span>
    </span>
  );
}

const fmtWhen = iso => new Date(iso).toLocaleString("pt-BR", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" });

function SharedInfo({ d, t }) {
  const received = d.is_owner === false;
  const given    = d.shared_with?.length > 0;
  if (!received && !given) return null;
  return (
    <div style={{ fontSize:11, color:t.muted, marginBottom:10, lineHeight:1.5 }}>
      {received ? <>Compartilhada por <b style={{ color:"#0EA5E9" }}>{d.owner_email}</b>{d.shared_person ? ` (todas de ${d.shared_person})` : ""}</>
                : <>Compartilhada com <b style={{ color:"#0EA5E9" }}>{d.shared_with.join(", ")}</b></>}
      {d.updated_by_email && d.updated_at && <> · Última alteração por {d.updated_by_email} em {fmtWhen(d.updated_at)}</>}
    </div>
  );
}
