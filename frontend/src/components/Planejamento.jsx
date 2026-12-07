import { useState, useMemo } from "react";
import { AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { fmt } from "../constants.js";
import { SectionTitle } from "./shared/SectionTitle.jsx";
import { ChartCard, tooltipStyle } from "./shared/ChartCard.jsx";
import { StatCard } from "./shared/StatCard.jsx";
import { Icon } from "./ui/Icon.jsx";

export function Planejamento({ debts, t, salary: salaryProp = 0 }) {
  const [method, setMethod] = useState("snowball");
  const [salary, setSalary] = useState(salaryProp);

  const active  = debts.filter(d => d.status !== "paid" && d.monthly > 0);
  const totalM  = active.reduce((s,d) => s + d.monthly, 0);
  const totalD  = debts.filter(d => d.status !== "paid").reduce((s,d) => s + d.total, 0);
  const deficit = salary - totalM;
  const moradia = active.filter(d => d.cat === "Moradia").reduce((s,d) => s + d.monthly, 0);
  const outros  = totalM - moradia;

  const sorted = method === "snowball"
    ? [...active].filter(d => d.rem > 0).sort((a,b) => a.total - b.total)
    : [...active].filter(d => d.rem > 0).sort((a,b) => b.monthly - a.monthly);

  // 12 meses a partir do mês atual
  const MES      = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  const months   = Array.from({ length:12 }, (_, i) => MES[(new Date().getMonth() + i) % 12]);
  const projData = useMemo(() => {
    let rem = totalD;
    return months.map(m => {
      rem = Math.max(0, rem - Math.min(salary * 0.9, rem));
      return { month:m, total:Math.round(rem/1000) };
    });
  }, [debts, salary]);

  const budget = [
    { l:"Salário",          v:fmt(salary),  color:"#10B981", icon:"wallet", sub:"simulado" },
    { l:"Moradia",          v:fmt(moradia), color:"#6366F1", icon:"home",   sub:"parcelas de moradia" },
    { l:"Outras dívidas",   v:fmt(outros),  color:"#EF4444", icon:"debts",  sub:"parcelas por mês" },
    { l: deficit >= 0 ? "Saldo livre" : "Déficit", v:fmt(Math.abs(deficit)), color:deficit>=0?"#10B981":"#EF4444", icon: deficit >= 0 ? "checkCircle" : "alert", sub: deficit >= 0 ? "sobra no mês" : "falta no mês" },
  ];
  const isSnow = method === "snowball";

  return (
    <div>
      <SectionTitle title="Planejamento Financeiro" sub="Simule sua estratégia de quitação" t={t}/>

      <div className="grid-2col" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:20 }}>
        <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"18px 22px" }}>
          <label htmlFor="plan-salary" style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, color:t.muted, marginBottom:8, fontWeight:500 }}>
            <Icon name="wallet" size={15}/>Salário líquido para simular
          </label>
          <input id="plan-salary" type="number" min="0" value={salary || ""} placeholder="0,00" onChange={e => setSalary(Number(e.target.value))}
            style={{ width:"100%", padding:"10px 14px", borderRadius:10, border:`1px solid ${t.border}`, background:t.surface, color:t.text, fontSize:16, fontWeight:700, boxSizing:"border-box", outline:"none", fontFamily:"inherit" }}/>
          <div style={{ fontSize:11, color:t.muted, marginTop:6 }}>Só para esta simulação — não altera o salário salvo.</div>
        </div>
        <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"18px 22px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, color:t.muted, marginBottom:8, fontWeight:500 }}>
            <Icon name="plan" size={15}/>Estratégia de quitação
          </div>
          <div role="radiogroup" aria-label="Estratégia de quitação" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
            {[
              { id:"snowball",  icon:"snowflake", l:"Bola de neve", d:"Menores saldos primeiro" },
              { id:"avalanche", icon:"mountain",  l:"Avalanche",    d:"Maiores parcelas primeiro" },
            ].map(o => {
              const on = method === o.id;
              return (
                <button key={o.id} role="radio" aria-checked={on} onClick={() => setMethod(o.id)} className="fos-btn" style={{
                  textAlign:"left", padding:"10px 12px", borderRadius:10, cursor:"pointer", fontFamily:"inherit",
                  border:`1px solid ${on ? t.primary : t.border}`, background: on ? t.primaryDim : t.surface,
                  color: on ? t.primary : t.text,
                }}>
                  <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:13, fontWeight:700 }}><Icon name={o.icon} size={15}/>{o.l}</div>
                  <div style={{ fontSize:11, color:t.muted, marginTop:2 }}>{o.d}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid-stat" style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:20 }}>
        {budget.map(c => <StatCard key={c.l} icon={c.icon} label={c.l} value={c.v} sub={c.sub} color={c.color} t={t}/>)}
      </div>

      <div className="grid-2col" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginBottom:18 }}>
        <ChartCard title="Projeção de quitação (R$ mil)" icon="trendDown" t={t} empty={totalD === 0 ? "Sem saldo devedor para projetar." : salary <= 0 ? "Informe um salário acima para ver a projeção." : null}>
          <AreaChart data={projData}>
            <defs>
              <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#EF4444" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={t.border}/>
            <XAxis dataKey="month" tick={{fill:t.muted,fontSize:10}} axisLine={false} tickLine={false}/>
            <YAxis tick={{fill:t.muted,fontSize:10}} axisLine={false} tickLine={false}/>
            <Tooltip {...tooltipStyle(t)} formatter={v=>[`R$ ${v}k`,"Saldo devedor"]}/>
            <Area type="monotone" dataKey="total" stroke="#EF4444" fill="url(#g2)" strokeWidth={2.5}/>
          </AreaChart>
        </ChartCard>

        <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:16, padding:"20px 22px", minWidth:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:14, fontWeight:600, color:t.text, marginBottom:12 }}>
            <span style={{ color:t.primary }}><Icon name={isSnow ? "snowflake" : "mountain"} size={17}/></span>
            {isSnow ? "Bola de neve" : "Avalanche"} — ordem de quitação
          </div>
          {sorted.length === 0 && <div style={{ fontSize:13, color:t.muted, padding:"18px 0" }}>Nenhuma dívida com parcelas em aberto.</div>}
          <div style={{ overflowY:"auto", maxHeight:220 }}>
            {sorted.map((d,i) => (
              <div key={d.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 0", borderBottom:`1px solid ${t.border}` }}>
                <div style={{ width:24, height:24, borderRadius:"50%", background:t.primaryDim, color:t.primary, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, flexShrink:0 }}>{i+1}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:12, color:t.text, fontWeight:500, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{d.creditor}</div>
                  <div style={{ fontSize:10, color:t.muted }}>{d.rem}x · {fmt(d.total)}</div>
                </div>
                <div style={{ fontSize:12, fontWeight:700, color:t.text, flexShrink:0 }}>{fmt(d.monthly)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
