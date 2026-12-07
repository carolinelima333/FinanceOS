import { ResponsiveContainer } from "recharts";
import { Icon } from "../ui/Icon.jsx";

export function ChartCard({ title, icon, children, t, height = 220, empty }) {
  return (
    <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:16, padding:"20px 22px", minWidth:0 }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:14, fontWeight:600, color:t.text, marginBottom:18 }}>
        {icon && <span style={{ color:t.primary }}><Icon name={icon} size={17}/></span>}
        {title}
      </div>
      {empty
        ? <div style={{ height, display:"flex", alignItems:"center", justifyContent:"center", textAlign:"center", color:t.muted, fontSize:13, padding:"0 20px" }}>{empty}</div>
        : <ResponsiveContainer width="100%" height={height}>{children}</ResponsiveContainer>}
    </div>
  );
}

export const tooltipStyle = t => ({
  contentStyle: { background:t.surface, border:`1px solid ${t.border}`, borderRadius:10, color:t.text, fontSize:12 },
  itemStyle:    { color:t.text },
});
