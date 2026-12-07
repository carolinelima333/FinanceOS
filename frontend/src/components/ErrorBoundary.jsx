import { Component } from "react";
import { isChunkError, recoverFromStaleBuild } from "../lib/update.js";

// Rede de segurança: se algo quebrar ao montar a tela, nunca fica em branco.
// Erro de versão antiga (arquivo sumiu após deploy) → recarrega sozinho.
// Outro erro → mensagem com botão para recarregar.
export class ErrorBoundary extends Component {
  state = { error: null, reloading: false };

  componentDidMount() {
    window.__fosReady = true; // o app abriu: o vigia do index.html não precisa agir
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (isChunkError(error) && recoverFromStaleBuild()) this.setState({ reloading: true });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const dark = localStorage.getItem("fos-dark") !== "0";
    const bg = dark ? "#060C18" : "#F0F4F8", text = dark ? "#E2E8F0" : "#0F172A", muted = dark ? "#94A3B8" : "#64748B";
    return (
      <div style={{ minHeight:"100dvh", background:bg, color:text, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:14, padding:24, textAlign:"center", fontFamily:"system-ui, -apple-system, sans-serif" }}>
        <div style={{ fontSize:17, fontWeight:700 }}>{this.state.reloading ? "Atualizando o app…" : "Algo deu errado"}</div>
        {!this.state.reloading && <>
          <div style={{ fontSize:13, color:muted, maxWidth:300 }}>Toque em recarregar para continuar. Seus dados estão salvos.</div>
          <button onClick={() => location.reload()} style={{ padding:"12px 22px", borderRadius:12, border:"none", background:"#6366F1", color:"white", fontSize:15, fontWeight:600, cursor:"pointer" }}>
            Recarregar
          </button>
        </>}
      </div>
    );
  }
}
