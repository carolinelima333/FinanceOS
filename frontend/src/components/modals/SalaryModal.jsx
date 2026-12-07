import { useState } from "react";
import { fmt } from "../../constants.js";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function SalaryModal({ t, salary, cashBalance, effectiveDate, onSave, onClose }) {
  const [s,    setS]    = useState(salary || "");
  const [c,    setC]    = useState(cashBalance || "");
  const [date, setDate] = useState(effectiveDate || todayISO());

  const inpStyle = {
    width:"100%", padding:"12px 14px", borderRadius:10,
    border:`1px solid ${t.border}`, background:t.surface, color:t.text,
    fontSize:15, fontWeight:600, outline:"none", boxSizing:"border-box", fontFamily:"inherit",
  };

  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    try { await onSave(Number(s) || 0, Number(c) || 0, date || todayISO()); } finally { setBusy(false); }
  };

  const fmtDateBR = iso => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  };

  return (
    <Modal t={t} onClose={onClose} title="Configurar valores" subtitle="Salário, reserva e data de vigência" icon="wallet"
      footer={<>
        <Button t={t} variant="secondary" onClick={onClose} disabled={busy}>Cancelar</Button>
        <Button t={t} variant="primary" icon="check" onClick={save} loading={busy} style={{ flex:1 }}>{busy ? "Salvando..." : "Salvar"}</Button>
      </>}>
        {/* Data de vigência */}
        <div style={{ marginBottom:18 }}>
          <div style={{ fontSize:12, color:t.muted, marginBottom:6, fontWeight:500 }}>Data de vigência</div>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            style={{ ...inpStyle, fontSize:14, colorScheme: t.bg === "#F0F4F8" ? "light" : "dark" }}
          />
          <div style={{ fontSize:11, color:t.muted, marginTop:4 }}>A partir de quando esses valores são válidos</div>
        </div>

        {/* Salário */}
        <div style={{ marginBottom:18 }}>
          <div style={{ fontSize:12, color:t.muted, marginBottom:6, fontWeight:500 }}>Salário mensal líquido (R$)</div>
          <input
            type="number" min="0" step="0.01"
            value={s} onChange={e => setS(e.target.value)}
            placeholder="Ex: 4600"
            style={inpStyle}
          />
          <div style={{ fontSize:11, color:t.muted, marginTop:4 }}>Usado para calcular comprometimento de renda</div>
        </div>

        {/* Caixa */}
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:12, color:t.muted, marginBottom:6, fontWeight:500 }}>Valor em caixa / reserva (R$)</div>
          <input
            type="number" min="0" step="0.01"
            value={c} onChange={e => setC(e.target.value)}
            placeholder="Ex: 1500"
            style={inpStyle}
          />
          <div style={{ fontSize:11, color:t.muted, marginTop:4 }}>Saldo disponível atual (poupança, conta, etc.)</div>
        </div>

        {/* Preview */}
        {(Number(s) > 0 || Number(c) > 0) && (
          <div style={{ background:t.surface, border:`1px solid ${t.border}`, borderRadius:12, padding:"12px 16px" }}>
            <div style={{ fontSize:11, color:t.muted, marginBottom:6, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.5px" }}>Resumo</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 20px" }}>
              {date && <div style={{ fontSize:12, color:t.muted }}>Vigência: <strong style={{ color:t.text }}>{fmtDateBR(date)}</strong></div>}
              {Number(s) > 0 && <div style={{ fontSize:12, color:t.muted }}>Salário: <strong style={{ color:t.text }}>{fmt(Number(s))}</strong></div>}
              {Number(c) > 0 && <div style={{ fontSize:12, color:t.muted }}>Em caixa: <strong style={{ color:"#10B981" }}>{fmt(Number(c))}</strong></div>}
            </div>
          </div>
        )}

    </Modal>
  );
}
