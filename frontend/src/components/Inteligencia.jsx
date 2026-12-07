import { fmt } from "../constants.js";
import { SectionTitle } from "./shared/SectionTitle.jsx";
import { Icon } from "./ui/Icon.jsx";
import { Button } from "./ui/Button.jsx";

const LEI_URL        = "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14181.htm";
const CONSUMIDOR_URL = "https://www.consumidor.gov.br";
const TONE = { danger:"#EF4444", warning:"#F59E0B", success:"#10B981" };
const TONE_ICON = { danger:"alert", warning:"info", success:"checkCircle" };

export function Inteligencia({ debts, t, salary = 0, onNavigate, onOpenSalary }) {
  const openLink = url => window.open(url, "_blank", "noopener,noreferrer");
  const active        = debts.filter(d => d.status !== "paid");
  const totalM        = active.reduce((s,d) => s + d.monthly, 0);
  const pct           = salary > 0 ? Math.round((totalM / salary) * 100) : (totalM > 0 ? 999 : 0);
  const overdueDebts  = debts.filter(d => ["overdue","urgent"].includes(d.status));
  const overdueTotal  = overdueDebts.reduce((s,d) => s + d.total, 0);
  const nearDone      = active.filter(d => d.rem > 0 && d.rem <= 2);
  const nearDoneM     = nearDone.reduce((s,d) => s + d.monthly, 0);
  const risk          = Math.min(100, Math.round((Math.min(pct, 200) * 0.65) + overdueDebts.length * 18));

  const alerts = [
    ...(overdueDebts.length > 0 ? [{
      type:"danger",
      title:`${overdueDebts.slice(0,2).map(d=>d.creditor).join(", ")}${overdueDebts.length > 2 ? ` e mais ${overdueDebts.length-2}` : ""} — ${fmt(overdueTotal)} em atraso`,
      desc:`${overdueDebts.length} dívida(s) em atraso. Risco de negativação. Renegocie o quanto antes.`,
      cta:"Ver dívidas", action: () => onNavigate?.("dividas"),
    }] : []),
    {
      type: salary === 0 ? "warning" : pct > 100 ? "danger" : pct > 70 ? "warning" : "success",
      title: salary > 0 ? `Comprometimento: ${pct}% da renda` : "Configure seu salário",
      desc: salary > 0
        ? (totalM > salary
            ? `Déficit mensal de ${fmt(totalM - salary)}. Matematicamente impossível sem negociação.`
            : `Comprometimento controlado. Saldo livre: ${fmt(salary - totalM)}/mês.`)
        : "Informe seu salário líquido para uma análise precisa.",
      ...(salary === 0
        ? { cta:"Configurar salário", action: () => onOpenSalary?.() }
        : totalM > salary ? { cta:"Ver dívidas", action: () => onNavigate?.("dividas") } : {}),
    },
    ...(nearDone.length > 0 ? [{
      type:"warning",
      title:`${nearDone.length} dívida(s) com 1-2 parcelas restantes`,
      desc:`${nearDone.slice(0,3).map(d=>d.creditor).join(", ")}${nearDone.length > 3 ? " e mais" : ""}. Liberam ${fmt(nearDoneM)}/mês.`,
    }] : []),
    {
      type:"success",
      title:"Lei 14.181/2021 — Superendividamento",
      desc:"Você tem direito legal de renegociar. Credores são obrigados a negociar de boa-fé.",
      cta:"Ler a lei", external:true, action: () => openLink(LEI_URL),
    },
  ];

  const recs = [
    ...(overdueDebts.length > 0
      ? [{ icon:"phone", title:"Contate os credores em atraso", desc:`${overdueDebts.slice(0,2).map(d=>d.creditor).join(", ")}${overdueDebts.length>2?" e outros":""} com parcelas atrasadas. Solicite renegociação ou parcelamento.` }]
      : [{ icon:"checkCircle", title:"Mantenha os pagamentos", desc:"Sem atrasos no momento. Continue em dia para evitar juros e negativação." }]
    ),
    { icon:"globe", title:"consumidor.gov.br", desc:"Para credores que recusarem negociar. Resposta em 10 dias. Gratuito e eficaz.", link:CONSUMIDOR_URL },
    { icon:"scale", title:"Lei do Superendividamento", desc:"Use como argumento em todas as negociações. Credores não podem recusar de boa-fé (Lei 14.181/2021).", link:LEI_URL },
    ...(nearDone.length > 0
      ? [{ icon:"plan", title:"Foco nas últimas parcelas", desc:`${nearDone.length} dívida(s) quitam em breve liberando ${fmt(nearDoneM)}/mês. Prioridade máxima para manter em dia.` }]
      : [{ icon:"plan", title:"Planeje a quitação", desc:"Escolha uma estratégia (bola de neve ou avalanche) em Planejamento para quitar mais rápido." }]
    ),
    { icon:"ban", title:"Zero compras parceladas", desc:"Qualquer nova parcela aumenta o comprometimento de renda. Sem exceções até estabilizar as finanças." },
    { icon:"insight", title: salary > 0 && totalM > salary ? "Renda extra urgente" : "Renda extra", desc: salary > 0 && totalM > salary ? `Freela, venda de itens, horas extras — para cobrir o déficit de ${fmt(totalM - salary)}/mês.` : "Mantenha a disciplina financeira. Qualquer renda extra acelera a quitação das dívidas." },
  ];

  const rColor = risk > 75 ? "#EF4444" : risk > 45 ? "#F59E0B" : "#10B981";

  return (
    <div>
      <SectionTitle title="Inteligência Financeira" sub="Alertas, análises e recomendações personalizadas" t={t}/>

      <div className="grid-2col" style={{ display:"grid", gridTemplateColumns:"1fr 2fr", gap:18, marginBottom:22 }}>
        <div role="img" aria-label={`Score de risco ${risk} de 100`} style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:16, padding:24, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
          <div style={{ width:100, height:100, borderRadius:"50%", position:"relative", display:"flex", alignItems:"center", justifyContent:"center", marginBottom:14 }}>
            <svg viewBox="0 0 100 100" style={{ position:"absolute", inset:0, transform:"rotate(-90deg)" }}>
              <circle cx="50" cy="50" r="42" fill="none" stroke={t.border} strokeWidth="8"/>
              <circle cx="50" cy="50" r="42" fill="none" stroke={rColor} strokeWidth="8"
                strokeDasharray={`${risk * 2.638} 263.8`} strokeLinecap="round"/>
            </svg>
            <div style={{ textAlign:"center", position:"relative", zIndex:1 }}>
              <div style={{ fontSize:22, fontWeight:800, color:rColor }}>{risk}</div>
              <div style={{ fontSize:9, color:t.muted }}>/ 100</div>
            </div>
          </div>
          <div style={{ fontSize:15, fontWeight:700, color:rColor }}>Risco {risk>75?"Crítico":risk>45?"Moderado":"Baixo"}</div>
          <div style={{ fontSize:11, color:t.muted, marginTop:4, textAlign:"center" }}>Score de risco financeiro</div>
        </div>

        <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:16, padding:24 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:14, fontWeight:600, color:t.text, marginBottom:14 }}>
            <span style={{ color:"#F59E0B" }}><Icon name="alert" size={17}/></span>Alertas ativos
          </div>
          {alerts.map((a,i) => (
            <div key={i} style={{
              background:t.surface, borderRadius:12, padding:"12px 14px", marginBottom:8,
              borderLeft:`3px solid ${TONE[a.type]}`,
              display:"flex", gap:12, alignItems:"center", flexWrap:"wrap",
            }}>
              <span style={{ color:TONE[a.type], flexShrink:0 }}><Icon name={TONE_ICON[a.type]} size={18}/></span>
              <div style={{ flex:"1 1 200px", minWidth:0 }}>
                <div style={{ fontSize:13, fontWeight:600, color:t.text, marginBottom:2 }}>{a.title}</div>
                <div style={{ fontSize:12, color:t.muted, lineHeight:1.45 }}>{a.desc}</div>
              </div>
              {a.cta && (
                <Button t={t} size="sm" variant="secondary" icon={a.external ? "external" : undefined} onClick={a.action}>{a.cta}</Button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:14, fontWeight:600, color:t.text, marginBottom:14 }}>
        <span style={{ color:t.primary }}><Icon name="insight" size={17}/></span>Recomendações
      </div>
      <div className="grid-recs" style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(min(260px,100%),1fr))", gap:12 }}>
        {recs.map((r,i) => (
          <div key={i} style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:18, display:"flex", flexDirection:"column" }}>
            <div style={{ width:36, height:36, borderRadius:10, background:t.primaryDim, color:t.primary, display:"flex", alignItems:"center", justifyContent:"center", marginBottom:12 }}>
              <Icon name={r.icon} size={18}/>
            </div>
            <div style={{ fontSize:13, fontWeight:600, color:t.text, marginBottom:5 }}>{r.title}</div>
            <div style={{ fontSize:12, color:t.muted, lineHeight:1.55, flex:1 }}>{r.desc}</div>
            {r.link && (
              <a href={r.link} target="_blank" rel="noopener noreferrer" style={{ display:"inline-flex", alignItems:"center", gap:5, marginTop:10, fontSize:12, fontWeight:600, color:t.primary, textDecoration:"none" }}>
                Abrir site <Icon name="external" size={13}/>
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
