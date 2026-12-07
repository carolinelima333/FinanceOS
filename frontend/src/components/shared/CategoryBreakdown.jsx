import { useState } from "react";
import { fmt } from "../../constants.js";
import { Icon } from "../ui/Icon.jsx";

// Paleta categórica validada (daltonismo e contraste) — ordem fixa, nunca cíclica.
// Evita vermelho/verde puros, que no app significam status (atraso / quitado).
const COLORS = {
  light: ["#6366F1", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#257de0"],
  dark:  ["#6366F1", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#338ced"],
};
const OTHER = { light: "#94A3B8", dark: "#64748B" };
const MAX = COLORS.light.length;

// Distribuição das parcelas mensais por categoria: total no topo e
// barras horizontais ordenadas, com valor e % sempre visíveis (não depende só da cor)
export function CategoryBreakdown({ debts, t }) {
  const [hover, setHover] = useState(null);
  const mode = t.bg === "#F0F4F8" ? "light" : "dark";

  const byCat = {};
  debts.filter(d => d.monthly > 0).forEach(d => {
    const k = d.cat || "Sem categoria";
    byCat[k] ??= { name: k, value: 0, count: 0 };
    byCat[k].value += d.monthly;
    byCat[k].count += 1;
  });
  let rows = Object.values(byCat).sort((a, b) => b.value - a.value);
  // Mais categorias que cores: as menores viram "Outras"
  if (rows.length > MAX) {
    const rest = rows.slice(MAX - 1);
    rows = [...rows.slice(0, MAX - 1), {
      name: "Outras", other: true,
      value: rest.reduce((s, r) => s + r.value, 0),
      count: rest.reduce((s, r) => s + r.count, 0),
    }];
  }
  const total = rows.reduce((s, r) => s + r.value, 0);
  const top = rows[0]?.value || 1;
  const nDebts = rows.reduce((s, r) => s + r.count, 0);

  return (
    <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:16, padding:"20px 22px", minWidth:0 }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:14, fontWeight:600, color:t.text, marginBottom:14 }}>
        <span style={{ color:t.primary }}><Icon name="reports" size={17}/></span>
        Parcelas por categoria
      </div>

      {rows.length === 0 ? (
        <div style={{ height:180, display:"flex", alignItems:"center", justifyContent:"center", textAlign:"center", color:t.muted, fontSize:13, padding:"0 20px" }}>
          Cadastre dívidas com parcela para ver a distribuição.
        </div>
      ) : (<>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:24, fontWeight:800, color:t.text, letterSpacing:"-0.5px" }}>
            {fmt(total)}<span style={{ fontSize:13, fontWeight:500, color:t.muted }}>/mês</span>
          </div>
          <div style={{ fontSize:12, color:t.muted, marginTop:2 }}>
            {nDebts} {nDebts === 1 ? "dívida" : "dívidas"} em {rows.length} {rows.length === 1 ? "categoria" : "categorias"}
          </div>
        </div>

        <div role="list" style={{ display:"flex", flexDirection:"column", gap:6 }}>
          {rows.map((r, i) => {
            const color = r.other ? OTHER[mode] : COLORS[mode][i];
            const pct = total ? (r.value / total) * 100 : 0;
            const dim = hover !== null && hover !== i;
            return (
              <div key={r.name} role="listitem"
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                title={`${r.name}: ${fmt(r.value)}/mês · ${pct.toFixed(1)}% · ${r.count} ${r.count === 1 ? "dívida" : "dívidas"}`}
                style={{
                  padding:"8px 10px", margin:"0 -10px", borderRadius:10,
                  background: hover === i ? t.surface : "transparent",
                  opacity: dim ? 0.55 : 1, transition:"opacity .15s, background .15s",
                }}>
                <div style={{ display:"flex", alignItems:"baseline", gap:8, marginBottom:6 }}>
                  <span style={{ width:10, height:10, borderRadius:3, background:color, flexShrink:0, alignSelf:"center" }}/>
                  <span style={{ fontSize:13, fontWeight:600, color:t.text, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.name}</span>
                  <span style={{ fontSize:11, color:t.muted, whiteSpace:"nowrap" }}>{r.count} {r.count === 1 ? "dívida" : "dívidas"}</span>
                  <span style={{ marginLeft:"auto", fontSize:13, fontWeight:700, color:t.text, whiteSpace:"nowrap" }}>{fmt(r.value)}</span>
                  <span style={{ fontSize:12, color:t.muted, width:44, textAlign:"right", fontVariantNumeric:"tabular-nums" }}>{pct.toFixed(0)}%</span>
                </div>
                <div style={{ height:6, borderRadius:4, background:t.border, overflow:"hidden" }}>
                  <div style={{ width:`${(r.value / top) * 100}%`, height:"100%", borderRadius:4, background:color, transition:"width .4s ease" }}/>
                </div>
              </div>
            );
          })}
        </div>
      </>)}
    </div>
  );
}
