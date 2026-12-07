// Barra de navegação inferior no celular: telas principais a um toque
const ITEMS = [
  { id:"dashboard",    label:"Início",    icon:"⊞" },
  { id:"dividas",      label:"Dívidas",   icon:"⬡" },
  { id:"planejamento", label:"Planejar",  icon:"◈" },
  { id:"arquivo",      label:"Arquivo",   icon:"🗄" },
];

export function BottomNav({ screen, setScreen, onMore, t }) {
  const inMain = ITEMS.some(i => i.id === screen);
  const Item = ({ active, icon, label, onClick }) => (
    <button onClick={onClick} style={{
      flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2,
      padding:"8px 0 6px", border:"none", background:"transparent", cursor:"pointer",
      color: active ? t.primary : t.muted, fontFamily:"inherit",
      fontSize:11, fontWeight: active ? 700 : 500, position:"relative",
    }}>
      {active && <span style={{ position:"absolute", top:0, width:28, height:3, borderRadius:"0 0 3px 3px", background:t.primary }}/>}
      <span style={{ fontSize:20, lineHeight:1 }}>{icon}</span>
      <span>{label}</span>
    </button>
  );

  return (
    <nav style={{
      position:"fixed", left:0, right:0, bottom:0, zIndex:90,
      display:"flex", background:t.surface, borderTop:`1px solid ${t.border}`,
      paddingBottom:"env(safe-area-inset-bottom)",
      boxShadow:"0 -4px 20px rgba(0,0,0,0.12)",
    }}>
      {ITEMS.map(i => (
        <Item key={i.id} active={screen === i.id} icon={i.icon} label={i.label} onClick={() => setScreen(i.id)}/>
      ))}
      <Item active={!inMain} icon="☰" label="Mais" onClick={onMore}/>
    </nav>
  );
}
