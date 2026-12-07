import { createContext, useContext, useState, useCallback, useRef } from "react";
import { Modal } from "./Modal.jsx";
import { Button } from "./Button.jsx";

// Substitui o window.confirm do navegador por um diálogo do próprio app.
// Uso: const confirm = useConfirm(); if (await confirm({ title, message, confirmLabel, danger:true })) ...
// Com extraLabel aparece um terceiro botão (principal) e a resposta pode ser "extra".
const Ctx = createContext(async () => false);

export function ConfirmProvider({ t, children }) {
  const [req, setReq] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(opts => new Promise(resolve => {
    resolver.current = resolve;
    setReq(opts);
  }), []);

  const close = (ok) => { resolver.current?.(ok); resolver.current = null; setReq(null); };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {req && (
        <Modal t={t} title={req.title} icon={req.danger ? "alert" : req.icon} tone={req.danger ? "#EF4444" : undefined} onClose={() => close(false)} maxWidth={400}
          footer={<>
            <Button t={t} variant="secondary" onClick={() => close(false)}>{req.cancelLabel ?? "Cancelar"}</Button>
            <Button t={t} variant={req.danger ? "danger" : req.extraLabel ? "secondary" : "primary"} onClick={() => close(true)} autoFocus={!req.extraLabel}>
              {req.confirmLabel ?? "Confirmar"}
            </Button>
            {req.extraLabel && (
              <Button t={t} variant="primary" icon={req.extraIcon} onClick={() => close("extra")} autoFocus>{req.extraLabel}</Button>
            )}
          </>}>
          {req.message && <div style={{ fontSize:14, color:t.muted, lineHeight:1.5 }}>{req.message}</div>}
        </Modal>
      )}
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);
