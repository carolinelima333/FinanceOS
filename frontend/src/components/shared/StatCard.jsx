import { Icon } from "../ui/Icon.jsx";

// Card de número: ícone em selo colorido, valor em destaque, rótulo e detalhe
export function StatCard({ icon, label, value, sub, color, t }) {
  return (
    <div style={{
      background:t.card, border:`1px solid ${t.border}`, borderRadius:16,
      padding:"18px 20px", position:"relative", overflow:"hidden", minWidth:0,
    }}>
      <div style={{ position:"absolute", inset:"0 0 auto 0", height:3, background:color, opacity:0.9 }}/>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
        <div style={{ width:34, height:34, borderRadius:10, background:`${color}1F`, color, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
          {typeof icon === "string" && icon.length > 2 ? <Icon name={icon} size={18}/> : <span style={{ fontSize:18 }}>{icon}</span>}
        </div>
        <div style={{ fontSize:12, color:t.muted, fontWeight:500, lineHeight:1.3, minWidth:0 }}>{label}</div>
      </div>
      <div style={{ fontSize:22, fontWeight:750, color:t.text, letterSpacing:"-0.3px", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{value}</div>
      {sub && <div style={{ fontSize:11, color, fontWeight:600, marginTop:4, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{sub}</div>}
    </div>
  );
}
