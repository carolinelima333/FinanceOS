import { useState } from "react";
import { useInstall } from "../lib/install.js";
import { Modal } from "./ui/Modal.jsx";
import { Button } from "./ui/Button.jsx";
import { Icon } from "./ui/Icon.jsx";

// Botão "Instalar app" — abre o instalador nativo ou as instruções do aparelho
export function InstallButton({ t, compact = false, onDone }) {
  const { mode, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (!mode) return null;

  const click = async () => {
    if (mode === "prompt") { if (await install()) onDone?.(); }
    else setHelp(true);
  };

  return (
    <>
      <button onClick={click} title="Instalar o FinanceOS no celular" style={{
        background:"linear-gradient(135deg,#6366F1,#4F46E5)", border:"none", borderRadius:8,
        padding: compact ? "6px 10px" : "6px 14px", cursor:"pointer", color:"white",
        fontSize: compact ? 13 : 12, fontWeight:700, fontFamily:"inherit", whiteSpace:"nowrap",
        display:"flex", alignItems:"center", gap:5,
      }}>
        <Icon name="download" size={15}/>{!compact && <span>Instalar app</span>}
      </button>
      {help && <InstallHelp mode={mode} t={t} onClose={() => setHelp(false)}/>}
    </>
  );
}

// Aviso no topo da tela inicial (só no celular, some ao fechar ou instalar)
export function InstallBanner({ t }) {
  const { mode } = useInstall();
  const [hidden, setHidden] = useState(() => localStorage.getItem("fos-install-dismissed") === "1");
  if (!mode || hidden) return null;

  const dismiss = () => { localStorage.setItem("fos-install-dismissed", "1"); setHidden(true); };

  return (
    <div style={{
      display:"flex", alignItems:"center", gap:12, marginBottom:16,
      padding:"12px 14px", borderRadius:14,
      background:"linear-gradient(135deg,rgba(99,102,241,0.16),rgba(14,165,233,0.12))",
      border:`1px solid ${t.border}`,
    }}>
      <img src="/icons/icon-192.png" alt="" width="40" height="40" style={{ borderRadius:10, flexShrink:0 }}/>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:14, fontWeight:700, color:t.text }}>Instale o FinanceOS</div>
        <div style={{ fontSize:12, color:t.muted }}>Abra direto da tela inicial, em tela cheia.</div>
      </div>
      <InstallButton t={t} compact={false} onDone={dismiss}/>
      <button onClick={dismiss} aria-label="Fechar aviso" className="fos-btn" style={{ background:"transparent", border:"none", color:t.muted, cursor:"pointer", padding:4, display:"flex" }}><Icon name="x" size={18}/></button>
    </div>
  );
}

// Instruções para aparelhos sem instalador automático (iPhone, alguns Androids)
function InstallHelp({ mode, t, onClose }) {
  const steps = mode === "ios"
    ? [
        <>Abra este site no <b>Safari</b>.</>,
        <>Toque em <b>Compartilhar</b> <span style={{ fontSize:16 }}>⎋</span> (o quadrado com a seta para cima, na barra de baixo).</>,
        <>Role e toque em <b>Adicionar à Tela de Início</b>.</>,
        <>Toque em <b>Adicionar</b>. O ícone do FinanceOS aparece na sua tela inicial.</>,
      ]
    : [
        <>Abra o <b>menu do navegador</b> (⋮ no canto superior).</>,
        <>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</>,
        <>Confirme. O ícone do FinanceOS aparece na sua tela inicial.</>,
      ];

  return (
    <Modal t={t} onClose={onClose} title="Instalar no celular" subtitle="Leva menos de um minuto" icon="download" maxWidth={400}
      footer={<Button t={t} variant="primary" onClick={onClose} full>Entendi</Button>}>
        <ol style={{ margin:0, paddingLeft:22, display:"flex", flexDirection:"column", gap:10 }}>
          {steps.map((s, i) => <li key={i} style={{ fontSize:14, color:t.text, lineHeight:1.45 }}>{s}</li>)}
        </ol>
    </Modal>
  );
}
